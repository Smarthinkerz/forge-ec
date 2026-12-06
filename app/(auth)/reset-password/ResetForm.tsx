"use client";

import { useActionState } from "react";
import Link from "next/link";
import { updatePassword } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/Button";
import { t, type Locale } from "@/lib/i18n";
import { isAuthErrorCode } from "@/lib/auth-errors";

export function ResetForm({ hasSession, locale }: { hasSession: boolean; locale: Locale }) {
  const [state, formAction, pending] = useActionState(updatePassword, undefined);
  const expired = !hasSession || state?.code === "resetExpired";
  return (
    <div className="w-full max-w-sm">
      <h1 className="text-2xl font-semibold tracking-tight mb-1">{t(locale, "auth.resetTitle")}</h1>
      <p className="text-dim text-sm mb-8">{t(locale, "auth.resetSub")}</p>

      {expired ? (
        <>
          <p role="alert" className="mb-6 text-sm rounded-xl bg-neg/10 text-neg border border-neg/20 px-4 py-3">
            {state?.code === "resetExpired" ? t(locale, "auth.err.resetExpired") : t(locale, "auth.resetNoSession")}
          </p>
          <Link href="/forgot-password" className="text-sm text-forge hover:underline">{t(locale, "auth.requestNewLink")}</Link>
        </>
      ) : (
        <form action={formAction} className="space-y-3">
          <input name="password" type="password" required minLength={8} maxLength={256} placeholder={t(locale, "auth.newPassword")} autoComplete="new-password" className={input} />
          <input name="confirm" type="password" required minLength={8} maxLength={256} placeholder={t(locale, "auth.confirmPassword")} autoComplete="new-password" className={input} />
          {state?.error && <p role="alert" className="text-neg text-xs">{isAuthErrorCode(state.code) ? t(locale, `auth.err.${state.code}`) : state.error}</p>}
          <Button type="submit" className="w-full">{pending ? "…" : t(locale, "auth.savePassword")}</Button>
        </form>
      )}
    </div>
  );
}

const input = "w-full rounded-xl bg-surface-2 border border-line px-3 py-2.5 text-sm outline-none focus:border-forge";
