"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/Button";
import { t, type Locale } from "@/lib/i18n";
import { isAuthErrorCode } from "@/lib/auth-errors";

export function ForgotForm({ expired, locale }: { expired?: boolean; locale: Locale }) {
  const [state, formAction, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <div className="w-full max-w-sm">
      <h1 className="text-2xl font-semibold tracking-tight mb-1">{t(locale, "auth.forgotTitle")}</h1>
      <p className="text-dim text-sm mb-8">{t(locale, "auth.forgotSub")}</p>

      {expired && !state?.sent && (
        <p role="alert" className="mb-6 text-sm rounded-xl bg-neg/10 text-neg border border-neg/20 px-4 py-3">
          {t(locale, "auth.resetLinkExpired")}
        </p>
      )}

      {state?.sent ? (
        <p role="status" className="mb-6 text-sm rounded-xl bg-cyan/10 text-cyan border border-cyan/20 px-4 py-3">
          {t(locale, "auth.resetSent")}
        </p>
      ) : (
        <form action={formAction} className="space-y-3">
          <input name="email" type="email" required maxLength={254} placeholder={t(locale, "auth.email")} autoComplete="email" className={input} />
          {state?.error && <p role="alert" className="text-neg text-xs">{isAuthErrorCode(state.code) ? t(locale, `auth.err.${state.code}`) : state.error}</p>}
          <Button type="submit" className="w-full">{pending ? "…" : t(locale, "auth.sendLink")}</Button>
        </form>
      )}

      <Link href="/login" className="inline-block mt-6 text-sm text-dim hover:text-ink transition-colors">
        {t(locale, "auth.backToSignIn")}
      </Link>
    </div>
  );
}

const input = "w-full rounded-xl bg-surface-2 border border-line px-3 py-2.5 text-sm outline-none focus:border-forge";
