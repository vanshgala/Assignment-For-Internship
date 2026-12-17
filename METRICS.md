# Product & Growth Metrics

Because teams audit their LLM stack a few times a year (not daily), **Daily Active Users (DAU) is the wrong metric**. Every metric below measures lead quality and conversion for a periodic B2B calculator.

## North Star Metric
**Qualified High-Savings Reports Saved per Week** (reports with **>$1,000/month** in identified savings where the user submits an email).
- **Why:** It combines genuine user value (real savings found, not inflated numbers) with Meterline's exact ICP (teams spending enough to buy committed capacity).

## 3 Input Metrics That Drive It
1. **Calculator Completion Rate:** `% of landing visitors who run calculateWorkloadCost`. Measures whether plain-English intake + defaults remove the token-counting friction.
2. **Post-Result Lead Capture Rate:** `% of completed reports where the user enters an email`. Measures trust in the deterministic breakdown (if users distrust the math, they won't give their email).
3. **Share-to-New-Calculation Multiplier:** `new calculations started from /r/[slug] "Check your own stack" / total shared reports`. Measures the organic growth loop.

## What We Would Instrument First
1. Server-side event on `POST /api/reports` logging `{ tierBucket, totalMonthlySavingsUsd, usedAiIntake, lineCount }` (no PII in analytics).
2. Client event on `Calculate savings` click (`intake_method: "ai" | "manual"`).
3. Referral click event on `/r/[slug]` `"Check your own stack"` button.

## What Number Would Make Us Change Direction
- **If Lead Capture Rate < 8% after 100+ completed reports:** Users either don't trust the savings math or don't see enough value to email themselves the report—we would add side-by-side live prompt spot-checks and show exact per-token formulas inline.
- **If < 10% of saved reports are >$1,000/mo:** Our distribution is hitting hobbyists instead of Series A–B engineering leads—we would shift GTM from general Twitter/Reddit to FinOps, MLOps, and observability tool partnerships.
