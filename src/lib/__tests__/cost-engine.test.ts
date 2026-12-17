import { describe, expect, it } from "vitest";
import {
  calculateLineCost,
  calculateWorkloadCost,
} from "../engine/cost-engine";
import { type ModelPricing } from "../pricing/schema";

/**
 * Deterministic test fixture catalog (synthetic numbers for unit testing only;
 * production prices live in catalog.ts after manual verification).
 */
const TEST_CATALOG: ModelPricing[] = [
  {
    id: "test-frontier-expensive",
    providerId: "openai",
    providerName: "OpenAI",
    tier: "flagship",
    modelName: "Test Frontier Expensive",
    apiModelId: "test-frontier-expensive",
    inputPer1MUsd: 10,
    outputPer1MUsd: 30,
    cacheWritePer1MUsd: 12.5,
    cacheReadPer1MUsd: 1,
    batchInputPer1MUsd: 5,
    batchOutputPer1MUsd: 15,
    cachingAndBatchCombine: false,
    sourceUrl: "https://example.com/pricing",
    dateChecked: "2026-12-17",
    notes: "Test fixture",
  },
  {
    id: "test-frontier-cheaper",
    providerId: "anthropic",
    providerName: "Anthropic",
    tier: "flagship",
    modelName: "Test Frontier Cheaper",
    apiModelId: "test-frontier-cheaper",
    inputPer1MUsd: 5,
    outputPer1MUsd: 15,
    cacheWritePer1MUsd: 6.25,
    cacheReadPer1MUsd: 0.5,
    batchInputPer1MUsd: 2.5,
    batchOutputPer1MUsd: 7.5,
    cachingAndBatchCombine: false,
    sourceUrl: "https://example.com/pricing",
    dateChecked: "2026-12-17",
    notes: "Test fixture",
  },
  {
    id: "test-mid",
    providerId: "google",
    providerName: "Google",
    tier: "mid",
    modelName: "Test Mid",
    apiModelId: "test-mid",
    inputPer1MUsd: 2,
    outputPer1MUsd: 6,
    cacheWritePer1MUsd: 2,
    cacheReadPer1MUsd: 0.2,
    batchInputPer1MUsd: 1,
    batchOutputPer1MUsd: 3,
    cachingAndBatchCombine: true,
    sourceUrl: "https://example.com/pricing",
    dateChecked: "2026-12-17",
    notes: "Test fixture",
  },
  {
    id: "test-small",
    providerId: "deepseek",
    providerName: "DeepSeek",
    tier: "small",
    modelName: "Test Small",
    apiModelId: "test-small",
    inputPer1MUsd: 0.5,
    outputPer1MUsd: 1.5,
    cacheWritePer1MUsd: null,
    cacheReadPer1MUsd: 0.1,
    batchInputPer1MUsd: 0.25,
    batchOutputPer1MUsd: 0.75,
    cachingAndBatchCombine: false,
    sourceUrl: "https://example.com/pricing",
    dateChecked: "2026-12-17",
    notes: "Test fixture",
  },
];

