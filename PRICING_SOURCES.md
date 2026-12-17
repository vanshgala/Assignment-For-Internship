# Pricing Sources

Every price used in the deterministic cost engine traces to the official provider pricing pages checked on **2026-12-17**.

## OpenAI
- GPT-6.3 Astra: input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- GPT-6.2 Sol: input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- GPT-6 Luna: input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- Prompt caching: read $0.40 (Astra), $0.10 (Sol), $0.01 (Luna) per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- Batch API: 50% off standard input/output (e.g., Astra $4.00/$20.00, Sol $1.00/$5.00, Luna $0.05/$0.25) — https://platform.openai.com/docs/guides/batch — checked 2026-12-17

## Anthropic
- Claude Opus 5.5: input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-17
- Claude Sonnet 5.5: input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-17
- Claude Haiku 5.5 (<=100K): input $0.10 / output $0.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-17
- Prompt caching: write (5-min 1.25x) $5.00 / read $0.20 (Opus 5.5); write $2.50 / read $0.10 (Sonnet 5.5); write $0.125 / read $0.01 (Haiku 5.5) per 1M tokens — https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching — checked 2026-12-17
- Message Batches: 50% off standard input, output, cache write, and cache read (stacks with prompt caching) — https://docs.anthropic.com/en/docs/build-with-claude/batch-processing — checked 2026-12-17

## Google (Gemini)
- Gemini 4 Carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Gemini 4 Hydrogen: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Gemini 3.5 Flash-Lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Prompt caching: implicit/context caching ~90% off input (Carbon $0.40, Hydrogen $0.15, Flash-Lite $0.03 per 1M tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Batch API: 50% off standard input/output (combines with context caching) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17

## Mistral
- Mistral Medium 3.5: input $1.50 / output $7.50 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-17
- Mistral Large 3: input $0.50 / output $1.50 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-17
- Ministral 3 (3B): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-17
- Prompt caching: ~90% off input ($0.15 Medium 3.5, $0.05 Large 3, $0.01 Ministral 3 3B per 1M tokens) — https://docs.mistral.ai/inference/pricing/ — checked 2026-12-17
- Batch API: 50% off standard input/output — https://docs.mistral.ai/capabilities/batch/ — checked 2026-12-17

## DeepSeek
- DeepSeek-V4-Pro (`deepseek-v4-pro`, off-peak): input $0.66 / output $1.98 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- DeepSeek-V4.1-Flash (`deepseek-flash`, off-peak): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Prompt caching (off-peak cache hit): $0.022 (V4-Pro), $0.003 (V4.1-Flash) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17

## Hosted Open-Weight (Groq)
- Llama 3.3 70B Versatile: input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
- Llama 4 Maverick 17B: input $0.20 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
- Llama 3.1 8B Instant: input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-17
- Batch API: 50% off standard input/output (does not stack with prompt caching) — https://groq.com/pricing — checked 2026-12-17
