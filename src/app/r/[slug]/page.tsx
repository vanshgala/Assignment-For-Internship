import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicReportBySlug } from "@/lib/reports/store";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pub = await getPublicReportBySlug(slug);
  if (!pub) {
    return { title: "Report Not Found — Meterline" };
  }

  const monthly = Math.round(pub.report.totalMonthlySavingsUsd).toLocaleString();
  const annual = Math.round(pub.report.totalAnnualSavingsUsd).toLocaleString();
  const title = `Save $${monthly}/mo ($${annual}/yr) on LLM APIs — Meterline`;
  const description = `Optimised LLM cost breakdown across ${pub.report.lines.length} workload line(s).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pub = await getPublicReportBySlug(slug);
  if (!pub) {
    notFound();
  }

  const { report } = pub;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Shared LLM Cost Report
          </p>
          <h1 className="mt-1 text-2xl font-bold text-zinc-950 sm:text-3xl dark:text-zinc-50">
            Potential savings: $
            {Math.round(report.totalMonthlySavingsUsd).toLocaleString()}/month
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Check your own stack
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">Current monthly spend</p>
          <p className="mt-1 text-2xl font-bold">
            ${Math.round(report.currentMonthlyCostUsd).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">Optimised monthly spend</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            ${Math.round(report.optimisedMonthlyCostUsd).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">Annual savings</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            ${Math.round(report.totalAnnualSavingsUsd).toLocaleString()}
          </p>
        </div>
      </section>

      <section className="mt-8 space-y-4">
        <h2 className="text-lg font-semibold">Per-line breakdown</h2>
        {report.lines.map((line) => (
          <div
            key={line.lineId}
            className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">{line.label}</h3>
              <span className="text-sm font-medium text-emerald-600">
                Save ${Math.round(line.totalSavingsUsd).toLocaleString()}/mo
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {line.currentModelName} ($
              {Math.round(line.currentMonthlyCostUsd).toLocaleString()}/mo) →{" "}
              {line.recommendedModelName} ($
              {Math.round(line.optimisedMonthlyCostUsd).toLocaleString()}/mo)
            </p>
            <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
              {line.reason}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
