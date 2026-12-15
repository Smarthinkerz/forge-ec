import { pageMetadata } from "@/lib/i18n/meta";
import { cookies } from "next/headers";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PerformanceChart } from "@/components/dashboard/PerformanceChart";
import { getDashboard } from "@/lib/dashboard/source";
import { formatMoney, formatCompact, pct } from "@/lib/utils/format";
import { t, codeLabel, isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";
import { TrendingUp, DollarSign, ShoppingCart, Target, Leaf } from "lucide-react";
import { sustainabilityScore } from "@/lib/sustainability";
import { revenueSpendSummary } from "@/lib/charts/summary";

export const generateMetadata = () => pageMetadata("nav.dashboard");

function Kpi({ icon: Icon, label, value, delta, vsPrev }: { icon: React.ElementType; label: string; value: string; delta: number | null; vsPrev: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-dim">{label}</span>
        <Icon className="h-4 w-4 text-dim" />
      </div>
      <div className="text-2xl font-semibold tnum">{value}</div>
      {delta !== null && (
        <div className={`mt-1 text-xs ${delta >= 0 ? "text-pos" : "text-neg"}`}>{pct(delta)} {vsPrev}</div>
      )}
    </Card>
  );
}

export default async function DashboardPage() {
  const jar = await cookies();
  const lc = jar.get("locale")?.value;
  const locale: Locale = isLocale(lc) ? lc : DEFAULT_LOCALE;

  const source = await getDashboard();
  // A database error for a real org: show an error, never sample numbers.
  if (source.failed) {
    return (
      <div className="space-y-6 animate-fade-up">
        <h1 className="text-2xl font-semibold tracking-tight">{t(locale, "dash.title")}</h1>
        <Card className="p-5"><p role="alert" className="text-sm text-neg">{t(locale, "dash.loadFailed")}</p></Card>
      </div>
    );
  }
  const { series, totals, deltas, campaigns, impressions, mainChannel } = source.data;
  const vsPrev = t(locale, "dash.vsPrev");
  const sus = sustainabilityScore({ channel: mainChannel, impressions, conversions: totals.conversions });

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          {t(locale, "dash.title")}
          {!source.isReal && <Badge tone="draft">{t(locale, "dash.sampleData")}</Badge>}
        </h1>
        <p className="text-dim text-sm mt-1">{t(locale, source.isReal ? "dash.subtitle" : "dash.subtitleSample")}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={TrendingUp} label={t(locale, "kpi.roas")} value={`${totals.roas}x`} delta={deltas.roas} vsPrev={vsPrev} />
        <Kpi icon={DollarSign} label={t(locale, "kpi.spend")} value={formatMoney(totals.spend)} delta={deltas.spend} vsPrev={vsPrev} />
        <Kpi icon={Target} label={t(locale, "kpi.revenue")} value={formatMoney(totals.revenue)} delta={deltas.revenue} vsPrev={vsPrev} />
        <Kpi icon={ShoppingCart} label={t(locale, "kpi.conversions")} value={formatCompact(totals.conversions)} delta={deltas.conversions} vsPrev={vsPrev} />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-medium">{t(locale, "dash.chartTitle")}</h2>
          <div className="flex items-center gap-4 text-xs text-dim">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-forge" /> {t(locale, "metric.revenue")}</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cyan" /> {t(locale, "metric.spend")}</span>
          </div>
        </div>
        <PerformanceChart
          data={series}
          summary={revenueSpendSummary(series, (k) => t(locale, k))}
          labels={{ revenue: t(locale, "metric.revenue"), spend: t(locale, "metric.spend") }}
        />
      </Card>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="font-medium flex items-center gap-2"><Leaf className="h-4 w-4 text-pos" /> {t(locale, "dash.sustainability")}</h2>
            <p className="text-dim text-sm mt-1">{t(locale, "dash.sustainabilityDesc")}</p>
          </div>
          {impressions > 0 && (
            <div className="sm:text-end">
              <div className="tnum text-2xl font-semibold">{sus.rating}</div>
              <div className="text-xs text-dim"><bdi>{sus.gPerConversion}</bdi> {t(locale, "dash.perConversion")}</div>
            </div>
          )}
        </div>
        {impressions > 0
          ? <p className="text-xs text-forge mt-3">{t(locale, `sus.tip.${sus.tips[0]}`)}</p>
          : <p className="text-xs text-dim mt-3">{t(locale, "dash.sustainabilityNoData")}</p>}
      </Card>

      <Card className="p-5">
        <h2 className="font-medium mb-4">{t(locale, "dash.topCampaigns")}</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t(locale, "dash.topCampaigns")}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-dim text-start whitespace-nowrap border-b border-line">
                <th className="font-medium py-2 pe-4 text-start">{t(locale, "dash.campaign")}</th>
                <th className="font-medium py-2 pe-4 text-start">{t(locale, "dash.channel")}</th>
                <th className="font-medium py-2 pe-4 text-start">{t(locale, "dash.status")}</th>
                <th className="font-medium py-2 ps-4 text-end">{t(locale, "metric.spend")}</th>
                <th className="font-medium py-2 ps-4 text-end">{t(locale, "metric.revenue")}</th>
                <th className="font-medium py-2 ps-4 text-end">{t(locale, "metric.roas")}</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 && (
                <tr><td colSpan={6} className="py-3 text-dim">{t(locale, "dash.noCampaigns")}</td></tr>
              )}
              {campaigns.map((c) => (
                <tr key={c.name} className="border-b border-line/60 last:border-0">
                  <td className="py-3 pe-4"><bdi>{c.name}</bdi></td>
                  <td className="py-3 pe-4 capitalize text-dim whitespace-nowrap">{codeLabel((k) => t(locale, k), "channel", c.channel)}</td>
                  <td className="py-3"><Badge tone={c.status}>{t(locale, `status.${c.status}`)}</Badge></td>
                  <td className="py-3 ps-4 text-end tnum">{formatMoney(c.spend)}</td>
                  <td className="py-3 ps-4 text-end tnum">{formatMoney(c.revenue)}</td>
                  <td className={`py-3 ps-4 text-end tnum font-medium ${c.roas >= 4 ? "text-pos" : c.roas >= 3 ? "text-ink" : "text-neg"}`}>{c.roas}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
