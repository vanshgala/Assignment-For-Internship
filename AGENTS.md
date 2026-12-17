<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


# Project Instructions — Meterline Round 1 Assignment

## Working Rules
- **One step at a time:** Work only on the requested step. Keep changes small enough to commit separately.
- **Plan & explain:** Before coding, give a short plan and trade-offs. After coding, explain the key parts so they can be defended in an interview.
- **No fabricated data:** Never invent model names, prices, benchmarks, quotes, or user feedback. Put `TODO` and specify what needs to be checked against official sources.
- **No secrets:** Never commit API keys, tokens, or credentials in the repo or client bundle. All LLM/DB/email calls go through server-side routes/functions.
- **Git hygiene:** Use Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`). Commits must be spread across at least 5 distinct calendar days within the 6-day window.

## Stack
- **Framework:** Next.js (App Router), TypeScript (`strict: true`)
- **Styling:** Tailwind CSS
- **Validation:** Zod
- **Testing:** Vitest
- **Backend / Email / Hosting:** Supabase (Postgres), Resend, Vercel

## Brief Requirements Checklist

### 6 Required MVP Features
1. **Workload input:**
   - Support current models from at least 6 providers: OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and 1 hosted open-weight provider (e.g., Llama on Groq or Together).
   - Include flagship, mid-tier, and smallest model per provider.
   - Multi-line workloads: provider & model, requests/month, avg input & output tokens/request, task type (`chat`, `classification/extraction`, `summarisation`, `code generation`, `RAG/Q&A`, `agentic/multi-step`), quality requirement (`must stay frontier`, `good enough is fine`, `cheapest that works`), repeated prefix share (%), batchable share (%).
   - Persist form state across page reloads.
2. **Plain-English intake (only LLM feature):**
   - Text box for plain-English workload description -> structured JSON output validated with Zod.
   - Editable review step before calculation; mark inferred values.
   - Graceful fallback to manual form on timeout, API error, or invalid JSON. Tool must work with AI turned off.
   - Full prompts + schema documented in `PROMPTS.md`.
3. **Deterministic cost engine:**
   - Pure TypeScript, zero LLM calls.
   - Current monthly cost, model downgrade, prompt caching, batch pricing, routing split (with stated assumption), committed capacity (Meterline flat 20% off list).
   - No double-counting; document lever order and why.
   - Quality tiers backed by sources in `MODEL_TIERS.md`; prices backed by official URLs + dates in `PRICING_SOURCES.md`.
4. **Results page:**
   - Headline numbers: current monthly spend, optimised monthly spend, annual savings.
   - Per-line breakdown with one-sentence reason.
   - Top 3 model options per line (price, quality tier, trade-off).
   - Chart of savings by lever.
   - >$1,000/mo: feature Meterline prominently. <$50/mo or already efficient: honest message + price-drop alerts signup.
5. **Lead capture, storage, and abuse protection:**
   - Email (required), optional company, role, monthly LLM spend band.
   - Stored in Supabase (Postgres) with RLS; transactional email via Resend with report link.
   - Per-IP rate limiting on lead form and LLM endpoint, max input length, capped output tokens, and hard daily spend cap (<$5/day) enforced atomically across serverless instances.
6. **Shareable result URL:**
   - Unique public URL per report; strip email and company name from public view.
   - Dynamic Open Graph image showing savings figure + Twitter/X card tags.

### Constraints
- Lighthouse mobile scores on deployed URL: Performance >= 85, Accessibility >= 90, Best Practices >= 90.
- No prebuilt dashboard templates or website builders.
- Cost safety: visitors cannot run up >$5/day on the LLM key.

### Required Repo-Root Files (Exact Names)
- `README.md` (2-3 sentences, 3+ screenshots, demo video link, quick start, 5 Decisions/trade-offs, deployed URL)
- `ARCHITECTURE.md` (Mermaid/ASCII diagram, data flow, stack justification, cost/latency bounds, 10k reports/day scaling)
- `BUILD_LOG.md` (1 entry/day for all 6 days in exact format)
- `RETRO.md` (5 questions, 150-400 words each)
- `TESTS.md` (list all tests; min 8 total: >=5 cost engine, >=2 LLM output validation)
- `.github/workflows/ci.yml` (lint, type-check, tests on push to `main`)
- `PRICING_SOURCES.md` (official URLs + date checked in exact format)
- `MODEL_TIERS.md` (quality tiers per task type + sources + judgment notes)
- `PROMPTS.md` (full prompts, output schema, rationale, failed attempts)
- `GTM.md` (300-700 words)
- `UNIT_ECONOMICS.md` (300-700 words)
- `CUSTOMER_CONVERSATIONS.md` (3 real conversations, 150-300 words each)
- `LANDING_COPY.md` (hero <=10w, subheadline <=25w, CTA, labeled mocked social proof, 5 FAQs)
- `METRICS.md` (200-500 words)
