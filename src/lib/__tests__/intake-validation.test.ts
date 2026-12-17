import { describe, expect, it } from "vitest";
import { parseAndValidateIntakeJson } from "../intake/schema";

describe("LLM intake output validation", () => {
  it("accepts valid structured JSON and preserves inferredFields", () => {
    const mockOutput = JSON.stringify({
      lines: [
        {
          label: "Support Bot",
          currentModelId: "openai-flagship",
          requestsPerMonth: 40000,
          avgInputTokens: 1200,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 60,
          batchableSharePct: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct"],
        },
      ],
      notes: "Assumed typical support chat token lengths.",
    });

    const result = parseAndValidateIntakeJson(mockOutput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.lines).toHaveLength(1);
      expect(result.data.lines[0]?.inferredFields).toContain("avgInputTokens");
    }
  });

  it("unwraps markdown code fences when an LLM wraps JSON output", () => {
    const fencedOutput = `\`\`\`json
{
  "lines": [
    {
      "label": "Nightly Tagger",
      "currentModelId": "anthropic-mid",
      "requestsPerMonth": 200000,
      "avgInputTokens": 400,
      "avgOutputTokens": 50,
      "taskType": "classification_extraction",
      "qualityRequirement": "cheapest_that_works",
      "repeatedPrefixPct": 30,
      "batchableSharePct": 100,
      "inferredFields": ["avgInputTokens", "avgOutputTokens"]
    }
  ]
}
\`\`\``;

    const result = parseAndValidateIntakeJson(fencedOutput);
    expect(result.ok).toBe(true);
  });

  it("rejects non-JSON LLM output so the app falls back to manual form", () => {
    const badOutput = "Sure! Here is your workload: 40k chats on GPT-4.";
    const result = parseAndValidateIntakeJson(badOutput);
    expect(result.ok).toBe(false);
  });

  it("rejects JSON that violates Zod schema bounds or enum values", () => {
    const invalidSchemaOutput = JSON.stringify({
      lines: [
        {
          label: "Bad Line",
          currentModelId: "openai-flagship",
          requestsPerMonth: -10,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "unknown_task",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 150,
          batchableSharePct: 0,
          inferredFields: [],
        },
      ],
    });

    const result = parseAndValidateIntakeJson(invalidSchemaOutput);
    expect(result.ok).toBe(false);
  });
});
