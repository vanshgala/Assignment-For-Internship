import { ImageResponse } from "next/og";
import { getPublicReportBySlug } from "@/lib/reports/store";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pub = await getPublicReportBySlug(slug);

  const monthly = pub
    ? `$${Math.round(pub.report.totalMonthlySavingsUsd).toLocaleString()}/mo`
    : "LLM Cost Audit";
  const annual = pub
    ? `$${Math.round(pub.report.totalAnnualSavingsUsd).toLocaleString()}/yr`
    : "Check your own stack";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#09090b",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, color: "#34d399", fontWeight: 600 }}>
          TokenTrim by Meterline · LLM Cost Report
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 32, color: "#a1a1aa" }}>
            Estimated Savings
          </div>
          <div style={{ fontSize: 88, fontWeight: 800, color: "#34d399" }}>
            {monthly}
          </div>
          <div style={{ fontSize: 36, color: "#e4e4e7" }}>{annual}</div>
        </div>
        <div style={{ fontSize: 24, color: "#a1a1aa" }}>
          Model right-sizing · Prompt caching · Batch pricing · Routing
        </div>
      </div>
    ),
    size
  );
}
