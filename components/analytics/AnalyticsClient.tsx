"use client";

import { useState, useMemo, type ReactNode } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useT } from "@/lib/i18n/client";
import { codeLabel } from "@/lib/i18n";
import { attribute, type Journey, type AttributionModel } from "@/lib/analytics-engine/attribution";
import { splitForecast, type ForecastPoint } from "@/lib/analytics-engine/forecast";
import { forecastSummary } from "@/lib/charts/summary";
import { chartAxisTick, chartColors, chartTooltip } from "@/lib/charts/theme";
import { insightText, type Insight } from "@/lib/analytics-engine/insights";
import { formatCount, formatMoney } from "@/lib/utils/format";
import { ArrowUpRight, ArrowDownRight, ArrowRight, Minus } from "lucide-react";

export type PanelSources = { forecast: boolean; attribution: boolean; insights: boolean };

/** live: every panel is the org's data; sample: none is; mixed: some are. */
export function dataState(real: PanelSources): "live" | "sample" | "mixed" {
  const v = [real.forecast, real.attribution, real.insights];
  return v.every(Boolean) ? "live" : v.some(Boolean) ? "mixed" : "sample";
}

/** Shown instead of the dashboard when the org's data could not be read. */
export function AnalyticsLoadError() {
  const t = useT();
  return (
    <div className="space-y-6 animate-fade-up">
      <h1 className="text-2xl font-semibold tracking-tight">{t("analytics.title")}</h1>
      <Card className="p-5"><p role="alert" className="text-sm text-neg">{t("analytics.loadFailed")}</p></Card>
    </div>
  );
}

const MODEL_IDS: AttributionModel[] = ["last", "first", "linear", "position", "time_decay"];

