import { type ModelPricing, type ModelTier, type QualityRequirement } from "../pricing/schema";
import {
  type CostTierBucket,
  type LeverBreakdown,
  type LineCostResult,
  type ModelOption,
  type VerifiedModelPricing,
  type WorkloadCostReport,
  type WorkloadInput,
  type WorkloadLineInput,
  WorkloadInputSchema,
} from "./types";

/**
 * Routing split assumption:
 * When routing is evaluated (never combined with full downgrade on the same requests),
 * 70% of requests are assumed to be routine/easy and routed to the cheapest small model,
 * while 30% remain on the current model.
 */
export const ROUTING_EASY_SHARE = 0.7;

/**
 * Prompt caching write-overhead assumption:
 * 1% of repeated-prefix input tokens incur a cache-write charge (initial populate / TTL refresh),
 * and 99% hit the cache-read price.
 */
export const CACHE_WRITE_TOKEN_SHARE = 0.01;

/**
 * Meterline committed-capacity discount: flat 20% off optimised list-price spend.
 */
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

export function isVerifiedPricing(model: ModelPricing): model is VerifiedModelPricing {
  return model.inputPer1MUsd !== null && model.outputPer1MUsd !== null;
}

export function isTierEligible(
  tier: ModelTier,
  requirement: QualityRequirement
): boolean {
  if (requirement === "must_stay_frontier") {
    return tier === "flagship";
  }
  if (requirement === "good_enough") {
    return tier === "flagship" || tier === "mid";
  }
  return true;
}

function computeBaseTokenCost(
  model: VerifiedModelPricing,
  requests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const inputM = (requests * avgInputTokens) / 1_000_000;
  const outputM = (requests * avgOutputTokens) / 1_000_000;
  return inputM * model.inputPer1MUsd + outputM * model.outputPer1MUsd;
}

function computeCachingSavingsForModel(
  model: VerifiedModelPricing,
  requests: number,
  avgInputTokens: number,
  repeatedPrefixShare: number
): number {
  if (repeatedPrefixShare <= 0 || model.cacheReadPer1MUsd === null) {
    return 0;
  }

  const cachedInputM = ((requests * avgInputTokens) / 1_000_000) * repeatedPrefixShare;
  const standardCost = cachedInputM * model.inputPer1MUsd;

  const writePrice = model.cacheWritePer1MUsd ?? model.inputPer1MUsd;
  const readPrice = model.cacheReadPer1MUsd;
  const cachedCost =
    cachedInputM * CACHE_WRITE_TOKEN_SHARE * writePrice +
    cachedInputM * (1 - CACHE_WRITE_TOKEN_SHARE) * readPrice;

  return Math.max(0, standardCost - cachedCost);
}

function computeBatchSavingsForModel(
  model: VerifiedModelPricing,
  requests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
  batchableShare: number,
  cachingApplied: boolean
): number {
  if (
    batchableShare <= 0 ||
    model.batchInputPer1MUsd === null ||
    model.batchOutputPer1MUsd === null
  ) {
    return 0;
  }

  const inputM = (requests * avgInputTokens) / 1_000_000;
  const outputM = (requests * avgOutputTokens) / 1_000_000;

  // If caching and batch do not combine (or unknown), batch only applies to
  // non-cached input tokens + all output tokens to prevent double-counting.
  const canCombine = model.cachingAndBatchCombine === true;
  const eligibleInputShare =
    cachingApplied && !canCombine ? 1 - repeatedPrefixShare : 1;

  const eligibleInputM = inputM * eligibleInputShare * batchableShare;
  const eligibleOutputM = outputM * batchableShare;

  const inputSavings = Math.max(
    0,
    eligibleInputM * (model.inputPer1MUsd - model.batchInputPer1MUsd)
  );
  const outputSavings = Math.max(
    0,
    eligibleOutputM * (model.outputPer1MUsd - model.batchOutputPer1MUsd)
  );

  return inputSavings + outputSavings;
}

function buildTradeOffNote(
  candidate: VerifiedModelPricing,
  current: VerifiedModelPricing
): string {
  if (candidate.id === current.id) {
    return "Current model; zero migration risk.";
  }
  if (candidate.tier === "flagship") {
    return "Frontier quality; evaluate prompt compatibility before switching.";
  }
  if (candidate.tier === "mid") {
    return "Balanced cost/quality; spot-check edge cases on your workload.";
  }
  return "Lowest cost; best for structured or routine tasks, verify accuracy.";
}

