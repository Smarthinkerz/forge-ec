// Automatic insight reports. Heuristic detectors over per-channel current vs.
// previous-period metrics, each with explainable reasoning + a recommended
// action. (An AI narrative can wrap these via the AI layer; detection stays
// deterministic so reports are reproducible.)

export interface ChannelPeriod {
  channel: string;
  spend: number; revenue: number; conversions: number; clicks: number;
  prevRevenue: number; prevSpend: number;
  /** Calendar days the current period covers, so spend can be read per day. */
  days: number;
}
export type InsightKind = "roasUp" | "roasDown" | "lowCvr" | "scale";
/**
 * title, detail, reasoning and action are English. The screen translates
 * from kind (i18n keys insight.<kind>.<field>) and fills in vars.
 */
export interface Insight {
  kind: InsightKind; channel: string; vars: Record<string, string>;
  title: string; detail: string; direction: "up" | "down" | "neutral";
  severity: "high" | "medium" | "low"; reasoning: string; action: string;
}

const CVR_BENCHMARK = 0.02; // 2% conversion-from-click benchmark

export function generateInsights(channels: ChannelPeriod[]): Insight[] {
  const out: Insight[] = [];
  for (const c of channels) {
    const roas = c.spend > 0 ? c.revenue / c.spend : 0;
    const prevRoas = c.prevSpend > 0 ? c.prevRevenue / c.prevSpend : 0;
    const roasDelta = prevRoas > 0 ? (roas - prevRoas) / prevRoas : 0;
    const cvr = c.clicks > 0 ? c.conversions / c.clicks : 0;

    const roasX = roas.toFixed(1), prevX = prevRoas.toFixed(1);
    const pct = String(Math.round(Math.abs(roasDelta) * 100));
    if (roasDelta >= 0.1) out.push({
      kind: "roasUp", channel: c.channel, vars: { pct, roas: roasX, prev: prevX },
      title: `${c.channel}: ROAS up ${pct}%`, direction: "up", severity: "medium",
      detail: `ROAS rose to ${roasX}x from ${prevX}x compared with the previous period.`,
      reasoning: "Revenue grew faster than spend versus the previous period.",
      action: "Increase budget gradually while ROAS holds.",
    });
    if (roasDelta <= -0.1) out.push({
      kind: "roasDown", channel: c.channel, vars: { pct, roas: roasX, prev: prevX },
      title: `${c.channel}: ROAS down ${pct}%`, direction: "down", severity: "high",
      detail: `ROAS fell to ${roasX}x from ${prevX}x.`,
      reasoning: "Spend efficiency declined versus the previous period.",
      action: "Refresh creative and review targeting before it compounds.",
    });
    if (cvr > 0 && cvr < CVR_BENCHMARK) {
      const vars = { cvr: (cvr * 100).toFixed(1), bench: (CVR_BENCHMARK * 100).toFixed(0) };
      out.push({
        kind: "lowCvr", channel: c.channel, vars,
        title: `${c.channel}: conversion rate below benchmark`, direction: "down", severity: "medium",
        detail: `CVR is ${vars.cvr}% vs a ${vars.bench}% benchmark.`,
        reasoning: "Clicks are arriving but not converting. Likely a landing page or offer issue.",
        action: "Run a landing page audit and test the offer and price.",
      });
    }
    if (roas >= 4 && roasDelta >= 0) out.push({
      kind: "scale", channel: c.channel, vars: { roas: roasX },
      title: `${c.channel}: scaling opportunity`, direction: "up", severity: "low",
      detail: `Sustained ${roasX}x ROAS with stable or rising efficiency.`,
      reasoning: "High, stable ROAS indicates room to deploy more budget profitably.",
      action: "Allocate additional budget via the smart allocator.",
    });
  }
  // Highest severity first.
  const rank = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export type InsightField = "title" | "detail" | "reasoning" | "action";
/**
 * Insight text in the viewer's language: insight.<kind>.<field> with
 * {channel} (translated channel name) and the insight's vars filled in.
 * Falls back to the English field when the key is missing.
 */
export function insightText(translate: (key: string) => string, ins: Insight, field: InsightField): string {
  const key = `insight.${ins.kind}.${field}`;
  const tpl = ins.kind ? translate(key) : key;
  if (tpl === key) return ins[field];
  const chKey = `channel.${ins.channel}`;
  const ch = translate(chKey);
  const vars: Record<string, string> = { ...ins.vars, channel: ch === chKey ? ins.channel : ch };
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}
