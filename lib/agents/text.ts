// Translated text for agent actions. The engine keeps English fields for the
// audit log and API; the screen renders these templates in the viewer's
// language, filled with the values the rule or guardrail recorded.
import type { AgentAction, AgentNote, AgentRun, AgentShift, DecidedAction } from "@/lib/agents/types";
import { formatMoney } from "@/lib/utils/format";

type Translate = (key: string) => string;

function fill(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

// Recorded vars that hold an amount of money; shown in the app currency.
const MONEY_VARS = new Set(["spend", "amount"]);

export function money(n: number): string {
  return formatMoney(n);
}

function withMoney(vars: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) {
    const n = Number(v);
    out[k] = MONEY_VARS.has(k) && v !== "" && Number.isFinite(n) ? money(n) : v;
  }
  return out;
}

function template(translate: Translate, key: string, vars: Record<string, string> | undefined, fallback: string): string {
  const tpl = translate(key);
  return tpl === key || !vars ? fallback : fill(tpl, withMoney(vars));
}

/** Campaign label: per channel campaigns get the translated channel name. */
export function campaignLabel(translate: Translate, a: { campaignId: string; campaignName: string; channel?: string }): string {
  if (a.campaignId === "portfolio") return translate("agents.portfolio");
  if (a.channel && a.campaignId === a.channel) return channelCampaigns(translate, a.channel, a.campaignName);
  return a.campaignName;
}

function channelCampaigns(translate: Translate, channel: string, fallback: string): string {
  const nameKey = `channel.${channel}`;
  const name = translate(nameKey);
  const tpl = translate("agents.channelCampaigns");
  if (name === nameKey || tpl === "agents.channelCampaigns") return fallback;
  return fill(tpl, { channel: name });
}

function shiftText(translate: Translate, s: AgentShift): string {
  const name = s.channel && s.campaignId === s.channel ? channelCampaigns(translate, s.channel, s.name) : s.name;
  return fill(translate(s.delta > 0 ? "agents.shiftMore" : "agents.shiftLess"), { name, amount: money(Math.abs(s.delta)) });
}

export function rationaleText(translate: Translate, a: AgentAction): string {
  if (a.shifts && a.shifts.length && a.vars) {
    const shifts = a.shifts.map((s) => shiftText(translate, s)).join(translate("agents.listSep"));
    return template(translate, `agents.r.${a.rule}`, { ...a.vars, shifts }, a.rationale);
  }
  return template(translate, `agents.r.${a.rule}`, a.vars, a.rationale);
}

export function ruleName(translate: Translate, rule: string): string {
  const key = `agents.ruleName.${rule}`;
  const v = translate(key);
  return v === key ? rule : v;
}

export function notesText(translate: Translate, a: AgentAction): string[] {
  if (a.noteCodes && a.noteCodes.length) {
    return a.noteCodes.map((n: AgentNote) => template(translate, `agents.note.${n.code}`, n.vars, n.code));
  }
  return a.notes ?? [];
}

export function skipText(translate: Translate, a: DecidedAction): string | undefined {
  if (a.skipCode) return translate(`agents.skip.${a.skipCode}`);
  return a.skipReason;
}

export function summaryText(translate: Translate, run: AgentRun): string {
  return fill(translate("agents.summary"), {
    applied: String(run.applied.length),
    proposed: String(run.proposed.length),
    skipped: String(run.skipped.length),
    level: translate(`agents.levelName.${run.level}`),
  });
}

export const AGENT_RULES = [
  "zero-conversion-anomaly",
  "roas-below-pause-threshold",
  "roas-above-scale-threshold",
  "declining-mid-performer",
  "roas-weighted-reallocation",
] as const;
