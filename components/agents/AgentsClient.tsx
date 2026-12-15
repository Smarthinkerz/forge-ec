"use client";

import { useRef, useState, useTransition } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { useT } from "@/lib/i18n/client";
import { runAgentAction } from "@/app/(app)/agents/actions";
import type { AutonomyLevel, AgentRun, DecidedAction, Risk } from "@/lib/agents/types";
import { rationaleText, ruleName, notesText, skipText, summaryText, campaignLabel, money } from "@/lib/agents/text";
import { Bot, Loader2, Pause, TrendingUp, TrendingDown, Shuffle, AlertTriangle, Check, X, ShieldCheck } from "lucide-react";

const LEVELS: { id: AutonomyLevel; labelKey: string; descKey: string }[] = [
  { id: "suggest", labelKey: "agents.levelSuggest", descKey: "agents.levelSuggestDesc" },
  { id: "supervised", labelKey: "agents.levelSupervised", descKey: "agents.levelSupervisedDesc" },
  { id: "autonomous", labelKey: "agents.levelAutonomous", descKey: "agents.levelAutonomousDesc" },
];
const riskTone: Record<Risk, string> = { none: "default", low: "active", medium: "draft", high: "error" };
const icons = { pause: Pause, scale_up: TrendingUp, scale_down: TrendingDown, reallocate: Shuffle, alert: AlertTriangle };

