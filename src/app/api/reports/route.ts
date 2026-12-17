import { NextResponse } from "next/server";
import { z } from "zod";
import { WorkloadInputSchema } from "@/lib/engine/types";
import { saveReport } from "@/lib/reports/store";
import { checkMemoryRateLimit, getClientIp } from "@/lib/security/rate-limit";

const LeadRequestSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  company: z.string().max(120).optional(),
  role: z.string().max(120).optional(),
  spendBand: z.string().max(60).optional(),
  priceDropAlerts: z.boolean().optional(),
  workload: WorkloadInputSchema,
  report: z.any(),
});

async function sendReportEmail(params: {
  to: string;
  publicUrl: string;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !fromEmail) {
    return;
  }

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [params.to],
      subject: `Your LLM Cost Report — Save $${Math.round(params.monthlySavingsUsd).toLocaleString()}/mo`,
      html: `<p>Your Meterline LLM Cost Optimizer report is ready.</p>
<p><strong>Estimated savings:</strong> $${Math.round(params.monthlySavingsUsd).toLocaleString()}/month ($${Math.round(params.annualSavingsUsd).toLocaleString()}/year)</p>
<p><a href="${params.publicUrl}">View & share your report</a></p>`,
    }),
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const rate = checkMemoryRateLimit(`lead:${ip}`, 5, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = LeadRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  try {
    const stored = await saveReport({
      email: parsed.data.email,
      company: parsed.data.company,
      role: parsed.data.role,
      spendBand: parsed.data.spendBand,
      priceDropAlerts: parsed.data.priceDropAlerts ?? false,
      workload: parsed.data.workload,
      report: parsed.data.report,
    });

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
      "http://localhost:3000";
    const publicUrl = `${appUrl}/r/${stored.slug}`;

    await sendReportEmail({
      to: stored.email,
      publicUrl,
      monthlySavingsUsd: stored.report.totalMonthlySavingsUsd ?? 0,
      annualSavingsUsd: stored.report.totalAnnualSavingsUsd ?? 0,
    }).catch(() => {
      // Do not fail report creation if email delivery is unavailable in dev
    });

    return NextResponse.json({
      slug: stored.slug,
      publicUrl,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save your report.",
      },
      { status: 500 }
    );
  }
}
