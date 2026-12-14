"use client";

import { useState, useTransition } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { useT, useLocale } from "@/lib/i18n/client";
import { AD_LANGUAGES, AD_LANGUAGE_LABEL, type AdLanguage } from "@/lib/creative/types";
import { simulateFlowAction, generateLandingAction } from "@/app/(app)/orchestration/actions";
import { FLOW_TEMPLATES } from "@/lib/funnel/flows";
import { personalize, previewOffer, MAX_OFFER_LENGTH, type Segment } from "@/lib/funnel/personalize";
import type { MessagingProvider } from "@/lib/messaging/types";
import type { FlowProjection, FlowTemplate } from "@/lib/funnel/flows";
import type { LandingResult } from "@/lib/funnel/landing";
import { formatMoney, formatCompact } from "@/lib/utils/format";
import { Mail, MessageSquare, Loader2, Workflow, UserCircle, Layout, Sparkles } from "lucide-react";

const PROVIDERS: { id: MessagingProvider; label: string }[] = [
  { id: "klaviyo", label: "Klaviyo" }, { id: "mailchimp", label: "Mailchimp" }, { id: "twilio", label: "Twilio (SMS)" },
];
const SEGMENT_IDS: Segment[] = ["new", "returning", "cart_abandoner", "vip"];

export function OrchestrationClient() {
  const t = useT();
  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("orch.title")}</h1>
        <p className="text-dim text-sm mt-1">{t("orch.subtitle")}</p>
      </div>
      <FlowsPanel />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <PersonalizationPanel />
        <LandingPanel />
      </div>
    </div>
  );
}

