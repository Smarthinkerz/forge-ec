// lib/charts/summary.ts
// Text alternatives for charts. Recharts draws SVG only, so screen reader users
// got no information from the dashboard and forecast charts.
import { formatMoney } from "@/lib/utils/format";

type Tr = (key: string) => string;

export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

export function revenueSpendSummary(series: { date: string; spend: number; revenue: number }[], tr: Tr): string {
  if (series.length === 0) return tr("chart.noData");
  const revenue = series.reduce((s, d) => s + d.revenue, 0);
  const spend = series.reduce((s, d) => s + d.spend, 0);
  const peak = series.reduce((best, d) => (d.revenue > best.revenue ? d : best), series[0]);
  return fill(tr("chart.revSpendSummary"), {
    from: series[0].date,
    to: series[series.length - 1].date,
    revenue: formatMoney(revenue),
    spend: formatMoney(spend),
    peakDate: peak.date,
    peakRevenue: formatMoney(peak.revenue),
  });
}

export function forecastSummary(points: { date: string; roas: number; projected: boolean }[], tr: Tr): string {
  if (points.length === 0) return tr("chart.noData");
  const actual = points.filter((p) => !p.projected);
  const projected = points.filter((p) => p.projected);
  const lastActual = actual[actual.length - 1];
  const lastProjected = projected[projected.length - 1];
  const vars: Record<string, string> = { from: points[0].date, to: points[points.length - 1].date };
  if (lastActual) Object.assign(vars, { actual: String(lastActual.roas), actualDate: lastActual.date });
  if (lastProjected) Object.assign(vars, { projected: String(lastProjected.roas), projectedDate: lastProjected.date });
  if (lastActual && lastProjected) return fill(tr("chart.forecastSummary"), vars);
  if (lastActual) return fill(tr("chart.forecastSummaryActual"), vars);
  return fill(tr("chart.forecastSummaryProjected"), vars);
}
