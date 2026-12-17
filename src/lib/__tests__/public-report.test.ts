import { describe, expect, it } from "vitest";
import { toPublicReport, type StoredReport } from "../reports/store";

describe("public report sanitization", () => {
  it("strips email, company, role, and spendBand from public report data", () => {
    const stored: StoredReport = {
      slug: "abc123",
      email: "founder@secretcorp.com",
      company: "Secret Corp",
      role: "CTO",
      spendBand: "$10k-$50k",
      priceDropAlerts: true,
      createdAt: "2026-12-17T00:00:00.000Z",
      workload: {
        lines: [
          {
            id: "1",
            label: "Support",
            currentModelId: "openai-flagship",
            requestsPerMonth: 40_000,
            avgInputTokens: 1000,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixPct: 50,
            batchableSharePct: 0,
          },
        ],
      },
      report: {
        lines: [],
        currentMonthlyCostUsd: 500,
        optimisedMonthlyCostUsd: 200,
        totalMonthlySavingsUsd: 300,
        totalAnnualSavingsUsd: 3600,
        levers: {
          downgradeSavingsUsd: 200,
          routingSavingsUsd: 0,
          cachingSavingsUsd: 100,
          batchSavingsUsd: 0,
        },
        meterlineAdditionalSavingsUsd: 40,
        withMeterlineMonthlyCostUsd: 160,
        tierBucket: "standard",
        summaryMessage: "Summary",
      },
    };

    const pub = toPublicReport(stored);
    const serialized = JSON.stringify(pub);

    expect(serialized).not.toContain("founder@secretcorp.com");
    expect(serialized).not.toContain("Secret Corp");
    expect(serialized).not.toContain("CTO");
    expect(pub).not.toHaveProperty("email");
    expect(pub).not.toHaveProperty("company");
    expect(pub.slug).toBe("abc123");
    expect(pub.report.totalMonthlySavingsUsd).toBe(300);
  });
});
