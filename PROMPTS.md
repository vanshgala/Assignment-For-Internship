# LLM Intake Prompts & Schema

Plain-English intake is the **only** place an LLM is used in the application. All cost math and model recommendations are deterministic TypeScript.

## System Prompt
See [`src/lib/intake/prompt.ts`](src/lib/intake/prompt.ts):
- Restricts output to valid JSON matching `IntakeResponseSchema`.
- Provides the exact list of allowed `currentModelId` values from `MODEL_CATALOG`.
- Explicitly forbids inventing costs or savings.
- Requires listing every guessed/defaulted field name in `inferredFields` so the review step highlights inferred values to the user before calculation.

## Output Schema (Zod)
See [`src/lib/intake/schema.ts`](src/lib/intake/schema.ts):
- `lines`: array (1–10) of `ExtractedWorkloadLineSchema`:
  - `label`, `currentModelId`, `requestsPerMonth`, `avgInputTokens`, `avgOutputTokens`
  - `taskType`: `chat | classification_extraction | summarisation | code_generation | rag_qa | agentic_multistep`
  - `qualityRequirement`: `must_stay_frontier | good_enough | cheapest_that_works`
  - `repeatedPrefixPct` (0–100), `batchableSharePct` (0–100)
  - `inferredFields`: `string[]`
- `notes`: optional summary string (max 400 chars).

## Rationale
- `temperature: 0.1` + `response_format: { type: "json_object" }` + `max_tokens: 600` + `10s` timeout keeps cost per call tiny (~$0.001–$0.005) and prevents runaway latency.
- `stripMarkdownCodeFences` handles models that occasionally wrap JSON in ` ```json ... ``` `.
- Any timeout, HTTP error, or Zod failure returns `{ fallback: true }` so the UI seamlessly falls back to the manual form.

## Failed Prompt Attempts & Messy Inputs
- **TODO:** Record 1–2 real messy inputs you tested against the live `/api/intake` endpoint during Day 3, what broke in the early prompt, and how you fixed it (also needed for `RETRO.md` Question 3).
