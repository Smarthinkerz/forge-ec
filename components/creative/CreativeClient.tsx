"use client";

import { useRef, useState, useTransition } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { useLocale, useT } from "@/lib/i18n/client";
import { LocalTime } from "@/components/ui/LocalTime";
import { formatCount, isolate } from "@/lib/utils/format";
import { archiveCreativeAction, generateCreativeAction, saveCreativeAction, type SaveCreativeResult } from "@/app/(app)/creative/actions";
import type { SavedCreative } from "@/lib/creatives/saved";
import { SAMPLE_PRODUCTS, type StudioProduct } from "@/lib/creatives/sample-products";
import { runABTest } from "@/lib/creative/abtest";
import { AD_LANGUAGES, AD_LANGUAGE_LABEL as LANGUAGE_LABEL, type AdLanguage, type Creative, type CreativeFormat, type PerformancePrediction, type ABResult } from "@/lib/creative/types";
import { Sparkles, Loader2, FlaskConical, Bookmark, Check, Archive } from "lucide-react";

type GenCreative = Creative & { prediction: PerformancePrediction };

const CHANNELS = ["meta", "google", "tiktok", "pinterest", "amazon"];
const FORMATS: CreativeFormat[] = ["static", "carousel", "video", "ugc"];
/** Each language is named in its own script so a reader of that language finds it. */

type SaveError = Exclude<SaveCreativeResult, { ok: true }>["code"];
const SAVE_ERROR_KEY: Record<SaveError, string> = {
  invalid: "creative.saveFailed", demo: "creative.saveFailed", db: "creative.saveFailed",
  role: "creative.saveRole", signed_out: "creative.saveSignedOut",
};

export function CreativeClient({
  initialSaved = [], loadFailed = false, canSave = false,
  products = SAMPLE_PRODUCTS, sampleProducts = true, productsFailed = false,
}: {
  initialSaved?: SavedCreative[]; loadFailed?: boolean; canSave?: boolean;
  products?: StudioProduct[]; sampleProducts?: boolean; productsFailed?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const [saved, setSaved] = useState<SavedCreative[]>(initialSaved);
  const [savedIds, setSavedIds] = useState<Record<string, true>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  // An archived row takes its focused button away; focus moves to the list heading.
  const savedHeading = useRef<HTMLHeadingElement>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [pi, setPi] = useState(0);
  const [channel, setChannel] = useState("meta");
  const [format, setFormat] = useState<CreativeFormat>("static");
  const [language, setLanguage] = useState<AdLanguage>(locale);
  const [pending, start] = useTransition();
  const [creatives, setCreatives] = useState<GenCreative[]>([]);
  const [ab, setAb] = useState<ABResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState("");

  function generate() {
    const p = products[pi] ?? products[0];
    if (!p) return;
    setFailed(false);
    setAnnounce("");
    start(async () => {
      try {
        const c = await generateCreativeAction({ productTitle: p.title, productDescription: p.description, price: p.price, channel, format, language });
        setCreatives((prev) => [c, ...prev].slice(0, 4));
        setAb(null);
        setAnnounce(t("a11y.creativeReady"));
      } catch {
        setFailed(true);
      }
    });
  }

  async function save(c: GenCreative) {
    if (savingId || savedIds[c.id]) return;
    setSavingId(c.id);
    setSaveError(null);
    try {
      const r = await saveCreativeAction({ headline: c.copy.headline, body: c.copy.body, format: c.format, assetUrl: c.assetUrl ?? null });
      if (r.ok) {
        setSaved((prev) => [r.creative, ...prev.filter((x) => x.id !== r.creative.id)]);
        setSavedIds((prev) => ({ ...prev, [c.id]: true }));
      } else {
        setSaveError(r.code);
      }
    } catch {
      setSaveError("db");
    } finally {
      setSavingId(null);
    }
  }

  async function archive(id: string) {
    if (archivingId) return;
    setArchivingId(id);
    setArchiveError(null);
    try {
      const r = await archiveCreativeAction(id);
      if (r.ok || r.code === "not_found") {
        setSaved((prev) => prev.filter((x) => x.id !== id));
        savedHeading.current?.focus();
      }
      else setArchiveError(r.code === "role" ? "creative.archiveRole" : r.code === "signed_out" ? "creative.saveSignedOut" : "creative.archiveFailed");
    } catch {
      setArchiveError("creative.archiveFailed");
    } finally {
      setArchivingId(null);
    }
  }

  function runTest() {
    if (creatives.length < 2) return;
    setAb(runABTest(creatives.slice(0, 3).map((c, i) => ({
      id: c.id, label: `${t("creative.variant")} ${String.fromCharCode(65 + i)}`, copy: c.copy, prediction: c.prediction,
    }))));
    setAnnounce(t("a11y.abReady"));
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("creative.title")}</h1>
        <p className="text-dim text-sm mt-1">{t("creative.subtitle")}</p>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 max-w-full text-xs text-dim">{t("creative.product")}
            <select value={pi} onChange={(e) => setPi(Number(e.target.value))} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
              {products.map((p, i) => <option key={`${i}-${p.title}`} value={i}>{isolate(p.title)}{p.price ? ` · ${p.price}` : ""}</option>)}
            </select>
          </label>
          <label className="min-w-0 max-w-full text-xs text-dim">{t("creative.channel")}
            <select value={channel} onChange={(e) => setChannel(e.target.value)} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
              {CHANNELS.map((c) => <option key={c} value={c}>{t(`creative.channelName.${c}`)}</option>)}
            </select>
          </label>
          <label className="min-w-0 max-w-full text-xs text-dim">{t("creative.format")}
            <select value={format} onChange={(e) => setFormat(e.target.value as CreativeFormat)} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
              {FORMATS.map((f) => <option key={f} value={f}>{t(`creative.formatName.${f}`)}</option>)}
            </select>
          </label>
          <label className="min-w-0 max-w-full text-xs text-dim">{t("creative.language")}
            <select value={language} onChange={(e) => setLanguage(e.target.value as AdLanguage)} className="max-w-full block mt-1 rounded-lg bg-surface-2 border border-line text-sm px-3 py-2 outline-none">
              {AD_LANGUAGES.map((l) => <option key={l} value={l} lang={l}>{LANGUAGE_LABEL[l]}</option>)}
            </select>
          </label>
          <Button onClick={generate} busy={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {t("creative.generate")}</Button>
          {creatives.length >= 2 && (
            <Button variant="ghost" onClick={runTest}><FlaskConical className="h-4 w-4" /> {t("creative.runAb")}</Button>
          )}
        </div>
        {sampleProducts && !productsFailed && <p className="mt-3 text-xs text-dim">{t("creative.sampleProducts")}</p>}
        {productsFailed && <p role="alert" className="mt-3 text-sm text-neg">{t("creative.productsFailed")}</p>}
        {failed && <p role="alert" className="mt-3 text-sm text-neg">{t("creative.generateFailed")}</p>}
        <LiveStatus message={announce} />
      </Card>

      {ab && <ABPanel ab={ab} />}

      {saveError && <Card className="p-4"><p role="alert" className="text-sm text-neg">{t(SAVE_ERROR_KEY[saveError])}</p></Card>}

      {creatives.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {creatives.map((c) => (
            <CreativeCard key={c.id} c={c} canSave={canSave} saving={savingId === c.id} isSaved={!!savedIds[c.id]} onSave={() => save(c)} />
          ))}
        </div>
      )}

      {canSave && <SavedPanel headingRef={savedHeading} saved={saved} loadFailed={loadFailed} archivingId={archivingId} archiveError={archiveError} onArchive={archive} />}
    </div>
  );
}

