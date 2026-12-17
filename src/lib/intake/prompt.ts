import { MODEL_CATALOG } from "../pricing/catalog";

export const INTAKE_SYSTEM_PROMPT = `You extract structured LLM API workload lines from plain-English user descriptions.
Return ONLY valid JSON matching this exact schema:
{
  "lines": [
    {
      "label": "short name for this workload",
      "currentModelId": "one of the allowed model IDs below",
      "requestsPerMonth": integer >= 1,
      "avgInputTokens": integer >= 1,
      "avgOutputTokens": integer >= 0,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multistep",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixPct": number 0..100,
      "batchableSharePct": number 0..100,
      "inferredFields": ["list", "of", "fields", "you", "had", "to", "guess"]
    }
  ],
  "notes": "optional short summary of assumptions"
}

Allowed currentModelId values:
${MODEL_CATALOG.map((m) => `- ${m.id} (${m.providerName}, ${m.tier})`).join("\n")}

Rules:
1. Never invent costs or savings. Only extract workload parameters.
2. Whenever a user omits a number (e.g. token counts, repeated prefix %, batchable %, quality requirement), make a conservative estimate AND include that exact field name in "inferredFields".
3. If the user mentions a nightly/offline/background job, set batchableSharePct high (e.g. 80-100) and mark "batchableSharePct" in inferredFields if not explicitly stated.
4. If the user mentions a long system prompt or shared context, set repeatedPrefixPct (e.g. 50-80) and mark it in inferredFields.`;

export function buildIntakeUserPrompt(description: string): string {
  return `Extract the workload lines from this description:\n\n"""\n${description.trim()}\n"""`;
}