export function AnalyticsClient({
  journeys, forecast, ltv, ltvAovReal = false, cac, ltvCac, ga4, insights, real,
}: {
  journeys: Journey[]; forecast: ForecastPoint[]; ltv: number; ltvAovReal?: boolean; cac: number; ltvCac: number;
  ga4: { sessions: number; engagementRate: number; source: string }; insights: Insight[];
  real: PanelSources;
}) {
  const t = useT();
  const [model, setModel] = useState<AttributionModel>("position");
  const attribution = useMemo(() => attribute(journeys, model), [journeys, model]);
  const maxCredit = Math.max(...attribution.channels.map((c) => c.creditedRevenue), 1);
  const firstProjected = forecast.find((f) => f.projected)?.date;
  const forecastChart = useMemo(() => splitForecast(forecast), [forecast]);
  const state = dataState(real);
  // Per panel sample badge, only needed when the header does not already say
  // that everything is sample data.
  const sampleTag = (isReal: boolean) =>
    state !== "sample" && !isReal ? <Badge tone="default">{t("agents.sampleData")}</Badge> : null;

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t("analytics.title")}</h1>
          <Badge tone={state === "live" ? "active" : "default"}>
            {state === "live" ? t("agents.liveData") : state === "mixed" ? t("analytics.partlySample") : t("agents.sampleData")}
          </Badge>
        </div>
        <p className="text-dim text-sm mt-1">
          {state === "live" ? t("analytics.subtitleReal") : state === "mixed" ? t("analytics.subtitleMixed") : t("analytics.subtitleSample")}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label={t("analytics.predictedLtv")} value={formatMoney(ltv)} sub={t(ltvAovReal ? "analytics.ltvAovReal" : "analytics.ltvAssumed")} />
        <Kpi label={t("analytics.cac")} value={formatMoney(cac)} tag={sampleTag(real.insights)} />
        <Kpi label={t("analytics.ltvCac")} value={`${ltvCac}x`} accent={ltvCac >= 3} sub={t(ltvAovReal ? "analytics.ltvAovReal" : "analytics.ltvAssumed")} />
        <Kpi label={t("analytics.ga4Engagement")} value={`${Math.round(ga4.engagementRate * 100)}%`} sub={`${formatCount(ga4.sessions)} ${t("analytics.sessions")} · ${ga4.source}`} />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="font-medium flex items-center gap-2">{t("analytics.forecastTitle")} {sampleTag(real.forecast)}</h2>
          <span className="text-xs text-dim">{t("analytics.forecastLegend")}</span>
        </div>
        <figure className="h-64 w-full">
          <figcaption className="sr-only">{forecastSummary(forecast, t)}</figcaption>
          <div dir="ltr" className="h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecastChart} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
              <XAxis dataKey="date" tick={chartAxisTick} tickFormatter={(d) => String(d).slice(5)} minTickGap={28} />
              <YAxis tick={chartAxisTick} tickFormatter={(v) => `${v}x`} />
              <Tooltip {...chartTooltip} />
              {firstProjected && <ReferenceLine x={firstProjected} stroke={chartColors.marker} strokeDasharray="4 4" />}
              <Line type="monotone" dataKey="actual" name={t("analytics.actual")} stroke={chartColors.roas} strokeWidth={2} dot={false} connectNulls={false} />
              <Line type="monotone" dataKey="projected" name={t("analytics.projected")} stroke={chartColors.roas} strokeWidth={2} strokeDasharray="6 4" dot={false} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
          </div>
        </figure>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="font-medium flex items-center gap-2">{t("analytics.attribution")} {sampleTag(real.attribution)}</h2>
            <select value={model} onChange={(e) => setModel(e.target.value as AttributionModel)} aria-label={t("analytics.attribution")}
              className="max-w-full rounded-lg bg-surface-2 border border-line text-sm px-3 py-1.5 outline-none">
              {MODEL_IDS.map((m) => <option key={m} value={m}>{t(`analytics.model.${m}`)}</option>)}
            </select>
          </div>
          <div className="space-y-3">
            {attribution.channels.map((c) => (
              <div key={c.channel}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="capitalize">{codeLabel(t, "channel", c.channel)}</span>
                  <span className="tnum text-dim">{formatMoney(c.creditedRevenue)} · {c.creditedConversions} {t("analytics.conv")}</span>
                </div>
                <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                  <div className="h-full bg-forge" style={{ width: `${(c.creditedRevenue / maxCredit) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-dim mt-4">{t("analytics.totalAttributedPrefix")} {formatMoney(attribution.totalRevenue)} · {journeys.filter((j) => j.converted).length} {t("analytics.conversions")}</p>
        </Card>

        <Card className="p-5">
          <h2 className="font-medium mb-4 flex items-center gap-2">{t("analytics.insightsTitle")} {sampleTag(real.insights)}</h2>
          <div className="space-y-3">
            {insights.map((ins, i) => (
              <div key={i} className="border-t border-line pt-3 first:border-0 first:pt-0">
                <div className="flex items-center gap-2">
                  {ins.direction === "up" ? <ArrowUpRight className="h-4 w-4 text-pos" /> : ins.direction === "down" ? <ArrowDownRight className="h-4 w-4 text-neg" /> : <Minus className="h-4 w-4 text-dim" />}
                  <span className="text-sm font-medium">{insightText(t, ins, "title")}</span>
                  <Badge tone={ins.severity === "high" ? "error" : ins.severity === "medium" ? "draft" : "default"}>{t(`sev.${ins.severity}`)}</Badge>
                </div>
                <p className="text-xs text-dim mt-1">{insightText(t, ins, "detail")}</p>
                <p className="text-xs text-dim mt-1"><span className="font-medium">{t("analytics.why")}</span> {insightText(t, ins, "reasoning")}</p>
                <p className="text-xs text-forge mt-1 flex items-start gap-1"><ArrowRight aria-hidden="true" className="h-3.5 w-3.5 mt-px shrink-0 rtl:-scale-x-100" /><span>{insightText(t, ins, "action")}</span></p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, accent, tag }: { label: string; value: string; sub?: string; accent?: boolean; tag?: ReactNode }) {
  return (
    <Card className="p-5">
      <div className="text-sm text-dim mb-2 flex items-center gap-2">{label} {tag}</div>
      <div className={`text-2xl font-semibold tnum ${accent ? "text-pos" : ""}`}>{value}</div>
      {sub && <div className="text-xs text-dim mt-1">{sub}</div>}
    </Card>
  );
}
