import { z } from "zod";

export const ProviderIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "open_weight_hosted",
]);

export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const ModelTierSchema = z.enum(["flagship", "mid", "small"]);

export type ModelTier = z.infer<typeof ModelTierSchema>;

export const TaskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
]);

export type TaskType = z.infer<typeof TaskTypeSchema>;

export const QualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export type QualityRequirement = z.infer<typeof QualityRequirementSchema>;

/**
 * Prices are in USD per 1M tokens.
 * `null` indicates either the feature is unsupported by the provider
 * or the value is still `TODO` pending manual verification against official docs.
 */
export const PricePer1MSchema = z.number().nonnegative().nullable();

export const ModelPricingSchema = z.object({
  id: z.string().min(1),
  providerId: ProviderIdSchema,
  providerName: z.string().min(1),
  tier: ModelTierSchema,
  modelName: z.string().min(1),
  apiModelId: z.string().min(1),
  inputPer1MUsd: PricePer1MSchema,
  outputPer1MUsd: PricePer1MSchema,
  cacheWritePer1MUsd: PricePer1MSchema,
  cacheReadPer1MUsd: PricePer1MSchema,
  batchInputPer1MUsd: PricePer1MSchema,
  batchOutputPer1MUsd: PricePer1MSchema,
  cachingAndBatchCombine: z.boolean().nullable(),
  sourceUrl: z.string().url(),
  dateChecked: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  notes: z.string(),
});

export type ModelPricing = z.infer<typeof ModelPricingSchema>;

export const ModelCatalogSchema = z.array(ModelPricingSchema).min(18);
