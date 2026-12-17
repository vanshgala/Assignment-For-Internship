import { randomBytes } from "node:crypto";
import { type WorkloadCostReport, type WorkloadInput } from "../engine/types";

export interface StoredReport {
  slug: string;
  workload: WorkloadInput;
  report: WorkloadCostReport;
  email: string;
  company?: string;
  role?: string;
  spendBand?: string;
  priceDropAlerts: boolean;
  createdAt: string;
}

export interface PublicReport {
  slug: string;
  workload: WorkloadInput;
  report: WorkloadCostReport;
  createdAt: string;
}

const globalForReports = globalThis as unknown as {
  __meterlineReports?: Map<string, StoredReport>;
};

const memoryReports =
  globalForReports.__meterlineReports ?? new Map<string, StoredReport>();
globalForReports.__meterlineReports = memoryReports;

export function generateReportSlug(): string {
  return randomBytes(16).toString("base64url");
}

/**
 * Strips all private lead fields (email, company, role, spendBand)
 * before rendering or returning a public report.
 */
export function toPublicReport(stored: StoredReport): PublicReport {
  return {
    slug: stored.slug,
    workload: stored.workload,
    report: stored.report,
    createdAt: stored.createdAt,
  };
}

export async function saveReport(
  input: Omit<StoredReport, "slug" | "createdAt">
): Promise<StoredReport> {
  const stored: StoredReport = {
    ...input,
    slug: generateReportSlug(),
    createdAt: new Date().toISOString(),
  };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    const res = await fetch(`${supabaseUrl}/rest/v1/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        slug: stored.slug,
        workload: stored.workload,
        report: stored.report,
        email: stored.email,
        company: stored.company ?? null,
        role: stored.role ?? null,
        spend_band: stored.spendBand ?? null,
        price_drop_alerts: stored.priceDropAlerts,
        created_at: stored.createdAt,
      }),
    });

    if (!res.ok) {
      throw new Error(`Failed to save report to Supabase (${res.status})`);
    }
    return stored;
  }

  memoryReports.set(stored.slug, stored);
  return stored;
}

export async function getPublicReportBySlug(
  slug: string
): Promise<PublicReport | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/reports?slug=eq.${encodeURIComponent(
        slug
      )}&select=slug,workload,report,created_at&limit=1`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return null;
    }

    const rows = (await res.json()) as Array<{
      slug: string;
      workload: WorkloadInput;
      report: WorkloadCostReport;
      created_at: string;
    }>;

    const row = rows[0];
    if (!row) return null;

    return {
      slug: row.slug,
      workload: row.workload,
      report: row.report,
      createdAt: row.created_at,
    };
  }

  const local = memoryReports.get(slug);
  return local ? toPublicReport(local) : null;
}
