"use client";

import { useActionState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/client";
import { isAuthErrorCode } from "@/lib/auth-errors";
import { changePasswordAction } from "@/app/(app)/settings/password-actions";
import { Lock, Loader2 } from "lucide-react";

export function PasswordCard() {
  const t = useT();
  const [state, formAction, pending] = useActionState(changePasswordAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.saved) formRef.current?.reset(); }, [state]);

  return (
    <Card className="p-5">
      <h2 className="font-medium flex items-center gap-2 mb-1"><Lock className="h-4 w-4 text-forge" /> {t("settings.passwordTitle")}</h2>
      <p className="text-xs text-dim mb-3">{t("settings.passwordSub")}</p>
      <form ref={formRef} action={formAction} className="space-y-3 max-w-sm">
        <label className="block text-xs text-dim">{t("settings.currentPassword")}
          <input name="current" type="password" required maxLength={256} autoComplete="current-password" className={input} />
        </label>
        <label className="block text-xs text-dim">{t("auth.newPassword")}
          <input name="password" type="password" required minLength={8} maxLength={256} autoComplete="new-password" className={input} />
        </label>
        <label className="block text-xs text-dim">{t("auth.confirmPassword")}
          <input name="confirm" type="password" required minLength={8} maxLength={256} autoComplete="new-password" className={input} />
        </label>
        {state?.error && <p role="alert" className="text-neg text-xs">{isAuthErrorCode(state.code) ? t(`auth.err.${state.code}`) : t("settings.actionFailed")}</p>}
        {state?.saved && <p role="status" className="text-pos text-xs">{t("settings.passwordSaved")}</p>}
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {t("auth.savePassword")}</Button>
      </form>
    </Card>
  );
}

const input = "block mt-1 w-full rounded-lg bg-surface-2 border border-line px-3 py-2 text-sm outline-none focus:border-forge";
