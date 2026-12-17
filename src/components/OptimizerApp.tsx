"use client";

import { useEffect, useState } from "react";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import {
  calculateWorkloadCost,
  isVerifiedPricing,
} from "@/lib/engine/cost-engine";
import {
  type QualityRequirement,
  type TaskType,
  type WorkloadCostReport,
  type WorkloadLineInput,
  WorkloadInputSchema,
} from "@/lib/engine/types";
import {
  INTAKE_MAX_INPUT_CHARS,
  type IntakeResponse,
} from "@/lib/intake/schema";

const STORAGE_KEY = "meterline_workload_v1";

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / Multi-step",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

function createDefaultLine(index: number, uniqueSuffix?: number): WorkloadLineInput {
  return {
    id: uniqueSuffix ? `line-${uniqueSuffix}-${index}` : `line-default-${index}`,
    label: index === 1 ? "Support Chat" : `Workload ${index}`,
    currentModelId: MODEL_CATALOG[0]?.id ?? "openai-flagship",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 50,
    batchableSharePct: 0,
  };
}

export default function OptimizerApp() {
  const [aiEnabled, setAiEnabled] = useState(true);
  const [description, setDescription] = useState("");
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeMessage, setIntakeMessage] = useState<string | null>(null);
  const [inferredByIndex, setInferredByIndex] = useState<Record<number, string[]>>({});
  const [pendingReview, setPendingReview] = useState(false);

  const [lines, setLines] = useState<WorkloadLineInput[]>([createDefaultLine(1)]);
  const [hydrated, setHydrated] = useState(false);

  const [calcError, setCalcError] = useState<string | null>(null);
  const [report, setReport] = useState<WorkloadCostReport | null>(null);

  // Lead capture state (shown only after results)
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [priceDropAlerts, setPriceDropAlerts] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = WorkloadInputSchema.safeParse(JSON.parse(saved));
          if (parsed.success) {
            setLines(parsed.data.lines);
          }
        }
      } catch {
        // Ignore corrupt localStorage
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines }));
    } catch {
      // Ignore quota errors
    }
  }, [lines, hydrated]);

  async function handleAnalyzePlainEnglish(e: React.FormEvent) {
    e.preventDefault();
    setIntakeMessage(null);
    setCalcError(null);

    if (!aiEnabled) {
      setIntakeMessage("AI intake is turned off. Please edit the manual form below.");
      return;
    }

    setIntakeLoading(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, aiEnabled }),
      });

      const data = (await res.json()) as {
        fallback?: boolean;
        error?: string;
        intake?: IntakeResponse;
      };

      if (data.fallback || !data.intake) {
        setIntakeMessage(
          data.error ?? "Could not extract workload. Please use the manual form below."
        );
        return;
      }

      const nextInferred: Record<number, string[]> = {};
      const extractedLines: WorkloadLineInput[] = data.intake.lines.map(
        (item, idx) => {
          nextInferred[idx] = item.inferredFields;
          return {
            id: `ai-line-${Date.now()}-${idx}`,
            label: item.label,
            currentModelId: item.currentModelId,
            requestsPerMonth: item.requestsPerMonth,
            avgInputTokens: item.avgInputTokens,
            avgOutputTokens: item.avgOutputTokens,
            taskType: item.taskType,
            qualityRequirement: item.qualityRequirement,
            repeatedPrefixPct: item.repeatedPrefixPct,
            batchableSharePct: item.batchableSharePct,
          };
        }
      );

      setLines(extractedLines);
      setInferredByIndex(nextInferred);
      setPendingReview(true);
      setReport(null);
      setIntakeMessage(
        "Extracted workload below. Fields marked 'Inferred' were estimated—review and edit before calculating."
      );
    } catch {
      setIntakeMessage("Network error during AI intake. Please use the manual form below.");
    } finally {
      setIntakeLoading(false);
    }
  }

  function updateLine<K extends keyof WorkloadLineInput>(
    index: number,
    key: K,
    value: WorkloadLineInput[K]
  ) {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, [key]: value } : line))
    );
  }

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    setCalcError(null);
    setShareUrl(null);

    const parsed = WorkloadInputSchema.safeParse({ lines });
    if (!parsed.success) {
      setCalcError(
        parsed.error.issues[0]?.message ?? "Please check your workload inputs."
      );
      return;
    }

    const unverified = parsed.data.lines.filter((l) => {
      const model = MODEL_CATALOG.find((m) => m.id === l.currentModelId);
      return !model || !isVerifiedPricing(model);
    });

    if (unverified.length > 0) {
      setCalcError(
        `Pricing for "${unverified[0]?.currentModelId}" is currently marked TODO in src/lib/pricing/catalog.ts. Verify official prices in PRICING_SOURCES.md and catalog.ts to run live calculations.`
      );
      return;
    }

    try {
      const result = calculateWorkloadCost(parsed.data, MODEL_CATALOG);
      setReport(result);
      setPendingReview(false);
    } catch (err) {
      setCalcError(
        err instanceof Error ? err.message : "Failed to calculate workload cost."
      );
    }
  }

  async function handleSaveLead(e: React.FormEvent) {
    e.preventDefault();
    if (!report) return;
    setLeadError(null);
    setLeadSubmitting(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          company: company || undefined,
          role: role || undefined,
          spendBand: spendBand || undefined,
          priceDropAlerts:
            report.tierBucket === "low_savings" ? true : priceDropAlerts,
          workload: { lines },
          report,
        }),
      });

      const data = (await res.json()) as { publicUrl?: string; error?: string };
      if (!res.ok || !data.publicUrl) {
        setLeadError(data.error ?? "Failed to save report.");
        return;
      }

      setShareUrl(data.publicUrl);
    } catch {
      setLeadError("Network error while saving report.");
    } finally {
      setLeadSubmitting(false);
    }
  }

  const maxLever = report
    ? Math.max(
        1,
        report.levers.downgradeSavingsUsd,
        report.levers.routingSavingsUsd,
        report.levers.cachingSavingsUsd,
        report.levers.batchSavingsUsd
      )
    : 1;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8 space-y-2">
        <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          TokenTrim by Meterline · Free LLM Cost Audit
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-zinc-50">
          Find out where you overspend on LLM APIs
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-zinc-600 sm:text-base dark:text-zinc-400">
          Describe your workload in plain English or enter your numbers below. No
          login required—get an instant deterministic breakdown across model
          right-sizing, prompt caching, batch pricing, and routing.
        </p>
      </header>

      {/* Plain-English AI Intake */}
      <section
        aria-labelledby="ai-intake-heading"
        className="mb-8 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="ai-intake-heading" className="text-base font-semibold">
            Option 1: Describe your workload in plain English
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300"
            />
            AI intake {aiEnabled ? "On" : "Off"}
          </label>
        </div>

        <form onSubmit={handleAnalyzePlainEnglish} className="space-y-3">
          <div>
            <label htmlFor="plain-english-input" className="sr-only">
              Plain-English workload description
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={INTAKE_MAX_INPUT_CHARS}
              disabled={!aiEnabled || intakeLoading}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder='e.g. "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
              className="w-full rounded-xl border border-zinc-300 bg-white p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <div className="mt-1 flex justify-between text-xs text-zinc-500">
              <span>
                Used only to pre-fill the form below. Cost math is 100%
                deterministic.
              </span>
              <span>
                {description.length}/{INTAKE_MAX_INPUT_CHARS}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={!aiEnabled || intakeLoading || description.trim().length < 10}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {intakeLoading ? "Extracting workload..." : "Pre-fill from description"}
          </button>
        </form>

        {intakeMessage && (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
          >
            {intakeMessage}
          </p>
        )}
      </section>

      {/* Manual / Review Workload Form */}
      <section aria-labelledby="workload-form-heading" className="mb-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="workload-form-heading" className="text-lg font-semibold">
            {pendingReview
              ? "Review & edit extracted workload"
              : "Workload details"}
          </h2>
          <button
            type="button"
            onClick={() =>
              setLines((prev) => [
                ...prev,
                createDefaultLine(prev.length + 1, Date.now()),
              ])
            }
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            + Add workload line
          </button>
        </div>

        <form onSubmit={handleCalculate} className="space-y-6">
          {lines.map((line, idx) => {
            const inferred = new Set(inferredByIndex[idx] ?? []);
            const badge = (field: string) =>
              inferred.has(field) ? (
                <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                  Inferred
                </span>
              ) : null;

            return (
              <fieldset
                key={line.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="mb-4 flex items-center justify-between">
                  <legend className="text-sm font-semibold">
                    Line {idx + 1}: {line.label || "Untitled"}
                  </legend>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-xs text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`label-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Workload name {badge("label")}
                    </label>
                    <input
                      id={`label-${idx}`}
                      type="text"
                      required
                      value={line.label}
                      onChange={(e) => updateLine(idx, "label", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`model-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Current provider & model {badge("currentModelId")}
                    </label>
                    <select
                      id={`model-${idx}`}
                      value={line.currentModelId}
                      onChange={(e) =>
                        updateLine(idx, "currentModelId", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {MODEL_CATALOG.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.providerName} — {m.tier} ({m.modelName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`req-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Requests / month {badge("requestsPerMonth")}
                    </label>
                    <input
                      id={`req-${idx}`}
                      type="number"
                      min={1}
                      required
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLine(
                          idx,
                          "requestsPerMonth",
                          Number(e.target.value) || 1
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor={`in-${idx}`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Avg input tokens {badge("avgInputTokens")}
                      </label>
                      <input
                        id={`in-${idx}`}
                        type="number"
                        min={1}
                        required
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateLine(
                            idx,
                            "avgInputTokens",
                            Number(e.target.value) || 1
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`out-${idx}`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Avg output tokens {badge("avgOutputTokens")}
                      </label>
                      <input
                        id={`out-${idx}`}
                        type="number"
                        min={0}
                        required
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(
                            idx,
                            "avgOutputTokens",
                            Number(e.target.value) || 0
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`task-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Task type {badge("taskType")}
                    </label>
                    <select
                      id={`task-${idx}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(idx, "taskType", e.target.value as TaskType)
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {Object.entries(TASK_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`qual-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Quality requirement {badge("qualityRequirement")}
                    </label>
                    <select
                      id={`qual-${idx}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          idx,
                          "qualityRequirement",
                          e.target.value as QualityRequirement
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {Object.entries(QUALITY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`prefix-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Repeated prefix share (%) {badge("repeatedPrefixPct")}
                    </label>
                    <input
                      id={`prefix-${idx}`}
                      type="number"
                      min={0}
                      max={100}
                      value={line.repeatedPrefixPct}
                      onChange={(e) =>
                        updateLine(
                          idx,
                          "repeatedPrefixPct",
                          Math.min(100, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Share of input tokens that stay identical across requests (system prompt / docs).
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor={`batch-${idx}`}
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Batchable share (%) {badge("batchableSharePct")}
                    </label>
                    <input
                      id={`batch-${idx}`}
                      type="number"
                      min={0}
                      max={100}
                      value={line.batchableSharePct}
                      onChange={(e) =>
                        updateLine(
                          idx,
                          "batchableSharePct",
                          Math.min(100, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Share of requests that can wait up to 24h for async Batch API discounts.
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-zinc-500">
                  Tip: ~1,000 tokens is roughly 750 English words.
                </p>
              </fieldset>
            );
          })}

          {calcError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
            >
              {calcError}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 sm:w-auto"
          >
            Calculate savings
          </button>
        </form>
      </section>

      {/* Results Section */}
      {report && (
        <section aria-labelledby="results-heading" className="space-y-8">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h2 id="results-heading" className="text-lg font-semibold">
              Your LLM Cost Breakdown
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {report.summaryMessage}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
                <p className="text-xs text-zinc-500">Current monthly spend</p>
                <p className="mt-1 text-3xl font-bold">
                  ${Math.round(report.currentMonthlyCostUsd).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-950/40">
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Optimised monthly spend
                </p>
                <p className="mt-1 text-3xl font-bold text-emerald-700 dark:text-emerald-400">
                  ${Math.round(report.optimisedMonthlyCostUsd).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-950/40">
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Annual savings
                </p>
                <p className="mt-1 text-3xl font-bold text-emerald-700 dark:text-emerald-400">
                  ${Math.round(report.totalAnnualSavingsUsd).toLocaleString()}
                </p>
              </div>
            </div>

            {report.tierBucket === "high_savings" && (
              <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/50">
                <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Unlock an extra $
                  {Math.round(report.meterlineAdditionalSavingsUsd).toLocaleString()}
                  /mo with Meterline Committed Capacity (20% off list)
                </p>
                <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-300">
                  Save your report below to book a 15-minute architecture &
                  committed-rate call with Meterline.
                </p>
              </div>
            )}

            {/* Accessible Lever Chart */}
            <div className="mt-6">
              <h3 className="text-sm font-semibold">Savings by lever ($/month)</h3>
              <div
                role="img"
                aria-label="Bar chart of monthly savings by optimization lever"
                className="mt-3 space-y-2.5"
              >
                {[
                  {
                    name: "Model downgrade",
                    value: report.levers.downgradeSavingsUsd,
                  },
                  {
                    name: "Routing split (70/30)",
                    value: report.levers.routingSavingsUsd,
                  },
                  {
                    name: "Prompt caching",
                    value: report.levers.cachingSavingsUsd,
                  },
                  {
                    name: "Batch pricing",
                    value: report.levers.batchSavingsUsd,
                  },
                ].map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{item.name}</span>
                      <span className="font-medium">
                        ${Math.round(item.value).toLocaleString()}/mo
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((item.value / maxLever) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Per-line recommendations & Top 3 options */}
          <div className="space-y-4">
            {report.lines.map((line) => (
              <div
                key={line.lineId}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{line.label}</h3>
                  <span className="text-sm font-semibold text-emerald-600">
                    Save ${Math.round(line.totalSavingsUsd).toLocaleString()}/mo
                  </span>
                </div>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {line.currentModelName} ($
                  {Math.round(line.currentMonthlyCostUsd).toLocaleString()}/mo) →{" "}
                  {line.recommendedModelName} ($
                  {Math.round(line.optimisedMonthlyCostUsd).toLocaleString()}/mo)
                </p>
                <p className="mt-2 text-sm">{line.reason}</p>
                {line.routingAssumption && (
                  <p className="mt-1 text-xs text-zinc-500">
                    {line.routingAssumption}
                  </p>
                )}

                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Top 3 model options
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {line.topOptions.map((opt) => (
                      <div
                        key={opt.modelId}
                        className="rounded-lg border border-zinc-200 p-3 text-xs dark:border-zinc-800"
                      >
                        <p className="font-semibold">{opt.modelName}</p>
                        <p className="text-zinc-500">
                          {opt.providerName} · {opt.tier} · $
                          {Math.round(opt.monthlyListCostUsd).toLocaleString()}/mo
                        </p>
                        <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                          {opt.tradeOff}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Lead Capture (only after results) */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold">
              {report.tierBucket === "low_savings"
                ? "Get notified when model prices drop for your stack"
                : "Save & share your report"}
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              We&apos;ll email you a private copy and create a shareable public
              link (your email and company name are never shown publicly).
            </p>

            <form onSubmit={handleSaveLead} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lead-email" className="block text-xs font-medium">
                  Work email (required)
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label htmlFor="lead-company" className="block text-xs font-medium">
                  Company (optional)
                </label>
                <input
                  id="lead-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label htmlFor="lead-role" className="block text-xs font-medium">
                  Role (optional)
                </label>
                <input
                  id="lead-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. CTO, Staff Engineer"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label htmlFor="lead-spend" className="block text-xs font-medium">
                  Monthly LLM spend band (optional)
                </label>
                <select
                  id="lead-spend"
                  value={spendBand}
                  onChange={(e) => setSpendBand(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="">Select band</option>
                  <option value="<$500">&lt; $500 / mo</option>
                  <option value="$500-$2k">$500 – $2k / mo</option>
                  <option value="$2k-$10k">$2k – $10k / mo</option>
                  <option value="$10k+">$10k+ / mo</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs sm:col-span-2">
                <input
                  type="checkbox"
                  checked={
                    report.tierBucket === "low_savings" ? true : priceDropAlerts
                  }
                  onChange={(e) => setPriceDropAlerts(e.target.checked)}
                />
                Notify me when providers drop prices for my stack
              </label>

              {leadError && (
                <p role="alert" className="text-xs text-red-600 sm:col-span-2">
                  {leadError}
                </p>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={leadSubmitting}
                  className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  {leadSubmitting ? "Saving report..." : "Email & generate share link"}
                </button>
              </div>
            </form>

            {shareUrl && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/50">
                <p className="font-medium text-emerald-900 dark:text-emerald-200">
                  Report saved! Shareable public URL:
                </p>
                <a
                  href={shareUrl}
                  className="mt-1 block break-all font-mono text-xs text-emerald-700 underline dark:text-emerald-300"
                >
                  {shareUrl}
                </a>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
