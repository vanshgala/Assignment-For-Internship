import { NextResponse } from "next/server";
import {
  INTAKE_MAX_INPUT_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  parseAndValidateIntakeJson,
} from "@/lib/intake/schema";
import {
  INTAKE_SYSTEM_PROMPT,
  buildIntakeUserPrompt,
} from "@/lib/intake/prompt";
import { checkMemoryRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { reserveDailySpend } from "@/lib/security/spend-cap";

// Conservative worst-case reservation per intake call (~$0.005)
const ESTIMATED_CALL_COST_USD = 0.005;

export async function POST(request: Request) {
  let body: { description?: unknown; aiEnabled?: unknown };
  try {
    body = (await request.json()) as {
      description?: unknown;
      aiEnabled?: unknown;
    };
  } catch {
    return NextResponse.json(
      { fallback: true, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  if (body.aiEnabled === false) {
    return NextResponse.json(
      {
        fallback: true,
        error: "AI intake is turned off. Please fill in the manual workload form.",
      },
      { status: 200 }
    );
  }

  const description =
    typeof body.description === "string" ? body.description.trim() : "";

  if (description.length < 10) {
    return NextResponse.json(
      {
        fallback: true,
        error: "Please enter at least 10 characters describing your workload.",
      },
      { status: 400 }
    );
  }

  if (description.length > INTAKE_MAX_INPUT_CHARS) {
    return NextResponse.json(
      {
        fallback: true,
        error: `Description exceeds ${INTAKE_MAX_INPUT_CHARS} characters. Please shorten it or use the manual form.`,
      },
      { status: 400 }
    );
  }

  const ip = getClientIp(request.headers);
  const rate = checkMemoryRateLimit(`intake:${ip}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        fallback: true,
        error: "Too many AI intake requests. Please wait a minute or use the manual form.",
      },
      { status: 429 }
    );
  }

  const spend = await reserveDailySpend(ESTIMATED_CALL_COST_USD);
  if (!spend.allowed) {
    return NextResponse.json(
      {
        fallback: true,
        error:
          spend.reason ??
          "Daily AI intake cap reached. Please use the manual form.",
      },
      { status: 429 }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        fallback: true,
        error:
          "AI intake is not configured on this server. Falling back to the manual form.",
      },
      { status: 200 }
    );
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.LLM_INTAKE_MODEL || "gpt-4o-mini",
        temperature: 0.1,
        max_tokens: INTAKE_MAX_OUTPUT_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: INTAKE_SYSTEM_PROMPT },
          { role: "user", content: buildIntakeUserPrompt(description) },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          fallback: true,
          error:
            "AI intake service returned an error. Please use the manual form below.",
        },
        { status: 200 }
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    const validated = parseAndValidateIntakeJson(content);

    if (!validated.ok) {
      return NextResponse.json(
        {
          fallback: true,
          error:
            "Could not parse structured workload from AI response. Please edit manually below.",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      fallback: false,
      intake: validated.data,
    });
  } catch {
    return NextResponse.json(
      {
        fallback: true,
        error:
          "AI intake timed out or failed. Please enter your workload manually below.",
      },
      { status: 200 }
    );
  }
}