export function calculateLineCost(
  line: WorkloadLineInput,
  catalog: readonly ModelPricing[]
): LineCostResult {
  const verifiedModels = catalog.filter(isVerifiedPricing);
  const current = verifiedModels.find((m) => m.id === line.currentModelId);

  if (!current) {
    throw new Error(
      `Model "${line.currentModelId}" is missing or has unverified pricing.`
    );
  }

  const currentMonthlyCostUsd = computeBaseTokenCost(
    current,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  const repeatedPrefixShare = line.repeatedPrefixPct / 100;
  const batchableShare = line.batchableSharePct / 100;

  // 1. Evaluate Full Downgrade vs Routing Split (mutually exclusive)
  const eligibleModels = verifiedModels.filter((m) =>
    isTierEligible(m.tier, line.qualityRequirement)
  );

  const sortedByCost = [...eligibleModels].sort((a, b) => {
    const costA = computeBaseTokenCost(
      a,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    );
    const costB = computeBaseTokenCost(
      b,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    );
    return costA - costB;
  });

  const cheapestEligible = sortedByCost[0] ?? current;
  const fullDowngradeCost = computeBaseTokenCost(
    cheapestEligible,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const fullDowngradeSavings = Math.max(0, currentMonthlyCostUsd - fullDowngradeCost);

  // Routing split is only allowed when qualityRequirement is not must_stay_frontier
  const smallModels = verifiedModels
    .filter((m) => m.tier === "small")
    .sort((a, b) => {
      const costA = computeBaseTokenCost(
        a,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      );
      const costB = computeBaseTokenCost(
        b,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      );
      return costA - costB;
    });

  const cheapestSmall = smallModels[0];
  let routingSavingsCandidate = 0;
  if (line.qualityRequirement !== "must_stay_frontier" && cheapestSmall) {
    const routedSmallCost =
      computeBaseTokenCost(
        cheapestSmall,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      ) * ROUTING_EASY_SHARE;
    const retainedCurrentCost = currentMonthlyCostUsd * (1 - ROUTING_EASY_SHARE);
    routingSavingsCandidate = Math.max(
      0,
      currentMonthlyCostUsd - (routedSmallCost + retainedCurrentCost)
    );
  }

  let downgradeSavingsUsd = 0;
  let routingSavingsUsd = 0;
  let cachingSavingsUsd = 0;
  let batchSavingsUsd = 0;
  let recommendedModel = current;
  let routingAssumption: string | null = null;

  const useRouting =
    routingSavingsCandidate > fullDowngradeSavings && cheapestSmall !== undefined;

  if (useRouting && cheapestSmall) {
    routingSavingsUsd = routingSavingsCandidate;
    recommendedModel = current;
    routingAssumption = `Assumes ${Math.round(ROUTING_EASY_SHARE * 100)}% of requests are routine and routed to ${cheapestSmall.modelName}, while ${Math.round((1 - ROUTING_EASY_SHARE) * 100)}% stay on ${current.modelName}.`;

    const smallCaching =
      computeCachingSavingsForModel(
        cheapestSmall,
        line.requestsPerMonth,
        line.avgInputTokens,
        repeatedPrefixShare
      ) * ROUTING_EASY_SHARE;
    const currentCaching =
      computeCachingSavingsForModel(
        current,
        line.requestsPerMonth,
        line.avgInputTokens,
        repeatedPrefixShare
      ) *
      (1 - ROUTING_EASY_SHARE);
    cachingSavingsUsd = smallCaching + currentCaching;

    const smallBatch =
      computeBatchSavingsForModel(
        cheapestSmall,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        repeatedPrefixShare,
        batchableShare,
        smallCaching > 0
      ) * ROUTING_EASY_SHARE;
    const currentBatch =
      computeBatchSavingsForModel(
        current,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        repeatedPrefixShare,
        batchableShare,
        currentCaching > 0
      ) *
      (1 - ROUTING_EASY_SHARE);
    batchSavingsUsd = smallBatch + currentBatch;
  } else {
    if (fullDowngradeSavings > 0) {
      downgradeSavingsUsd = fullDowngradeSavings;
      recommendedModel = cheapestEligible;
    }

    cachingSavingsUsd = computeCachingSavingsForModel(
      recommendedModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      repeatedPrefixShare
    );

    batchSavingsUsd = computeBatchSavingsForModel(
      recommendedModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      repeatedPrefixShare,
      batchableShare,
      cachingSavingsUsd > 0
    );
  }

  const totalSavingsUsd =
    downgradeSavingsUsd +
    routingSavingsUsd +
    cachingSavingsUsd +
    batchSavingsUsd;
  const optimisedMonthlyCostUsd = Math.max(0, currentMonthlyCostUsd - totalSavingsUsd);
  const annualSavingsUsd = totalSavingsUsd * 12;

  const meterlineAdditionalSavingsUsd =
    optimisedMonthlyCostUsd * METERLINE_COMMITTED_DISCOUNT;
  const withMeterlineMonthlyCostUsd =
    optimisedMonthlyCostUsd - meterlineAdditionalSavingsUsd;

  let strategy: LineCostResult["strategy"] = "already_efficient";
  let reason =
    "Your current model and pricing setup are already near-optimal for this workload.";

  if (useRouting && cheapestSmall) {
    strategy = "routing_split";
    reason = `Route 70% of routine ${line.taskType.replace("_", " ")} requests to ${cheapestSmall.modelName} and apply caching/batching on remaining traffic.`;
  } else if (downgradeSavingsUsd > 0) {
    strategy = "full_downgrade";
    reason = `Switch to ${recommendedModel.modelName} (${recommendedModel.tier}) to meet your quality requirement at a lower per-token rate.`;
  } else if (cachingSavingsUsd > 0 || batchSavingsUsd > 0) {
    strategy = "keep_model_optimize_levers";
    reason = `Keep ${current.modelName} and enable prompt caching and/or batch pricing on eligible traffic.`;
  }

  const topOptions: ModelOption[] = sortedByCost.slice(0, 3).map((m) => ({
    modelId: m.id,
    modelName: m.modelName,
    providerName: m.providerName,
    tier: m.tier,
    monthlyListCostUsd: computeBaseTokenCost(
      m,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    ),
    tradeOff: buildTradeOffNote(m, current),
  }));

  return {
    lineId: line.id,
    label: line.label,
    currentModelId: current.id,
    currentModelName: current.modelName,
    recommendedModelId: recommendedModel.id,
    recommendedModelName: recommendedModel.modelName,
    strategy,
    reason,
    currentMonthlyCostUsd,
    optimisedMonthlyCostUsd,
    totalSavingsUsd,
    annualSavingsUsd,
    levers: {
      downgradeSavingsUsd,
      routingSavingsUsd,
      cachingSavingsUsd,
      batchSavingsUsd,
    },
    meterlineAdditionalSavingsUsd,
    withMeterlineMonthlyCostUsd,
    topOptions,
    routingAssumption,
  };
}

export function classifyCostTier(totalMonthlySavingsUsd: number): CostTierBucket {
  if (totalMonthlySavingsUsd > 1000) {
    return "high_savings";
  }
  if (totalMonthlySavingsUsd < 50) {
    return "low_savings";
  }
  return "standard";
}

export function calculateWorkloadCost(
  input: WorkloadInput,
  catalog: readonly ModelPricing[]
): WorkloadCostReport {
  const parsed = WorkloadInputSchema.parse(input);
  const lines = parsed.lines.map((line) => calculateLineCost(line, catalog));

  const currentMonthlyCostUsd = lines.reduce(
    (sum, l) => sum + l.currentMonthlyCostUsd,
    0
  );
  const optimisedMonthlyCostUsd = lines.reduce(
    (sum, l) => sum + l.optimisedMonthlyCostUsd,
    0
  );
  const totalMonthlySavingsUsd = lines.reduce(
    (sum, l) => sum + l.totalSavingsUsd,
    0
  );
  const totalAnnualSavingsUsd = totalMonthlySavingsUsd * 12;

  const levers: LeverBreakdown = lines.reduce(
    (acc, l) => ({
      downgradeSavingsUsd: acc.downgradeSavingsUsd + l.levers.downgradeSavingsUsd,
      routingSavingsUsd: acc.routingSavingsUsd + l.levers.routingSavingsUsd,
      cachingSavingsUsd: acc.cachingSavingsUsd + l.levers.cachingSavingsUsd,
      batchSavingsUsd: acc.batchSavingsUsd + l.levers.batchSavingsUsd,
    }),
    {
      downgradeSavingsUsd: 0,
      routingSavingsUsd: 0,
      cachingSavingsUsd: 0,
      batchSavingsUsd: 0,
    }
  );

  const meterlineAdditionalSavingsUsd = lines.reduce(
    (sum, l) => sum + l.meterlineAdditionalSavingsUsd,
    0
  );
  const withMeterlineMonthlyCostUsd = lines.reduce(
    (sum, l) => sum + l.withMeterlineMonthlyCostUsd,
    0
  );

  const tierBucket = classifyCostTier(totalMonthlySavingsUsd);
  let summaryMessage =
    "You have meaningful savings available across model selection, caching, and batching.";
  if (tierBucket === "high_savings") {
    summaryMessage =
      "High-impact savings opportunity: Meterline committed capacity and automated routing can capture even more beyond list-price optimizations.";
  } else if (tierBucket === "low_savings") {
    summaryMessage =
      "Your stack is already lean (under $50/mo in potential savings). We won't invent fake savings—sign up for price-drop alerts instead.";
  }

  return {
    lines,
    currentMonthlyCostUsd,
    optimisedMonthlyCostUsd,
    totalMonthlySavingsUsd,
    totalAnnualSavingsUsd,
    levers,
    meterlineAdditionalSavingsUsd,
    withMeterlineMonthlyCostUsd,
    tierBucket,
    summaryMessage,
  };
}
