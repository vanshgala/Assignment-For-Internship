# TokenTrim by Meterline — LLM Cost Optimizer

A free, no-login web app that helps engineering leads and founders find out where they are overspending on LLM APIs across model selection, prompt caching, batch pricing, and routing. It uses a single bounded LLM call for plain-English workload intake and a 100% deterministic TypeScript engine for all cost calculations.

- **Live Deployed URL:** TODO (paste Vercel URL)
- **Demo Video:** TODO (paste Loom/YouTube link)

## Screenshots
- TODO: Add 3+ screenshots (input form, results page with lever chart, mobile view / shared OG card).

## Quick Start

### 1. Install & Run Locally
```bash
npm install
cp .env.example .env.local
npm run dev
```

### 2. Environment Variables
See `.env.example`:
- `NEXT_PUBLIC_APP_URL` — Public base URL (e.g. `https://your-app.vercel.app`)
- `OPENAI_API_KEY` — Server-only key for `/api/intake`
- `LLM_DAILY_SPEND_CAP_USD` — Daily spend cap (default `2.50`, max `4.50`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Supabase project credentials (run `supabase/schema.sql` in SQL Editor)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — Resend transactional email credentials

### 3. Deploy to Vercel
1. Push to GitHub `main` (`.github/workflows/ci.yml` runs lint, type-check, and tests).
2. Import the repository in Vercel, add the environment variables above, and deploy.

## Decisions & Trade-offs
1. **LLM only for intake, deterministic TypeScript for math:** LLMs hallucinate arithmetic and pricing; keeping all cost math in pure TypeScript makes every dollar auditable and unit-testable.
2. **Mutually exclusive downgrade vs 70/30 routing split:** Prevents double-counting savings on the same requests while still surfacing routing when `good_enough` is selected.
3. **Atomic Postgres RPC for the daily spend cap:** In-memory counters reset across serverless instances; `reserve_llm_daily_spend` reserves cost atomically before calling the LLM.
4. **Server-only Supabase access (`service_role`) + explicit `toPublicReport` sanitizer:** Guarantees `email` and `company` can never leak on `/r/[slug]` even if someone inspects network payloads.
5. **Explicit `null` / `TODO` pricing until manual verification:** Prevents shipping stale or invented model prices in `src/lib/pricing/catalog.ts`.
