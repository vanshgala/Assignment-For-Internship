import { z } from "zod";
import { QualityRequirementSchema, TaskTypeSchema } from "../pricing/schema";

export const INTAKE_MAX_INPUT_CHARS = 1500;
export const INTAKE_MAX_OUTPUT_TOKENS = 600;

export const ExtractedWorkloadLineSchema = z.object({
  label: z.string().min(1).max(120),
  currentModelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(2_000_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixPct: z.number().min(0).max(100),
  batchableSharePct: z.number().min(0).max(100),
  inferredFields: z.array(z.string()),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(ExtractedWorkloadLineSchema).min(1).max(10),
  notes: z.string().max(400).optional(),
});

export type ExtractedWorkloadLine = z.infer<typeof ExtractedWorkloadLineSchema>;
export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;

export function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export function parseAndValidateIntakeJson(
  raw: string
):
  | { ok: true; data: IntakeResponse }
  | { ok: false; error: string } {
  const cleaned = stripMarkdownCodeFences(raw);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: "LLM returned invalid JSON." };
  }

  const result = IntakeResponseSchema.safeParse(parsedJson);
  if (!result.success) {
    return {
      ok: false,
      error: `LLM JSON failed schema validation: ${result.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`,
    };
  }

  return { ok: true, data: result.data };
}