describe("deterministic cost engine", () => {
  it("1. computes exact baseline monthly cost from token volumes", () => {
    // 100,000 requests * 1,000 input = 100M input tokens -> 100 * $10 = $1,000
    // 100,000 requests * 200 output  = 20M output tokens -> 20 * $30  = $600
    // Total currentMonthlyCostUsd = $1,600
    const result = calculateLineCost(
      {
        id: "line-1",
        label: "Chat",
        currentModelId: "test-frontier-expensive",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 0,
        batchableSharePct: 0,
      },
      TEST_CATALOG
    );

    expect(result.currentMonthlyCostUsd).toBeCloseTo(1600, 6);
  });

  it("2. never double-counts downgrade and routing split on the same line", () => {
    const result = calculateLineCost(
      {
        id: "line-2",
        label: "Support",
        currentModelId: "test-frontier-expensive",
        requestsPerMonth: 50_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 40,
        batchableSharePct: 20,
      },
      TEST_CATALOG
    );

    const bothNonZero =
      result.levers.downgradeSavingsUsd > 0 &&
      result.levers.routingSavingsUsd > 0;
    expect(bothNonZero).toBe(false);
  });

  it("3. guarantees lever savings sum exactly to total savings", () => {
    const result = calculateLineCost(
      {
        id: "line-3",
        label: "Extraction",
        currentModelId: "test-frontier-expensive",
        requestsPerMonth: 200_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 300,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixPct: 50,
        batchableSharePct: 60,
      },
      TEST_CATALOG
    );

    const leverSum =
      result.levers.downgradeSavingsUsd +
      result.levers.routingSavingsUsd +
      result.levers.cachingSavingsUsd +
      result.levers.batchSavingsUsd;

    expect(leverSum).toBeCloseTo(result.totalSavingsUsd, 6);
    expect(result.currentMonthlyCostUsd - result.optimisedMonthlyCostUsd).toBeCloseTo(
      leverSum,
      6
    );
  });

  it("4. accounts for cache write costs (1% write + 99% read) instead of pure read", () => {
    // Keep model = test-frontier-cheaper (no downgrade available under must_stay_frontier)
    // 100M input tokens, 100% repeated prefix:
    // Standard input cost = 100 * $5 = $500
    // Cache cost = 100 * (0.01 * $6.25 + 0.99 * $0.50) = 100 * (0.0625 + 0.495) = $55.75
    // Caching savings = $500 - $55.75 = $444.25
    const result = calculateLineCost(
      {
        id: "line-4",
        label: "Cached Frontier",
        currentModelId: "test-frontier-cheaper",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        taskType: "rag_qa",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 100,
        batchableSharePct: 0,
      },
      TEST_CATALOG
    );

    expect(result.levers.cachingSavingsUsd).toBeCloseTo(444.25, 6);
    expect(result.optimisedMonthlyCostUsd).toBeCloseTo(55.75, 6);
  });

  it("5. produces zero batch savings when batchableSharePct is 0%", () => {
    const result = calculateLineCost(
      {
        id: "line-5",
        label: "Realtime",
        currentModelId: "test-frontier-cheaper",
        requestsPerMonth: 10_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 50,
        batchableSharePct: 0,
      },
      TEST_CATALOG
    );

    expect(result.levers.batchSavingsUsd).toBe(0);
  });

  it("6. avoids double-counting caching and batch when cachingAndBatchCombine is false", () => {
    // Model: test-frontier-cheaper (cachingAndBatchCombine = false)
    // 100M input, 0 output, 50% repeated prefix, 100% batchable
    // Uncached input = 50M -> batch saves 50 * ($5 - $2.50) = $125
    // Cached input = 50M -> batch does NOT apply to cached input
    const result = calculateLineCost(
      {
        id: "line-6",
        label: "Nightly Non-Combining",
        currentModelId: "test-frontier-cheaper",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        taskType: "summarisation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 50,
        batchableSharePct: 100,
      },
      TEST_CATALOG
    );

    expect(result.levers.batchSavingsUsd).toBeCloseTo(125, 6);
  });

  it("7. applies batch to all input tokens when cachingAndBatchCombine is true", () => {
    // Isolate cachingAndBatchCombine=true with a single flagship model
    // 100M input, 0 output, 50% repeated prefix, 100% batchable
    // Batch saves on full 100M * ($2 - $1) = $100
    const combiningCatalog: ModelPricing[] = [
      {
        ...TEST_CATALOG[2],
        id: "test-combining-flagship",
        tier: "flagship",
        cachingAndBatchCombine: true,
      },
    ];
    const result = calculateLineCost(
      {
        id: "line-7",
        label: "Nightly Combining",
        currentModelId: "test-combining-flagship",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        taskType: "summarisation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 50,
        batchableSharePct: 100,
      },
      combiningCatalog
    );

    expect(result.levers.batchSavingsUsd).toBeCloseTo(100, 6);
  });

  it("8. never downgrades below flagship or routes to small when must_stay_frontier is set", () => {
    const result = calculateLineCost(
      {
        id: "line-8",
        label: "Critical Agent",
        currentModelId: "test-frontier-expensive",
        requestsPerMonth: 20_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 1_000,
        taskType: "agentic_multistep",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 0,
        batchableSharePct: 0,
      },
      TEST_CATALOG
    );

    expect(result.recommendedModelId).toBe("test-frontier-cheaper");
    expect(result.levers.routingSavingsUsd).toBe(0);
  });

  it("9. handles an already-efficient workload honestly with zero savings", () => {
    const result = calculateLineCost(
      {
        id: "line-9",
        label: "Lean Job",
        currentModelId: "test-small",
        requestsPerMonth: 10_000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixPct: 0,
        batchableSharePct: 0,
      },
      TEST_CATALOG
    );

    expect(result.strategy).toBe("already_efficient");
    expect(result.totalSavingsUsd).toBe(0);
    expect(result.optimisedMonthlyCostUsd).toBeCloseTo(
      result.currentMonthlyCostUsd,
      6
    );
  });

  it("10. computes Meterline 20% committed capacity as a separate add-on on optimised spend", () => {
    // 100M input, 0 output on test-frontier-cheaper ($5/1M) = $500, no levers
    // Meterline 20% add-on = $100 -> withMeterlineMonthlyCostUsd = $400
    const result = calculateLineCost(
      {
        id: "line-10",
        label: "Meterline Add-on",
        currentModelId: "test-frontier-cheaper",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 0,
        batchableSharePct: 0,
      },
      TEST_CATALOG
    );

    expect(result.optimisedMonthlyCostUsd).toBeCloseTo(500, 6);
    expect(result.meterlineAdditionalSavingsUsd).toBeCloseTo(100, 6);
    expect(result.withMeterlineMonthlyCostUsd).toBeCloseTo(400, 6);
  });

  it("11. aggregates multi-line workloads and classifies high vs low savings tiers", () => {
    const highReport = calculateWorkloadCost(
      {
        lines: [
          {
            id: "a",
            label: "Line A",
            currentModelId: "test-frontier-expensive",
            requestsPerMonth: 200_000,
            avgInputTokens: 1_000,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "cheapest_that_works",
            repeatedPrefixPct: 0,
            batchableSharePct: 0,
          },
        ],
      },
      TEST_CATALOG
    );
    expect(highReport.tierBucket).toBe("high_savings");
    expect(highReport.totalAnnualSavingsUsd).toBeCloseTo(
      highReport.totalMonthlySavingsUsd * 12,
      6
    );

    const lowReport = calculateWorkloadCost(
      {
        lines: [
          {
            id: "b",
            label: "Line B",
            currentModelId: "test-small",
            requestsPerMonth: 5_000,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: "chat",
            qualityRequirement: "cheapest_that_works",
            repeatedPrefixPct: 0,
            batchableSharePct: 0,
          },
        ],
      },
      TEST_CATALOG
    );
    expect(lowReport.tierBucket).toBe("low_savings");
  });
});
