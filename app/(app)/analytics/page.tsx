import { pageMetadata } from "@/lib/i18n/meta";
import { AnalyticsClient, AnalyticsLoadError } from "@/components/analytics/AnalyticsClient";
import { getForecastSeries, getChannelPeriods, getJourneys } from "@/lib/analytics-engine/source";
import { forecastROAS, predictLTV, ltvInputs, cac, ltvCacRatio } from "@/lib/analytics-engine/forecast";
import { generateInsights } from "@/lib/analytics-engine/insights";
import { getGA4Summary } from "@/lib/analytics-engine/ga4";

export const generateMetadata = () => pageMetadata("nav.analytics");

export default async function AnalyticsPage() {
  const [seriesS, periodsS, journeysS, ga4] = await Promise.all([
    getForecastSeries(), getChannelPeriods(), getJourneys(), getGA4Summary(),
  ]);

  // A database error for a real org: show an error, never sample numbers.
  if (seriesS.failed || periodsS.failed || journeysS.failed) return <AnalyticsLoadError />;

  const forecast = forecastROAS(seriesS.data, 14);
  // Average order value comes from the org's own orders when it has them.
  const { input: ltvInput, aovFromData } = ltvInputs(periodsS.data, periodsS.isReal);
  const ltv = predictLTV(ltvInput);
  const totalSpend = periodsS.data.reduce((s, c) => s + c.spend, 0);
  const totalConversions = periodsS.data.reduce((s, c) => s + c.conversions, 0);
  const customerAcq = cac(totalSpend, totalConversions);
  const ratio = ltvCacRatio(ltv, customerAcq);
  const insights = generateInsights(periodsS.data);
  // Each panel says whether it shows the org's data or the labeled sample.
  const real = { forecast: seriesS.isReal, attribution: journeysS.isReal, insights: periodsS.isReal };

  return (
    <AnalyticsClient
      journeys={journeysS.data} forecast={forecast} ltv={ltv} ltvAovReal={aovFromData} cac={customerAcq} ltvCac={ratio}
      ga4={{ sessions: ga4.sessions, engagementRate: ga4.engagementRate, source: ga4.source }}
      insights={insights} real={real}
    />
  );
}
