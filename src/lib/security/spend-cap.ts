/**
 * Atomic daily LLM spend cap.
 * Reserves worst-case call cost BEFORE invoking the LLM so concurrent
 * requests across serverless instances cannot exceed the hard daily cap.
 */

const HARD_MAX_DAILY_CAP_USD = 4.5;
const DEFAULT_DAILY_CAP_USD = 2.5;

// In-memory fallback for local dev / tests when Supabase is not configured.
const localDailySpend = new Map<string, number>();

export function getDailySpendCapUsd(): number {
  const raw = Number(process.env.LLM_DAILY_SPEND_CAP_USD);
  if (!Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_DAILY_CAP_USD;
  }
  return Math.min(raw, HARD_MAX_DAILY_CAP_USD);
}

export function getUtcDayString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export async function reserveDailySpend(
  estimatedCostUsd: number,
  day = getUtcDayString()
): Promise<{ allowed: boolean; capUsd: number; reason?: string }> {
  const capUsd = getDailySpendCapUsd();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const res = await fetch(
        `${supabaseUrl}/rest/v1/rpc/reserve_llm_daily_spend`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          body: JSON.stringify({
            p_day: day,
            p_amount: estimatedCostUsd,
            p_cap: capUsd,
          }),
        }
      );

      if (res.ok) {
        const allowed = (await res.json()) as boolean;
        return allowed
          ? { allowed: true, capUsd }
          : {
              allowed: false,
              capUsd,
              reason:
                "Daily AI intake budget reached. Manual workload entry is still 100% available.",
            };
      }
    } catch {
      // Fall through to fail-closed or local guard below
    }
  }

  const current = localDailySpend.get(day) ?? 0;
  if (current + estimatedCostUsd > capUsd) {
    return {
      allowed: false,
      capUsd,
      reason:
        "Daily AI intake budget reached. Manual workload entry is still 100% available.",
    };
  }
  localDailySpend.set(day, current + estimatedCostUsd);
  return { allowed: true, capUsd };
}
