# Architecture — TokenTrim by Meterline

## System Diagram

```mermaid
flowchart TD
    U[Visitor Browser] -->|1. Plain-English or Manual Input| UI[Next.js Client Form + localStorage]
    UI -->|2. POST /api/intake| RL[Per-IP Rate Limiter]
    RL --> SC[Atomic Daily Spend Cap RPC]
    SC --> LLM[OpenAI Structured JSON]
    LLM -->|Zod Validation + Inferred Badges| UI
    UI -->|3. Deterministic Cost Engine| CE[Pure TypeScript Cost Engine]
    CE -->|4. Results + Lever Chart| UI
    UI -->|5. POST /api/reports| API[Reports API + Rate Limit]
    API --> DB[(Supabase Postgres + RLS)]
    API --> EM[Resend Transactional Email]
    V[Public Visitor] -->|GET /r/slug| PUB[Public Report Page + Dynamic OG Image]
    PUB --> DB
```

## Data Flow (Plain-English Input to Final Report)
1. **Input & Persistence:** The visitor enters a plain-English description or fills the multi-line workload form (`src/components/OptimizerApp.tsx`), persisted in `localStorage`.
2. **LLM Intake (Optional):** `POST /api/intake` checks input length (`<= 1,500` chars), per-IP rate limit (`10/min`), and the atomic daily spend cap (`reserve_llm_daily_spend`), then calls a cheap model (`gpt-4o-mini`) with `max_tokens: 600` and a `10s` timeout. The JSON output is validated with `IntakeResponseSchema` and displayed for user review with `Inferred` badges. Any failure falls back to the manual form.
3. **Deterministic Cost Engine:** `calculateWorkloadCost` (`src/lib/engine/cost-engine.ts`) runs purely in TypeScript with zero LLM calls:
   - Baseline monthly cost -> mutually exclusive Full Downgrade vs 70/30 Routing Split -> Prompt Caching (including 1% cache write cost) -> Batch Pricing (respecting `cachingAndBatchCombine`) -> Meterline 20% committed-capacity add-on.
4. **Lead Capture & Sharing:** After viewing results, the user submits email + optional metadata to `POST /api/reports`. The server generates an unguessable 128-bit `slug`, stores the record in Supabase Postgres (RLS enabled, server-only `service_role` access), emails the link via Resend, and exposes `/r/[slug]` + `/r/[slug]/opengraph-image` with all PII (`email`, `company`, `role`, `spendBand`) stripped.

## Stack Justification
- **Next.js (App Router) + TypeScript (`strict: true`):** Single codebase for UI, server-side API routes (keeping API/DB/email keys off the client), and `next/og` dynamic Open Graph images.
- **Tailwind CSS:** Fast, mobile-first styling with zero runtime CSS overhead for Lighthouse Performance.
- **Zod:** Shared runtime validation across pricing catalog, workload form, and LLM JSON output.
- **Vitest:** Fast unit testing for pure TypeScript cost math and schema validation.
- **Supabase + Resend + Vercel:** Zero-ops Postgres with RLS + RPC for atomic spend caps, simple transactional email, and instant serverless deployment.

## Bounding LLM Cost & Latency
- **Input cap:** 1,500 characters max.
- **Output cap:** `max_tokens: 600` and `temperature: 0.1`.
- **Timeout:** `10s` `AbortSignal.timeout`.
- **Per-IP rate limit:** 10 requests/minute on `/api/intake` (5/minute on `/api/reports`).
- **Atomic daily spend cap:** `reserve_llm_daily_spend` in Postgres reserves worst-case call cost (`$0.005`) *before* calling the LLM, clamping `LLM_DAILY_SPEND_CAP_USD` below `$4.50/day`.

## Scaling to 10,000 Reports / Day
- Replace the in-memory per-IP rate limiter with Upstash Redis so rate limits hold globally across edge/serverless regions.
- Cache static pricing lookups and pre-render OG images with CDN `Cache-Control` headers (`immutable` per report slug).
- Add a background queue (e.g., Inngest / QStash) for Resend email delivery and future price-drop alert re-calculations.
- Partition or index `reports(created_at, slug)` in Postgres and archive old anonymous reports.
