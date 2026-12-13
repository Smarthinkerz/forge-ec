// Predictive analytics: ROAS forecast (least-squares trend), LTV, CAC. Pure.

export interface DayPoint { date: string; spend: number; revenue: number; }
export interface ForecastPoint { date: string; roas: number; projected: boolean; }

/** Project daily ROAS `horizon` days forward using a linear trend on history. */
export function forecastROAS(series: DayPoint[], horizon = 14): ForecastPoint[] {
  const hist = series.map((d) => ({ date: d.date, roas: d.spend > 0 ? d.revenue / d.spend : 0 }));
  const n = hist.length;
  if (n === 0) return [];
  // Least-squares slope/intercept over index.
  const xs = hist.map((_, i) => i);
  const ys = hist.map((h) => h.roas);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den ? num / den : 0;
  const intercept = my - slope * mx;

  const out: ForecastPoint[] = hist.map((h) => ({ date: h.date, roas: Math.round(h.roas * 100) / 100, projected: false }));
  const last = new Date(series[n - 1].date);
  for (let k = 1; k <= horizon; k++) {
    const d = new Date(last); d.setDate(last.getDate() + k);
    const val = Math.max(0, intercept + slope * (n - 1 + k));
    out.push({ date: d.toISOString().slice(0, 10), roas: Math.round(val * 100) / 100, projected: true });
  }
  return out;
}

export interface LTVInput { aov: number; purchasesPerYear: number; grossMarginPct: number; retentionRate: number; }
/** Customer LTV via geometric expected lifetime (retention < 1). */
export function predictLTV(i: LTVInput): number {
  const retention = Math.min(0.99, Math.max(0, i.retentionRate));
  const expectedYears = 1 / (1 - retention);
  const ltv = i.aov * i.purchasesPerYear * (i.grossMarginPct / 100) * expectedYears;
  return Math.round(ltv);
}

/** Example inputs used when the org has no order data of its own. */
export const EXAMPLE_LTV_INPUT: LTVInput = { aov: 82, purchasesPerYear: 2.4, grossMarginPct: 45, retentionRate: 0.55 };

/**
 * LTV inputs for the analytics page. When the channel totals are the org's own
 * data with orders and revenue, the average order value comes from them;
 * purchase frequency, margin and retention stay example assumptions (and the
 * card says so). Sample data always uses the example inputs.
 */
export function ltvInputs(periods: { revenue: number; conversions: number }[], isReal: boolean): { input: LTVInput; aovFromData: boolean } {
  const revenue = periods.reduce((s, p) => s + (Number.isFinite(p.revenue) ? p.revenue : 0), 0);
  const orders = periods.reduce((s, p) => s + (Number.isFinite(p.conversions) ? p.conversions : 0), 0);
  if (!isReal || orders <= 0 || revenue <= 0) return { input: EXAMPLE_LTV_INPUT, aovFromData: false };
  return { input: { ...EXAMPLE_LTV_INPUT, aov: Math.round((revenue / orders) * 100) / 100 }, aovFromData: true };
}

export function cac(spend: number, newCustomers: number): number {
  return Math.round((spend / Math.max(1, newCustomers)) * 100) / 100;
}
export function ltvCacRatio(ltv: number, c: number): number {
  return c > 0 ? Math.round((ltv / c) * 100) / 100 : 0;
}

export interface ForecastChartPoint { date: string; actual: number | null; projected: number | null; }

/**
 * Split a forecast into an actual series (solid line) and a projected series
 * (dashed line). The last actual point is repeated in the projected series so
 * the dashed line starts where the solid one ends.
 */
export function splitForecast(points: ForecastPoint[]): ForecastChartPoint[] {
  const lastActual = points.reduce((idx, p, i) => (p.projected ? idx : i), -1);
  const hasProjection = points.some((p) => p.projected);
  return points.map((p, i) => ({
    date: p.date,
    actual: p.projected ? null : p.roas,
    projected: p.projected || (hasProjection && i === lastActual) ? p.roas : null,
  }));
}
