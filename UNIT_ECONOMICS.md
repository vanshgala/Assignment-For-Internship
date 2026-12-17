# Unit Economics

All figures below state explicit assumptions for Meterline's committed-capacity & routing business.

## Value of a Converted Customer (LTV)
- **Target customer LLM spend:** Assume an average qualified customer spends **$8,000/month** on LLM APIs before optimization, or **$5,000/month** after list-price optimizations (downgrade, caching, batch).
- **Meterline pricing:** Meterline sells committed capacity at **20% off list** ($4,000/month billed to customer).
- **Gross margin assumption:** Assume Meterline buys wholesale/committed capacity at ~35% off list ($3,250/month COGS) and retains a **15%–18% gross margin** on volume (~**$700/month gross profit** per customer, or **$8,400/year**).
- **Retention assumption:** Average customer lifetime of **18 months** (1.5 years) -> **LTV = $700 × 18 = $12,600** gross profit per converted customer.

## Customer Acquisition Cost (CAC) by Channel
- **Organic Social / Show HN / Community Launches:** ~$0 ad spend; ~15 hours of founder/engineer time valued at $75/hr = **$1,125** total. If it yields 5 paying customers -> **CAC ≈ $225**.
- **Direct Outbound (LinkedIn / Founder DMs):** ~10 hours/month ($750 time cost) for 2 paying customers -> **CAC ≈ $375**.
- **Content / Teardown Posts + Viral `/r/[slug]` Shares:** ~8 hours/month ($600) + ~$5/month LLM intake cost + ~$25/month hosting/Resend = $630 for 3 paying customers -> **CAC ≈ $210**.
- **Blended MVP CAC:** **~$250–$350** (LTV:CAC > **35:1** on organic/content channels, leaving huge headroom to scale into paid search/sponsorships later).

## Required Conversion Funnel
Suppose 1,000 monthly visitors try the calculator:
- **40% run a calculation:** 400 completed reports.
- **20% enter email to save/share:** 80 leads.
- **25% of leads have >$1,000/mo savings (qualified):** 20 high-savings leads.
- **25% of qualified leads book a call:** 5 calls booked.
- **20% of calls close to paying customers:** **1 new customer per 1,000 visitors** (0.1% visitor-to-customer, or 1.25% lead-to-customer).
- At $12,600 LTV, 1 customer covers ~$12,600 in acquisition/tool costs—meaning the funnel is profitable even if paid CAC rises to **$3,000+** (a 4:1 LTV:CAC floor).

## Path to $1M ARR in 18 Months
- **$1M ARR** = **$83,333/month** in gross-margin revenue (or ~$463k/month in GMV at 18% margin).
- At **$700/month gross profit** per average customer, Meterline needs **~120 active paying customers** by Month 18 (or **~7 net new customers/month** on average).
- At a 0.1% visitor-to-customer rate, 7 customers/month requires **~7,000 monthly visitors** (or **~3,500 visitors/month** if visitor-to-report-to-call conversion doubles to 0.2% via observability integrations and `/r/[slug]` sharing).
- **What must be true:** (1) Committed-capacity wholesale spread stays >= 15%, (2) annual churn stays < 25%, and (3) at least 20% of saved reports come from >$1,000/mo teams.
