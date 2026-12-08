// Translated text for agent actions. The engine keeps English fields for the
// audit log and API; the screen renders these templates in the viewer's
// language, filled with the values the rule or guardrail recorded.
import type { AgentAction, AgentNote, AgentRun, DecidedAction } from "@/lib/agents/types";

type Translate = (key: string) => string;

function fill(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

function template(translate: Translate, key: string, vars: Record<string, string> | undefined, fallback: string): string {
  const tpl = translate(key);
  return tpl === key || !vars ? fallback : fill(tpl, vars);
}

export function rationaleText(translate: Translate, a: AgentAction): string {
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
