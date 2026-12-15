"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { useT } from "@/lib/i18n/client";
import { codeLabel } from "@/lib/i18n";
import { draftCampaignAction, launchCampaignAction, setCampaignPausedAction } from "@/app/(app)/campaigns/actions";
import { allocateBudget, allocationPool, type Allocation, type AllocationPool } from "@/lib/campaigns/allocate";
import type { AdChannel } from "@/lib/channels/types";
import type { CampaignView } from "@/lib/campaigns/list";
import type { DraftResult } from "@/lib/campaigns/builder";
import { formatMoney, formatCompact } from "@/lib/utils/format";
import { Sparkles, Rocket, Loader2, Wand2, Pause, Play, TrendingUp } from "lucide-react";

// Labels come from the channel.<id> translations, the same names the draft
// line and the creative studio use in each language.
const CHANNELS: AdChannel[] = ["google", "meta", "tiktok", "pinterest", "amazon"];

type LiveCampaign = CampaignView;

export function CampaignsClient({ initial = [], loadFailed = false }: { initial?: CampaignView[]; loadFailed?: boolean }) {
  const t = useT();
  const [text, setText] = useState(t("campaigns.defaultPrompt"));
  const [channel, setChannel] = useState<AdChannel>("meta");
  const [draft, setDraft] = useState<DraftResult | null>(null);
  const [campaigns, setCampaigns] = useState<LiveCampaign[]>(initial);
  const pool = allocationPool(campaigns);
  // Sandbox ids come from the campaign name, so two unsaved launches of the
  // same draft would share one. Each unsaved launch gets its own screen key.
  const localSeq = useRef(0);
  const [pauseError, setPauseError] = useState(false);
  const [pausing, startPause] = useTransition();
  const [pausingId, setPausingId] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState(false);
  const [draftError, setDraftError] = useState(false);
  const [drafting, startDraft] = useTransition();
  const [launching, startLaunch] = useTransition();
  const [announce, setAnnounce] = useState("");
  const launchedRef = useRef<HTMLHeadingElement>(null);
  const [focusLaunched, setFocusLaunched] = useState(false);
  useEffect(() => {
    if (!focusLaunched) return;
    launchedRef.current?.focus();
    setFocusLaunched(false);
  }, [focusLaunched]);

  function doDraft() {
    setDraft(null);
    setLaunchError(false);
    setDraftError(false);
    setAnnounce("");
    startDraft(async () => {
      try { setDraft(await draftCampaignAction(text, channel)); setAnnounce(t("a11y.draftReady")); } catch { setDraftError(true); }
    });
  }
  function doLaunch() {
    if (!draft) return;
    setLaunchError(false);
    setAnnounce("");
    startLaunch(async () => {
      try {
        const c = await launchCampaignAction(draft);
        const view: LiveCampaign = {
          externalId: c.dbId ?? `local-${++localSeq.current}-${c.externalId}`, dbId: c.dbId, draft: c.draft, result: c.result,
          persisted: c.persisted, paused: false, status: "active",
        };
        setCampaigns((prev) => [view, ...prev]);
        setDraft(null);
        setAnnounce(t("a11y.launchDone"));
        // The Launch button goes away with the draft; keep keyboard focus on
        // the list that now holds the new campaign.
        setFocusLaunched(true);
      } catch {
        // Invalid draft (for example a budget of 0): keep it so the user can fix it.
        setLaunchError(true);
      }
    });
  }
  function applyPaused(id: string, paused: boolean) {
    setCampaigns((prev) => prev.map((c) => (c.externalId === id ? { ...c, paused, status: paused ? "paused" : "active" } : c)));
  }
  function togglePause(c: LiveCampaign) {
    if (pausing) return;
    const next = !c.paused;
    setPauseError(false);
    // Unsaved sandbox launches only exist on this screen.
    if (!c.dbId) { applyPaused(c.externalId, next); return; }
    const dbId = c.dbId;
    setPausingId(c.externalId);
    startPause(async () => {
      try {
        const r = await setCampaignPausedAction(dbId, next);
        if (r.ok) applyPaused(c.externalId, next); else setPauseError(true);
      } catch {
        setPauseError(true);
      } finally {
        setPausingId(null);
      }
    });
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("campaigns.title")}</h1>
        <p className="text-dim text-sm mt-1">{t("campaigns.subtitle")}</p>
      </div>

      {/* NL builder */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Wand2 className="h-4 w-4 text-forge" /> {t("campaigns.nlBuilder")}</div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label={t("campaigns.nlBuilder")}
          className="w-full rounded-xl bg-surface-2 border border-line p-3 text-sm outline-none focus:border-forge mb-3" />
        <div className="flex items-center gap-2 flex-wrap">
          <select value={channel} onChange={(e) => setChannel(e.target.value as AdChannel)} aria-label={t("creative.channel")}
            className="max-w-full rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
            {CHANNELS.map((c) => <option key={c} value={c}>{codeLabel(t, "channel", c)}</option>)}
          </select>
          <Button onClick={doDraft} busy={drafting}>{drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {t("campaigns.draftWithAi")}</Button>
        </div>
        {draftError && <p role="alert" className="mt-3 text-sm text-neg">{t("creative.generateFailed")}</p>}
        <LiveStatus message={announce} />

        {draft && (
          <div className="mt-4 rounded-xl border border-forge/30 bg-forge/5 p-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="min-w-0 max-w-full">
                <div className="font-medium flex flex-wrap items-center gap-2">
                  <input dir="auto" value={draft.name} maxLength={120} aria-label={t("campaigns.draftName")}
                    onChange={(e) => { setLaunchError(false); setDraft({ ...draft, name: e.target.value }); }}
                    className="min-w-0 w-56 max-w-full rounded-lg bg-surface-2 border border-line px-2 py-1 text-sm font-medium outline-none focus:border-forge" />
                  {draft.sample &&<Badge tone="default">{t("campaigns.draftSampleBadge")}</Badge>}</div>
                <div className="text-xs text-dim mt-0.5 capitalize">{codeLabel(t, "channel", draft.channel)} · {codeLabel(t, "objective", draft.objective)}{draft.sample ? "" : ` · ${draft.audience}`}</div>
                {draft.sample && <p className="text-xs text-dim mt-1">{t("campaigns.draftSampleNote")}</p>}
              </div>
              <div className="flex items-center gap-3">
                <label className="min-w-0 max-w-full text-xs text-dim">{t("campaigns.dailyBudget")}
                  <input type="number" value={draft.budgetDaily} min={1}
                    onChange={(e) => { setLaunchError(false); setDraft({ ...draft, budgetDaily: Number(e.target.value) }); }}
                    className="ms-2 w-20 rounded-lg bg-surface-2 border border-line px-2 py-1 text-sm tnum outline-none" />
                </label>
                <Button onClick={doLaunch} busy={launching}>{launching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />} {t("campaigns.launchSandbox")}</Button>
              </div>
            </div>
            {launchError && (
              <p role="alert" className="mt-3 text-sm text-neg">{t("campaigns.launchRejected")}</p>
            )}
          </div>
        )}
      </Card>

      {loadFailed && (
        <Card className="p-5"><p role="alert" className="text-sm text-neg">{t("campaigns.loadFailed")}</p></Card>
      )}

      {pool.currency && <BudgetAllocator key={pool.items.map((i) => i.id).join(",")} pool={pool} />}

      {/* Launched campaigns */}
      {campaigns.length > 0 && (
        <Card className="p-5">
          <h2 ref={launchedRef} tabIndex={-1} className="font-medium mb-4">{t("campaigns.launched")}</h2>
          {pauseError && <p role="alert" className="mb-3 text-sm text-neg">{t("campaigns.pauseFailed")}</p>}
          <div className="space-y-3">
            {campaigns.map((c) => (
              <div key={c.externalId} className="rounded-xl border border-line p-4">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div className="min-w-0 max-w-full flex flex-wrap items-center gap-x-2 gap-y-1">
                    <bdi className="min-w-0 max-w-full break-words font-medium">{c.draft.name}</bdi>
                    <Badge tone={c.status === "active" || c.status === "paused" ? c.status : "default"}>{t(`status.${c.status}`)}</Badge>
                    <span className="text-xs text-dim capitalize">{codeLabel(t, "channel", c.draft.channel)}</span>
                    {c.persisted && <Badge tone="active">{t("campaigns.saved")}</Badge>}
                  </div>
                  {(c.status === "active" || c.status === "paused") && (
                    <button onClick={() => togglePause(c)} disabled={pausing && pausingId !== c.externalId} aria-disabled={pausing || undefined} aria-busy={(pausing && pausingId === c.externalId) || undefined} aria-label={`${c.paused ? t("campaigns.resume") : t("campaigns.pause")}: ${c.draft.name}`} className="text-xs text-dim hover:text-ink inline-flex items-center gap-1 disabled:opacity-50">
                      {c.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />} {c.paused ? t("campaigns.resume") : t("campaigns.pause")}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-3 text-center">
                  <Metric label={t("metric.impr")} value={formatCompact(c.result.impressions)} />
                  <Metric label={t("metric.clicks")} value={formatCompact(c.result.clicks)} />
                  <Metric label={t("metric.spend")} value={formatMoney(c.result.spend, c.draft.currency)} />
                  <Metric label={t("metric.conv")} value={formatCompact(c.result.conversions)} />
                  <Metric label={t("metric.revenue")} value={formatMoney(c.result.revenue, c.draft.currency)} />
                  <Metric label={t("metric.roas")} value={`${c.result.roas}x`} highlight={c.result.roas >= 3} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <div className={`tnum text-sm font-semibold ${highlight ? "text-pos" : ""}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-dim mt-0.5">{label}</div>
    </div>
  );
}

function BudgetAllocator({ pool }: { pool: AllocationPool }) {
  const t = useT();
  const currency = pool.currency ?? "USD";
  const totalCurrent = pool.items.reduce((s, i) => s + i.currentDaily, 0);
  const [total, setTotal] = useState(totalCurrent);
  const [alloc, setAlloc] = useState<Allocation[] | null>(null);

  const [announce, setAnnounce] = useState("");

  function recommend() {
    setAlloc(allocateBudget(total, pool.items));
    setAnnounce(t("a11y.splitReady"));
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-2">
        <div className="flex items-center gap-2 text-sm font-medium"><TrendingUp className="h-4 w-4 text-forge" /> {t("campaigns.smartBudget")}</div>
        <div className="flex items-center gap-2">
          <label className="min-w-0 max-w-full text-xs text-dim">{t("campaigns.totalDaily")}
            <input type="number" value={total} min={0} onChange={(e) => setTotal(Number(e.target.value))}
              className="ms-2 w-24 rounded-lg bg-surface-2 border border-line px-2 py-1 text-sm tnum outline-none" />
          </label>
          <Button variant="ghost" onClick={recommend} className="text-xs py-1.5">{t("campaigns.recommendSplit")}</Button>
        </div>
      </div>
      <LiveStatus message={announce} />
      <p className="text-xs text-dim mb-3">{t("campaigns.allocNote")} {t("campaigns.allocActiveOnly")}</p>
      {pool.otherCurrencyCount > 0 && (
        <p className="text-xs text-dim mb-3">{t("campaigns.allocOtherCurrency").replace("{currency}", currency).replace("{count}", String(pool.otherCurrencyCount))}</p>
      )}
      {alloc && (
        <div className="space-y-1.5">
          {alloc.map((a) => (
            <div key={a.id} className="flex items-center justify-between text-sm border-t border-line pt-2">
              <bdi className="truncate pe-4">{a.name}</bdi>
              <span className="flex items-center gap-3">
                <span className="tnum">{formatMoney(a.recommendedDaily, currency)}</span>
                <span className={`tnum text-xs ${a.delta > 0 ? "text-pos" : a.delta < 0 ? "text-neg" : "text-dim"}`}>
                  {a.delta > 0 ? "+" : ""}{a.delta}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
