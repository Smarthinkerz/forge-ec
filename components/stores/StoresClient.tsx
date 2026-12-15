"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { LocalTime } from "@/components/ui/LocalTime";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/client";
import { codeLabel } from "@/lib/i18n";
import {
  connectStore, optimizeProduct, listSavedStores, resyncStore, deleteStore,
  type ConnectResult, type SavedStore,
} from "@/app/(app)/stores/actions";
import { CREDENTIAL_FIELDS, PLATFORMS, platformLabel } from "@/lib/stores/fields";
import { storeErrorText } from "@/lib/stores/errors";
import { MAX_CATALOG_PRODUCTS, type Platform, type AdapterProduct, type StoreCredentials } from "@/lib/stores/types";
import { formatMoney } from "@/lib/utils/format";
import { Store, Sparkles, CheckCircle2, AlertTriangle, Loader2, KeyRound, RefreshCw, Trash2, X, ArrowRight } from "lucide-react";

const CHANNELS = ["google", "meta", "tiktok", "pinterest", "amazon"];
const sevTone: Record<string, string> = { high: "error", medium: "draft", low: "default" };

export function StoresClient() {
  const t = useT();
  const [selected, setSelected] = useState<Platform | null>(null);
  const [creds, setCreds] = useState<StoreCredentials>({});
  const [saveCreds, setSaveCreds] = useState(true);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ConnectResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedStore[]>([]);

  const [listFailed, setListFailed] = useState(false);
  const [announce, setAnnounce] = useState("");

  // The form (and the button that closed it) disappears, so put keyboard
  // focus back on the platform button that opened it. Wait until the picker
  // buttons are enabled again (they are disabled while connecting).
  const [returnTo, setReturnTo] = useState<Platform | null>(null);
  function focusPicker(p: Platform) { setReturnTo(p); }
  useEffect(() => {
    if (pending || !returnTo) return;
    document.querySelector<HTMLElement>(`[data-platform="${returnTo}"]`)?.focus();
    setReturnTo(null);
  }, [pending, returnTo]);
  function closeForm() {
    const p = selected;
    setSelected(null); setError(null);
    if (p) focusPicker(p);
  }

  function refreshSaved() {
    listSavedStores()
      .then((rows) => { setSaved(rows); setListFailed(false); })
      .catch(() => setListFailed(true));
  }
  useEffect(() => { refreshSaved(); }, []);

  function pick(p: Platform) {
    setSelected(p); setCreds({}); setError(null); setResult(null);
    if (p === "custom") connect(p, "sandbox"); // custom has no creds → demo
  }

  function connect(platform: Platform, mode: "live" | "sandbox") {
    setError(null); setAnnounce("");
    start(async () => {
      try {
        const out = await connectStore(platform, creds, { mode, save: saveCreds });
        if (out.ok) {
          setResult(out.result); setSelected(null); refreshSaved();
          setAnnounce(t("a11y.storeReady"));
          focusPicker(platform);
        }
        else setError(storeErrorText(t, out));
      } catch {
        setError(t("stores.actionFailed"));
      }
    });
  }

  const fields = selected ? CREDENTIAL_FIELDS[selected] : [];

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("stores.title")}</h1>
        <p className="text-dim text-sm mt-1">{t("stores.subtitle")}</p>
      </div>

      {/* Platform picker */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {PLATFORMS.map((p) => (
          <button key={p.id} type="button" data-platform={p.id} onClick={() => pick(p.id)} disabled={pending} aria-pressed={selected === p.id}
            className={`rounded-xl border bg-surface p-4 text-center transition-colors disabled:opacity-50 ${selected === p.id ? "border-forge bg-surface-2" : "border-line hover:border-forge hover:bg-surface-2"}`}>
            <Store className="h-5 w-5 mx-auto mb-2 text-dim" />
            <div className="text-sm font-medium">{platformLabel(t, p.id)}</div>
          </button>
        ))}
      </div>

      <LiveStatus message={announce} />

      {/* Credentials form */}
      {selected && fields.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium flex items-center gap-2"><KeyRound className="h-4 w-4 text-forge" /> {t("stores.enterCreds")}</h2>
            <button type="button" onClick={closeForm} aria-label={t("stores.closeForm")} title={t("stores.closeForm")} className="text-dim hover:text-ink"><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map((f) => (
              <label key={f.key} className="text-xs text-dim block">
                {f.label}
                <input
                  type={f.secret ? "password" : "text"}
                  value={creds[f.key] ?? ""}
                  onChange={(e) => setCreds((c) => ({ ...c, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  autoComplete="off"
                  className="block mt-1 w-full rounded-lg bg-surface-2 border border-line px-3 py-2 text-sm outline-none focus:border-forge"
                />
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 mt-4 text-xs text-dim">
            <input type="checkbox" checked={saveCreds} onChange={(e) => setSaveCreds(e.target.checked)} className="accent-forge" />
            {t("stores.saveCreds")}
          </label>
          {error && <p role="alert" className="mt-3 text-sm text-neg">{t("stores.connectFailed")}: {error}</p>}
          <div className="flex items-center gap-2 mt-4 flex-wrap">
            <Button onClick={() => connect(selected, "live")} busy={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} {t("stores.connect")}
            </Button>
            <Button variant="ghost" onClick={() => connect(selected, "sandbox")} disabled={pending}>{t("stores.useSample")}</Button>
          </div>
        </Card>
      )}

      {error && !selected && <p role="alert" className="text-sm text-neg">{t("stores.connectFailed")}: {error}</p>}

      {listFailed && <p role="alert" className="text-sm text-neg">{t("stores.listFailed")}</p>}

      {/* Saved stores */}
      {saved.length > 0 && <SavedStores saved={saved} onChange={refreshSaved} onResult={setResult} />}

      {/* Connect result */}
      {result && (
        <>
          <Card className="p-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-pos" />
                <div>
                  <div className="font-medium flex flex-wrap items-center gap-2">
                    <bdi className={`min-w-0 break-words ${result.mode === "sandbox" ? "capitalize" : ""}`}>{result.store.name}</bdi>
                    <Badge tone={result.mode === "live" ? "active" : "default"}>{result.mode === "live" ? t("stores.liveBadge") : t("stores.sandboxBadge")}</Badge>
                  </div>
                  <div className="text-xs text-dim">{result.store.domain} · {result.products.length} {t("stores.productsSynced")}</div>
                </div>
              </div>
              <Badge tone={result.persisted ? "active" : "default"}>{result.persisted ? t("stores.savedToOrg") : t("stores.sandboxNotPersisted")}</Badge>
            </div>
            {result.mode === "live" && (
              <p className={`text-xs mt-3 ${result.credentialsSaved ? "text-pos" : "text-dim"}`}>
                {result.credentialsSaved ? t("stores.credsSaved") : t("stores.credsNotSaved")}
              </p>
            )}
          </Card>
          <AuditPanel audit={result.audit} />
          <ProductsPanel products={result.products} currency={result.store.currency} />
        </>
      )}
    </div>
  );
}

function SavedStores({ saved, onChange, onResult }: { saved: SavedStore[]; onChange: () => void; onResult: (r: ConnectResult) => void }) {
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  // Removing a store takes its focused button away; focus moves to the list
  // heading instead of the page start.
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function doResync(id: string) {
    if (busy) return;
    setBusy(id); setRowError(null);
    try {
      const out = await resyncStore(id);
      if (out.ok) { onResult(out.result); onChange(); }
      else setRowError(storeErrorText(t, out));
    } catch {
      setRowError(t("stores.actionFailed"));
    } finally {
      setBusy(null);
    }
  }
  async function doDelete(id: string) {
    if (busy) return;
    setBusy(id); setRowError(null);
    try {
      const out = await deleteStore(id);
      if (!out.ok) setRowError(storeErrorText(t, out));
    } catch {
      setRowError(t("stores.actionFailed"));
    } finally {
      setBusy(null);
      onChange();
      headingRef.current?.focus();
    }
  }

  return (
    <Card className="p-5">
      <h2 ref={headingRef} tabIndex={-1} className="font-medium mb-4">{t("stores.savedStores")}</h2>
      {rowError && <p role="alert" className="mb-3 text-sm text-neg">{rowError}</p>}
      <div className="space-y-2">
        {saved.map((s) => (
          <div key={s.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 border-t border-line pt-3 first:border-0 first:pt-0">
            <div className="min-w-0 flex-1 basis-52">
              <div className="text-sm font-medium flex items-center gap-2">
                <bdi className="truncate">{s.name}</bdi> <span className="shrink-0 text-xs text-dim">{platformLabel(t, s.platform)}</span>
              </div>
              <div className="text-xs text-dim">
                {t("stores.lastSynced")}: {s.lastSyncedAt ? <LocalTime iso={s.lastSyncedAt} time /> : t("stores.never")}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {s.hasCredentials && (
                <Button variant="ghost" className="text-xs py-1.5" onClick={() => doResync(s.id)} disabled={busy !== null} busy={busy === s.id} aria-label={`${t("stores.resync")}: ${s.name}`}>
                  {busy === s.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} {t("stores.resync")}
                </Button>
              )}
              <button onClick={() => doDelete(s.id)} disabled={busy !== null && busy !== s.id} aria-disabled={busy !== null || undefined} aria-busy={busy === s.id || undefined} title={t("stores.remove")} aria-label={`${t("stores.remove")}: ${s.name}`} className="rounded-lg p-1.5 text-dim hover:bg-surface-2 hover:text-neg disabled:opacity-50">
                {busy === s.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function AuditPanel({ audit }: { audit: ConnectResult["audit"] }) {
  const t = useT();
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-medium">{t("stores.audit")}</h2>
        {audit.source === "ai" ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-dim">{t("stores.conversionReadiness")}</span>
            <span className={`tnum text-lg font-semibold ${audit.score >= 75 ? "text-pos" : audit.score >= 55 ? "text-ink" : "text-neg"}`}>{audit.score}</span>
          </div>
        ) : (
          <Badge tone="default">{t(audit.source === "sample" ? "stores.auditSampleBadge" : "stores.auditNoneBadge")}</Badge>
        )}
      </div>
      {/* Sample and failed audits show a translated note, never a made up score or findings. */}
      <p className="text-sm text-dim mb-4">{audit.source === "ai" ? audit.summary : t(audit.source === "sample" ? "stores.auditSampleNote" : "stores.auditNoneNote")}</p>
      {audit.source === "ai" && <div className="space-y-2">
        {audit.findings.map((f, i) => (
          <div key={i} className="flex gap-3 items-start border-t border-line pt-3">
            <AlertTriangle className="h-4 w-4 mt-0.5 text-dim shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{f.area}</span>
                <Badge tone={sevTone[f.severity]}>{t(`sev.${f.severity}`)}</Badge>
              </div>
              <p className="text-xs text-dim mt-1">{f.finding}</p>
              <p className="text-xs text-forge mt-1 flex items-start gap-1"><ArrowRight aria-hidden="true" className="h-3.5 w-3.5 mt-px shrink-0 rtl:-scale-x-100" /><span>{f.recommendation}</span></p>
            </div>
          </div>
        ))}
      </div>}
    </Card>
  );
}

/** Rows shown at first and added by each "Show more". */
const ROWS_STEP = 25;

function ProductsPanel({ products, currency }: { products: AdapterProduct[]; currency: string }) {
  const t = useT();
  const [shown, setShown] = useState(ROWS_STEP);
  const listRef = useRef<HTMLDivElement>(null);
  function showMore() {
    const firstNew = shown;
    setShown(firstNew + ROWS_STEP);
    // The button can disappear, so move focus to the first added product.
    requestAnimationFrame(() => (listRef.current?.children[firstNew] as HTMLElement | undefined)?.focus());
  }
  return (
    <Card className="p-5">
      <h2 className="font-medium mb-4">{t("stores.syncedCatalog")}</h2>
      {products.length >= MAX_CATALOG_PRODUCTS && <p className="text-xs text-dim mb-3">{t("stores.catalogCap")}</p>}
      {products.length === 0 && <p className="text-sm text-dim">{t("stores.catalogEmpty")}</p>}
      <div ref={listRef} className="space-y-2">
        {products.slice(0, shown).map((p) => <ProductRow key={p.externalId} product={p} currency={currency} />)}
      </div>
      {products.length > shown && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="ghost" onClick={showMore}>{t("stores.showMore")}</Button>
          <span className="text-xs text-dim tnum">{t("stores.shownOf").replace("{shown}", String(shown)).replace("{total}", String(products.length))}</span>
        </div>
      )}
    </Card>
  );
}

function ProductRow({ product, currency }: { product: AdapterProduct; currency: string }) {
  const t = useT();
  const [channel, setChannel] = useState("meta");
  const [pending, start] = useTransition();
  const [copy, setCopy] = useState<{ title: string; description: string; bullets: string[]; sample: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  function optimize() {
    setFailed(false);
    start(async () => {
      try { setCopy(await optimizeProduct(product, channel)); } catch { setFailed(true); }
    });
  }
  return (
    <div tabIndex={-1} className="border-t border-line pt-3">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div dir="auto" className="text-sm font-medium truncate">{product.title}</div>
          <div dir="auto" className="text-xs text-dim truncate">{product.description}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tnum text-sm">{formatMoney(product.price, currency)}</span>
          <select value={channel} onChange={(e) => setChannel(e.target.value)} aria-label={t("creative.channel")} className="max-w-full rounded-lg bg-surface-2 border border-line text-xs px-2 py-1.5 outline-none">
            {CHANNELS.map((c) => <option key={c} value={c}>{codeLabel(t, "channel", c)}</option>)}
          </select>
          <Button variant="ghost" onClick={optimize} busy={pending} className="text-xs py-1.5">
            {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} {t("stores.optimize")}
          </Button>
        </div>
      </div>
      {failed && <p role="alert" className="mt-2 text-xs text-neg">{t("creative.generateFailed")}</p>}
      {copy && (
        <div className="mt-2 rounded-lg bg-surface-2 p-3 text-xs">
          {copy.sample ? (
            <>
              <Badge tone="default">{t("stores.copySampleBadge")}</Badge>
              <p className="text-dim mt-2">{t("stores.copySampleNote")}</p>
            </>
          ) : (
            <>
              <div className="font-medium text-forge">{copy.title}</div>
              <p className="text-dim mt-1">{copy.description}</p>
              <ul className="mt-2 grid sm:grid-cols-2 gap-1 text-dim">
                {copy.bullets.map((b, i) => <li key={i}>• {b}</li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
