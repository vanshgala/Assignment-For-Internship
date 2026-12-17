# Automated Tests

Run all tests locally or in CI with:

```bash
npm test
```

## Test Inventory (20 tests across 5 files)

1. `src/lib/__tests__/smoke.test.ts` (1 test)
   - Verifies Vitest + TypeScript runner works.
2. `src/lib/__tests__/pricing-catalog.test.ts` (3 tests)
   - Validates `MODEL_CATALOG` against `ModelCatalogSchema`.
   - Verifies all 6 required providers have `flagship`, `mid`, and `small` tiers.
   - Verifies `getModelById` lookup.
3. `src/lib/__tests__/cost-engine.test.ts` (11 tests)
   - Baseline monthly cost math from token volumes.
   - No double-counting between downgrade and routing split.
   - Lever savings sum equals exact total savings.
   - Cache write cost accounting (1% write + 99% read).
   - 0% batch share produces $0 batch savings.
   - 100% batch share with `cachingAndBatchCombine: false` (batch only on uncached input + output).
   - 100% batch share with `cachingAndBatchCombine: true`.
   - `must_stay_frontier` never downgrades below flagship and disables routing split.
   - Already-efficient workload produces $0 savings honestly.
   - Meterline flat 20% committed capacity add-on on optimised list spend.
   - Multi-line aggregation and `high_savings` (>$1,000/mo) vs `low_savings` (<$50/mo) tier classification.
4. `src/lib/__tests__/intake-validation.test.ts` (4 tests)
   - Valid structured JSON with `inferredFields` passes `IntakeResponseSchema`.
   - Markdown-fenced JSON is unwrapped and validated.
   - Non-JSON LLM output fails cleanly for manual fallback.
   - Out-of-bounds / invalid-enum JSON fails Zod validation.
5. `src/lib/__tests__/public-report.test.ts` (1 test)
   - `toPublicReport` strips `email`, `company`, `role`, and `spendBand` from shared report payloads.