function SavedPanel({ headingRef, saved, loadFailed, archivingId, archiveError, onArchive }: {
  headingRef: React.RefObject<HTMLHeadingElement | null>; saved: SavedCreative[]; loadFailed: boolean; archivingId: string | null; archiveError: string | null; onArchive: (id: string) => void;
}) {
  const t = useT();
  return (
    <Card className="p-5">
      <h2 ref={headingRef} tabIndex={-1} className="font-medium flex items-center gap-2"><Bookmark className="h-4 w-4 text-forge" /> {t("creative.savedTitle")}</h2>
      <p className="text-xs text-dim mt-1">{t("creative.savedNote")}</p>
      {archiveError && <p role="alert" className="mt-3 text-sm text-neg">{t(archiveError)}</p>}
      {loadFailed ? (
        <p role="alert" className="mt-3 text-sm text-neg">{t("creative.loadFailed")}</p>
      ) : saved.length === 0 ? (
        <p className="mt-3 text-sm text-dim">{t("creative.savedEmpty")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/60">
          {saved.map((s) => (
            <li key={s.id} className="py-3 flex flex-wrap sm:flex-nowrap items-start gap-3">
              {s.assetUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.assetUrl} alt={s.headline} className="h-14 w-14 rounded-lg border border-line object-cover shrink-0" />
              )}
              <div className="min-w-0 flex-1 basis-40">
                <div className="flex items-center gap-2">
                  <bdi className="text-sm font-medium truncate">{s.headline}</bdi>
                  <Badge tone="draft">{t(`creative.status.${s.status}`)}</Badge>
                </div>
                <p dir="auto" className="text-xs text-dim mt-0.5 line-clamp-2">{s.body}</p>
                <p className="text-xs text-dim mt-0.5">{t(`creative.formatName.${s.format}`)} · <LocalTime iso={s.createdAt} /></p>
              </div>
              <Button variant="ghost" onClick={() => onArchive(s.id)} disabled={archivingId !== null} busy={archivingId === s.id} aria-label={`${t("creative.archive")}: ${s.headline}`}>
                {archivingId === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />} {t("creative.archive")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CreativeCard({ c, canSave, saving, isSaved, onSave }: {
  c: GenCreative; canSave: boolean; saving: boolean; isSaved: boolean; onSave: () => void;
}) {
  const t = useT();
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium flex items-center gap-2">
          {t(`creative.channelName.${c.channel}`)} · {t(`creative.formatName.${c.format}`)}
          {c.provider === "mock" && <Badge tone="default">{t("creative.sampleBadge")}</Badge>}
        </span>
        <Badge tone={c.prediction.score >= 70 ? "active" : c.prediction.score >= 50 ? "draft" : "paused"}>
          {t("creative.predicted")} {c.prediction.score}
        </Badge>
      </div>
      {c.previewSvg ? (
        <div className="rounded-xl overflow-hidden border border-line mb-3 [&>svg]:block [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: c.previewSvg }} />
      ) : c.assetUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.assetUrl} alt={c.copy.headline} className="rounded-xl border border-line mb-3 w-full" />
      ) : null}
      {/* Sample copy from the keyless mock is English; real copy is in the ad language. */}
      <div {...(c.provider === "mock" ? { lang: "en", dir: "ltr" } : c.language ? { lang: c.language, dir: c.language === "ar" ? "rtl" : "ltr" } : {})}>
        <div className="text-sm font-medium">{c.copy.headline}</div>
        <p className="text-xs text-dim mt-1">{c.copy.body}</p>
      </div>
      {c.provider === "mock" && <p className="text-xs text-dim mt-2">{t("creative.sampleCopyNote")}</p>}
      <div className="mt-3 pt-3 border-t border-line">
        <div className="text-xs text-dim mb-1">{t("creative.predictedCtr")} <span className="tnum text-ink">{(c.prediction.predictedCtr * 100).toFixed(2)}%</span></div>
        <ul className="text-xs text-dim space-y-0.5">
          {c.prediction.reasoning.slice(0, 4).map((r, i) => {
            const code = c.prediction.factors?.[i];
            return <li key={i}>• {code ? t(`creative.factor.${code}`) : r}</li>;
          })}
        </ul>
        <p className="text-xs text-dim mt-2">{t("creative.scoreNote")}</p>
      </div>
      {canSave && (
        <div className="mt-3">
          <Button variant="ghost" onClick={onSave} done={isSaved} busy={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : isSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {" "}{isSaved ? t("creative.savedBadge") : t("creative.save")}
          </Button>
        </div>
      )}
    </Card>
  );
}

function ABPanel({ ab }: { ab: ABResult }) {
  const t = useT();
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-medium flex items-center gap-2"><FlaskConical className="h-4 w-4 text-forge" /> {t("creative.abResults")}</h2>
        <Badge tone={ab.confidence === "high" ? "active" : ab.confidence === "medium" ? "draft" : "paused"}>{t(`conf.${ab.confidence}`)} {t("creative.confidence")}</Badge>
      </div>
      <p className="text-xs text-dim mb-3">{t("creative.abSimNote")}</p>
      <div role="region" aria-label={t("creative.abResults")} tabIndex={0} className="mb-4 max-w-full overflow-x-auto rounded-lg">
      <table className="w-full text-sm whitespace-nowrap">
        <thead><tr className="text-dim text-start border-b border-line">
          <th className="font-medium py-2 pe-3">{t("creative.variant")}</th><th className="font-medium py-2 ps-3 text-end">{t("metric.impr")}</th>
          <th className="font-medium py-2 ps-3 text-end">{t("metric.clicks")}</th><th className="font-medium py-2 ps-3 text-end">{t("metric.conv")}</th>
          <th className="font-medium py-2 ps-3 text-end">{t("creative.ctr")}</th><th className="font-medium py-2 ps-3 text-end">{t("creative.cvr")}</th>
        </tr></thead>
        <tbody>
          {ab.variants.map((v) => (
            <tr key={v.id} className={`border-b border-line/60 last:border-0 ${v.id === ab.winnerId ? "text-pos" : ""}`}>
              <td className="py-2 pe-3">{v.label}{v.id === ab.winnerId ? ` · ${t("creative.winner")}` : ""}</td>
              <td className="py-2 ps-3 text-end tnum">{formatCount(v.impressions)}</td>
              <td className="py-2 ps-3 text-end tnum">{formatCount(v.clicks)}</td>
              <td className="py-2 ps-3 text-end tnum">{formatCount(v.conversions)}</td>
              <td className="py-2 ps-3 text-end tnum">{(v.ctr * 100).toFixed(2)}%</td>
              <td className="py-2 ps-3 text-end tnum">{(v.cvr * 100).toFixed(2)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="text-sm"><span className="text-forge font-medium">+{ab.liftPct}% {t("creative.lift")}</span> <span className="text-dim">{t(ab.recommendationKey)}</span></p>
    </Card>
  );
}
