import { z } from "zod";
import {
  ModelTierSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
  type ModelPricing,
  type ModelTier,
  type QualityRequirement,
  type TaskType,
} from "../pricing/schema";

export const WorkloadLineInputSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  currentModelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(2_000_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixPct: z.number().min(0).max(100),
  batchableSharePct: z.number().min(0).max(100),
});

export type WorkloadLineInput = z.infer<typeof WorkloadLineInputSchema>;

export const WorkloadInputSchema = z.object({
  lines: z.array(WorkloadLineInputSchema).min(1).max(20),
});

export type WorkloadInput = z.infer<typeof WorkloadInputSchema>;

export const ModelOptionSchema = z.object({
  modelId: z.string(),
  modelName: z.string(),
  providerName: z.string(),
  tier: ModelTierSchema,
  monthlyListCostUsd: z.number(),
  tradeOff: z.string(),
});

export type ModelOption = z.infer<typeof ModelOptionSchema>;

export interface LeverBreakdown {
  downgradeSavingsUsd: number;
  routingSavingsUsd: number;
  cachingSavingsUsd: number;
  batchSavingsUsd: number;
}

export interface LineCostResult {
  lineId: string;
  label: string;
  currentModelId: string;
  currentModelName: string;
  recommendedModelId: string;
  recommendedModelName: string;
  strategy: "already_efficient" | "full_downgrade" | "routing_split" | "keep_model_optimize_levers";
  reason: string;
  currentMonthlyCostUsd: number;
  optimisedMonthlyCostUsd: number;
  totalSavingsUsd: number;
  annualSavingsUsd: number;
  levers: LeverBreakdown;
  meterlineAdditionalSavingsUsd: number;
  withMeterlineMonthlyCostUsd: number;
  topOptions: ModelOption[];
  routingAssumption: string | null;
}

export type CostTierBucket = "high_savings" | "standard" | "low_savings";

export interface WorkloadCostReport {
  lines: LineCostResult[];
  currentMonthlyCostUsd: number;
  optimisedMonthlyCostUsd: number;
  totalMonthlySavingsUsd: number;
  totalAnnualSavingsUsd: number;
  levers: LeverBreakdown;
  meterlineAdditionalSavingsUsd: number;
  withMeterlineMonthlyCostUsd: number;
  tierBucket: CostTierBucket;
  summaryMessage: string;
}

export interface VerifiedModelPricing extends ModelPricing {
  inputPer1MUsd: number;
  outputPer1MUsd: number;
}

export type { ModelTier, QualityRequirement, TaskType };
