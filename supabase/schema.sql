-- Run this in your Supabase SQL Editor

create extension if not exists pgcrypto;

-- 1. Reports & Lead Capture table
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  workload jsonb not null,
  report jsonb not null,
  email text not null,
  company text,
  role text,
  spend_band text,
  price_drop_alerts boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists reports_slug_idx on public.reports (slug);

alter table public.reports enable row level security;

-- Deny direct anonymous reads/writes; all access goes through Next.js server routes
-- using SUPABASE_SERVICE_ROLE_KEY so email/company are never exposed publicly.
drop policy if exists "No direct public access to reports" on public.reports;
create policy "No direct public access to reports"
  on public.reports
  for all
  using (false)
  with check (false);

-- 2. Atomic daily LLM spend cap table
create table if not exists public.llm_daily_spend (
  day date primary key,
  spent_usd numeric(10, 4) not null default 0
);

alter table public.llm_daily_spend enable row level security;

drop policy if exists "No direct public access to spend" on public.llm_daily_spend;
create policy "No direct public access to spend"
  on public.llm_daily_spend
  for all
  using (false)
  with check (false);

-- Atomic reservation RPC: inserts or increments today's spend ONLY if spent_usd + p_amount <= p_cap
create or replace function public.reserve_llm_daily_spend(
  p_day date,
  p_amount numeric,
  p_cap numeric
) returns boolean
language plpgsql
security definer
as $$
declare
  v_ok boolean;
begin
  insert into public.llm_daily_spend (day, spent_usd)
  values (p_day, p_amount)
  on conflict (day) do update
    set spent_usd = public.llm_daily_spend.spent_usd + excluded.spent_usd
    where public.llm_daily_spend.spent_usd + excluded.spent_usd <= p_cap;

  get diagnostics v_ok = row_count;
  return v_ok;
end;
$$;
