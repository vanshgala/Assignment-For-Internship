import { describe, expect, it } from "vitest";
import { MODEL_CATALOG, getModelById, getModelsByProvider } from "../pricing/catalog";
import { ModelCatalogSchema, ProviderIdSchema, ModelTierSchema } from "../pricing/schema";

describe("pricing catalog", () => {
  it("validates the entire catalog against ModelCatalogSchema", () => {
    const parsed = ModelCatalogSchema.safeParse(MODEL_CATALOG);
    expect(parsed.success).toBe(true);
  });

  it("includes all 6 required providers with flagship, mid, and small tiers", () => {
    for (const providerId of ProviderIdSchema.options) {
      const models = getModelsByProvider(providerId);
      const tiers = new Set(models.map((m) => m.tier));
      for (const tier of ModelTierSchema.options) {
        expect(tiers.has(tier)).toBe(true);
      }
    }
  });

  it("looks up models by stable id", () => {
    const model = getModelById("anthropic-flagship");
    expect(model).toBeDefined();
    expect(model?.providerId).toBe("anthropic");
    expect(model?.tier).toBe("flagship");
  });
});
