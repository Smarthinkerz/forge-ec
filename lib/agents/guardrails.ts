// Safety guardrails. Vetoes unsafe actions (cooldown) and clamps budget moves to
// configured limits. Returns the (possibly adjusted) action or a veto reason.
import type { AgentAction, AgentNote, GuardrailConfig, CampaignSnapshot, SkipCode } from "@/lib/agents/types";

export interface GuardrailOutcome { action: AgentAction; vetoed: boolean; reason?: string; code?: SkipCode; }

export function applyGuardrails(action: AgentAction, snapshot: CampaignSnapshot, cfg: GuardrailConfig): GuardrailOutcome {
  // Cooldown: never act twice on the same campaign within the window.
  if (cfg.cooldownActedIds.includes(action.campaignId)) {
    return { action, vetoed: true, reason: "cooldown: campaign acted on recently", code: "cooldown" };
  }

  if (action.type === "scale_up" || action.type === "scale_down") {
    const from = action.fromBudget ?? snapshot.budgetDaily;
    let to = action.toBudget ?? from;
    const notes: string[] = [];
    const codes: AgentNote[] = [];
    const pct = String(Math.round(cfg.maxChangePct * 100));

    // Clamp the move to maxChangePct.
    const maxUp = Math.round(from * (1 + cfg.maxChangePct));
    const maxDown = Math.round(from * (1 - cfg.maxChangePct));
    if (to > maxUp) { to = maxUp; notes.push(`increase limited to ${pct}% max change`); codes.push({ code: "clampUp", vars: { pct } }); }
    if (to < maxDown) { to = maxDown; notes.push(`decrease limited to ${pct}% max change`); codes.push({ code: "clampDown", vars: { pct } }); }

    // The ceiling limits increases and the floor limits decreases. Applied the
    // other way round they would turn an increase into a cut on a channel above
    // the ceiling, or jump a small channel far past maxChangePct.
    const up = action.type === "scale_up";
    if (up && to > cfg.maxDailyBudget) { to = cfg.maxDailyBudget; notes.push(`capped at max daily ${cfg.maxDailyBudget}`); codes.push({ code: "capMax", vars: { amount: String(cfg.maxDailyBudget) } }); }
    if (!up && to < cfg.minDailyBudget) { to = cfg.minDailyBudget; notes.push(`floored at min daily ${cfg.minDailyBudget}`); codes.push({ code: "floorMin", vars: { amount: String(cfg.minDailyBudget) } }); }

    // Nothing left to do, or the limit sits on the wrong side of today's budget.
    if (up ? to <= from : to >= from) return { action, vetoed: true, reason: "no change left after guardrail limits", code: "noop" };
    return { action: { ...action, toBudget: to, notes: [...(action.notes ?? []), ...notes], noteCodes: [...(action.noteCodes ?? []), ...codes] }, vetoed: false };
  }

  return { action, vetoed: false };
}