export function AgentsClient() {
  const t = useT();
  const [level, setLevel] = useState<AutonomyLevel>("supervised");
  const [pending, start] = useTransition();
  const [run, setRun] = useState<AgentRun | null>(null);
  const [isReal, setIsReal] = useState(false);
  const [approved, setApproved] = useState<DecidedAction[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState("");

  function go() {
    setApproved([]); setDismissed(new Set()); setFailed(false); setAnnounce("");
    start(async () => {
      try {
        const r = await runAgentAction(level);
        setRun(r.run); setIsReal(r.isReal);
        setAnnounce(t("a11y.agentReady"));
      } catch {
        setFailed(true);
      }
    });
  }
  const key = (a: DecidedAction) => `${a.type}:${a.campaignId}`;
  const resultsRef = useRef<HTMLDivElement>(null);
  // The decided row disappears, so keyboard focus would fall back to the page
  // start. Move it to the next row waiting for a decision, or to the applied
  // list heading when none is left, and say what happened.
  function decide(a: DecidedAction, decision: "approved" | "dismissed") {
    if (decision === "approved") setApproved((p) => [...p, { ...a, decision: "applied" }]);
    else setDismissed((p) => new Set(p).add(key(a)));
    setAnnounce(t(decision === "approved" ? "a11y.approved" : "a11y.dismissed").replace("{name}", `${t(`action.${a.type}`)}, ${campaignLabel(t, a)}`));
    requestAnimationFrame(() => {
      const root = resultsRef.current;
      const next = root?.querySelector<HTMLElement>("[data-decide]") 
        ?? root?.querySelector<HTMLElement>("[data-results-heading]")
        ?? root?.querySelector<HTMLElement>("[data-results-summary]");
      next?.focus();
    });
  }
  const pendingProposed = run?.proposed.filter((a) => !dismissed.has(key(a)) && !approved.some((x) => key(x) === key(a))) ?? [];

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t("agents.title")}</h1>
          {run && <Badge tone={isReal ? "active" : "default"}>{isReal ? t("agents.liveData") : t("agents.sampleData")}</Badge>}
        </div>
        <p className="text-dim text-sm mt-1">{t("agents.subtitle")}</p>
        <p className="text-dim text-xs mt-1">{t("agents.notExecuted")}</p>
      </div>

      <Card className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          {LEVELS.map((l) => (
            <button key={l.id} onClick={() => setLevel(l.id)} aria-pressed={level === l.id}
              className={`text-start rounded-xl border p-3 transition-colors ${level === l.id ? "border-forge bg-forge/5" : "border-line hover:bg-surface-2"}`}>
              <div className="text-sm font-medium flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> {t(l.labelKey)}</div>
              <div className="text-xs text-dim mt-1">{t(l.descKey)}</div>
            </button>
          ))}
        </div>
        <Button onClick={go} busy={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />} {t("agents.runAgent")}</Button>
        {failed && <p role="alert" className="mt-3 text-sm text-neg">{t("agents.runFailed")}</p>}
        <LiveStatus message={announce} />
      </Card>

      {run && (
        <div ref={resultsRef} className="space-y-6">
          <p data-results-summary tabIndex={-1} className="text-sm text-dim">{summaryText(t, run)}</p>

          {pendingProposed.length > 0 && (
            <Card className="p-5">
              <h2 className="font-medium mb-3">{t("agents.awaitingApproval")}</h2>
              <div className="space-y-2">
                {pendingProposed.map((a) => (
                  <ActionRow key={key(a)} a={a}
                    onApprove={() => decide(a, "approved")}
                    onDismiss={() => decide(a, "dismissed")} />
                ))}
              </div>
            </Card>
          )}

          {(run.applied.length > 0 || approved.length > 0) && (
            <Card className="p-5">
              <h2 data-results-heading tabIndex={-1} className="font-medium mb-3">{t("agents.applied")} {approved.length > 0 && <span className="text-dim text-sm">({run.applied.length} {t("agents.auto")} + {approved.length} {t("agents.approvedWord")})</span>}</h2>
              <div className="space-y-2">
                {[...run.applied, ...approved].map((a, i) => <ActionRow key={`${key(a)}-${i}`} a={a} applied />)}
              </div>
            </Card>
          )}

          {run.skipped.length > 0 && (
            <Card className="p-5">
              <h2 data-results-heading tabIndex={-1} className="font-medium mb-3">{t("agents.skipped")}</h2>
              <div className="space-y-2">
                {run.skipped.map((a, i) => <ActionRow key={`${key(a)}-${i}`} a={a} />)}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function ActionRow({ a, applied, onApprove, onDismiss }: { a: DecidedAction; applied?: boolean; onApprove?: () => void; onDismiss?: () => void }) {
  const t = useT();
  const Icon = icons[a.type];
  const notes = notesText(t, a);
  const skip = skipText(t, a);
  const rowName = `${t(`action.${a.type}`)}, ${campaignLabel(t, a)}`;
  return (
    <div className="rounded-xl border border-line p-3 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <Icon className="h-4 w-4 mt-0.5 text-dim shrink-0" />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">{t(`action.${a.type}`)}</span>
            <bdi className="text-xs text-dim">{campaignLabel(t, a)}</bdi>
            <Badge tone={riskTone[a.risk]}>{t(`risk.${a.risk}`)} {t("agents.riskWord")}</Badge>
            <span className="text-xs text-dim">{t("agents.conf")} {Math.round(a.confidence * 100)}%</span>
          </div>
          <p className="text-xs text-dim mt-1">{rationaleText(t, a)}</p>
          {a.fromBudget !== undefined && a.toBudget !== undefined && (
            <p className="text-xs mt-1">{t("agents.budget")} <bdi className="tnum">{money(a.fromBudget)}</bdi> {t("agents.budgetTo")} <bdi className="tnum text-forge">{money(a.toBudget)}</bdi>{t("agents.perDay")}</p>
          )}
          {notes.length > 0 && <p className="text-xs text-dim mt-1">⚠ {notes.join(" · ")}</p>}
          {skip && <p className="text-xs text-neg mt-1">{t("agents.skippedColon")} {skip}</p>}
          <p className="text-[10px] tracking-wide text-dim mt-1">{t("agents.rule")} {ruleName(t, a.rule)}</p>
        </div>
      </div>
      {onApprove ? (
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" data-decide onClick={onApprove} title={t("agents.approve")} aria-label={`${t("agents.approve")}: ${rowName}`} className="rounded-lg p-1.5 text-pos hover:bg-pos/10"><Check className="h-4 w-4" /></button>
          <button type="button" onClick={onDismiss} title={t("agents.dismiss")} aria-label={`${t("agents.dismiss")}: ${rowName}`} className="rounded-lg p-1.5 text-dim hover:bg-surface-2"><X className="h-4 w-4" /></button>
        </div>
      ) : applied ? <Check className="h-4 w-4 text-pos shrink-0" /> : null}
    </div>
  );
}