function FlowsPanel() {
  const t = useT();
  const [flowId, setFlowId] = useState("abandoned_cart");
  const [provider, setProvider] = useState<MessagingProvider>("klaviyo");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ template: FlowTemplate; projection: FlowProjection; provider: string; sample: boolean } | null>(null);

  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState("");

  function run() {
    setFailed(false);
    setAnnounce("");
    start(async () => {
      try { setResult(await simulateFlowAction(flowId, provider)); setAnnounce(t("a11y.flowReady")); } catch { setFailed(true); }
    });
  }

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Workflow className="h-4 w-4 text-forge" /> {t("orch.lifecycleFlows")}</div>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="min-w-0 max-w-full text-xs text-dim">{t("orch.flow")}
          <select value={flowId} onChange={(e) => setFlowId(e.target.value)} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
            {FLOW_TEMPLATES.map((f) => <option key={f.id} value={f.id}>{t(`orch.flowName.${f.id}`)}</option>)}
          </select>
        </label>
        <label className="min-w-0 max-w-full text-xs text-dim">{t("orch.provider")}
          <select value={provider} onChange={(e) => setProvider(e.target.value as MessagingProvider)} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <Button onClick={run} busy={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Workflow className="h-4 w-4" />} {t("orch.simulateFlow")}</Button>
      </div>
      {failed && <p role="alert" className="mb-4 text-sm text-neg">{t("orch.actionFailed")}</p>}
      <LiveStatus message={announce} />

      {result && (
        <div>
          {result.sample && (
            <p className="mb-3 text-xs text-dim flex items-start gap-2">
              <Badge tone="default">{t("orch.flowSampleBadge")}</Badge>
              <span>{t("orch.flowSampleNote")}</span>
            </p>
          )}
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <span className="text-sm text-dim">{t("orch.trigger")} {t(`orch.flowTrigger.${result.template.id}`)} · {formatCompact(result.projection.enrolled)} {t("orch.enrolled")} · {t("orch.via")} {result.sample ? t("orch.sandbox") : result.provider}</span>
            <span className="text-sm">{t(result.sample ? "orch.exampleRevenue" : "orch.projectedRevenue")} <span className="text-forge font-medium">{formatMoney(result.projection.revenue)}</span> ({result.projection.conversions} {t("orch.conv")})</span>
          </div>
          <div className="space-y-2">
            {result.projection.steps.map((s, i) => (
              <div key={i} className="flex items-center justify-between text-sm border-t border-line pt-2">
                <span className="flex items-center gap-2">
                  {s.kind === "email" ? <Mail className="h-3.5 w-3.5 text-dim" /> : <MessageSquare className="h-3.5 w-3.5 text-dim" />}
                  {s.key ? t(`orch.step.${s.key}`) : s.label}
                </span>
                <span className="text-dim tnum text-xs">{formatCompact(s.sent)} {t("orch.sent")} · {formatCompact(s.opens)} {t("orch.opens")} · {formatCompact(s.clicks)} {t("orch.clicks")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function PersonalizationPanel() {
  const t = useT();
  const [segment, setSegment] = useState<Segment>("cart_abandoner");
  const [offers, setOffers] = useState<Partial<Record<Segment, string>>>({});
  const p = personalize(segment);
  const offer = previewOffer(offers[segment] ?? "", t(`orch.p.${p.segment}.offer`));
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-3 text-sm font-medium"><UserCircle className="h-4 w-4 text-forge" /> {t("orch.personalization")}</div>
      <div className="flex flex-wrap gap-2 mb-4">
        {SEGMENT_IDS.map((s) => (
          <button key={s} onClick={() => setSegment(s)} aria-pressed={segment === s}
            className={`rounded-full px-3 py-1.5 text-xs transition-colors ${segment === s ? "bg-forge text-on-forge" : "bg-surface-2 text-dim hover:text-ink"}`}>{t(`orch.seg.${s}`)}</button>
        ))}
      </div>
      <div className="rounded-xl border border-line overflow-hidden">
        <div className="bg-surface-2 p-4 text-center">
          <div className="text-xs text-dim mb-1">{t("orch.bannerPreview")}</div>
          <div className="font-medium">{t(`orch.p.${p.segment}.headline`)}</div>
          <div className="text-xs text-forge mt-1">{offer.text}</div>
          <span className="inline-block mt-3 rounded-full bg-forge px-4 py-1.5 text-xs text-on-forge">{t(`orch.p.${p.segment}.cta`)}</span>
        </div>
      </div>
      <label className="block mt-3 text-xs text-dim" htmlFor="orch-offer">{t("orch.offerLabel")}</label>
      <input id="orch-offer" type="text" maxLength={MAX_OFFER_LENGTH} value={offers[segment] ?? ""}
        onChange={(e) => setOffers((o) => ({ ...o, [segment]: e.target.value }))}
        placeholder={t("orch.offerPlaceholder")}
        className="mt-1 w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm" />
      {offer.isExample && <p className="text-xs text-dim mt-1">{t("orch.offerExample")}</p>}
      <p className="text-xs text-dim mt-3"><span className="text-ink">{t("analytics.why")}</span> {t(`orch.p.${p.segment}.reasoning`)}</p>
    </Card>
  );
}

function LandingPanel() {
  const t = useT();
  const PRODUCTS = [
    { title: t("orch.sampleProduct1.title"), description: t("orch.sampleProduct1.desc") },
    { title: t("orch.sampleProduct2.title"), description: t("orch.sampleProduct2.desc") },
  ];
  const [pi, setPi] = useState(0);
  const [language, setLanguage] = useState<AdLanguage>(useLocale());
  const [pending, start] = useTransition();
  const [result, setResult] = useState<LandingResult | null>(null);

  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState("");

  function gen() {
    const p = PRODUCTS[pi];
    setFailed(false);
    setAnnounce("");
    start(async () => {
      try { setResult(await generateLandingAction(p.title, p.description, language)); setAnnounce(t("a11y.landingReady")); } catch { setFailed(true); }
    });
  }

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Layout className="h-4 w-4 text-forge" /> {t("orch.landingTitle")}</div>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="min-w-0 max-w-full text-xs text-dim">{t("creative.product")}
          <select value={pi} onChange={(e) => setPi(Number(e.target.value))} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
            {PRODUCTS.map((p, i) => <option key={p.title} value={i}>{p.title}</option>)}
          </select>
        </label>
        <label className="min-w-0 max-w-full text-xs text-dim">{t("creative.language")}
          <select value={language} onChange={(e) => setLanguage(e.target.value as AdLanguage)} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
            {AD_LANGUAGES.map((l) => <option key={l} value={l} lang={l}>{AD_LANGUAGE_LABEL[l]}</option>)}
          </select>
        </label>
        <Button onClick={gen} busy={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {t("orch.generate")}</Button>
      </div>
      {failed && <p role="alert" className="mb-4 text-sm text-neg">{t("creative.generateFailed")}</p>}
      <LiveStatus message={announce} />
      {result && (
        <div className="space-y-3">
          {result.sample
            ? <p className="text-xs text-dim">{t("orch.landingSampleNote")}</p>
            : <p className="text-xs text-dim">{t("creative.scoreNote")}</p>}
          {result.variants.map((v, i) => {
            const winner = !result.sample && i === result.winnerIndex;
            return (
            <div key={i} className={`rounded-xl border p-3 ${winner ? "border-forge bg-forge/5" : "border-line"}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-dim">{t("creative.variant")} {String.fromCharCode(65 + i)}{winner ? ` · ${t("creative.winner")}` : ""}</span>
                {result.sample
                  ? <Badge tone="default">{t("orch.landingSampleBadge")}</Badge>
                  : <Badge tone={v.prediction.score >= 70 ? "active" : v.prediction.score >= 50 ? "draft" : "paused"}>{t("orch.score")} {v.prediction.score}</Badge>}
              </div>
              <div className="text-sm font-medium mt-1" lang={result.sample ? "en" : result.language} dir={!result.sample && result.language === "ar" ? "rtl" : "auto"}>{v.headline}</div>
              {!result.sample && <p className="text-xs text-dim mt-1" lang={result.language} dir={result.language === "ar" ? "rtl" : "auto"}>{v.subhead}</p>}
            </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
