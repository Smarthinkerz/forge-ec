"use client";

import { startTransition, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { t, isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

// An error boundary gets no props from the server, so the language comes from
// the <html lang> the root layout already rendered.
const subscribe = () => () => {};
const pageLocale = (): Locale => {
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : DEFAULT_LOCALE;
};

/**
 * Translated error screen with a retry. It never shows the error message; only
 * the digest, which matches the entry in the server log.
 */
export function ErrorScreen({ error, reset, full = false }: { error: Error & { digest?: string }; reset: () => void; full?: boolean }) {
  const router = useRouter();
  const locale = useSyncExternalStore(subscribe, pageLocale, () => DEFAULT_LOCALE);
  useEffect(() => { console.error(error); }, [error]);

  // reset() alone renders the same failed server result again, so ask the
  // server for a fresh one in the same transition.
  const retry = () => startTransition(() => { router.refresh(); reset(); });

  const body = (
    <div className="w-full max-w-md text-center">
      <div role="alert">
        <h1 className="text-2xl font-semibold tracking-tight">{t(locale, "error.title")}</h1>
        <p className="mt-3 text-dim">{t(locale, "error.body")}</p>
      </div>
      {error.digest && (
        <p className="mt-3 text-sm text-dim">
          {t(locale, "error.reference")} <bdi className="font-mono">{error.digest}</bdi>
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={retry} className="rounded-lg bg-forge px-4 py-2 text-sm font-medium text-on-forge">
          {t(locale, "error.retry")}
        </button>
        {/* A full page load on purpose: it drops the failed client state. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-surface-2">
          {t(locale, "error.home")}
        </a>
      </div>
    </div>
  );
  return full
    ? <main className="min-h-screen grid place-items-center p-6">{body}</main>
    : <div className="grid min-h-[60vh] place-items-center">{body}</div>;
}
