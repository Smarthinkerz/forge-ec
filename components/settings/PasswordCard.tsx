"use client";

import { useActionState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/client";
import { isAuthErrorCode } from "@/lib/auth-errors";
import { changePasswordAction } from "@/app/(app)/settings/password-actions";
import { signOutOthersAction } from "@/app/(app)/settings/session-actions";
import { Lock, Loader2, MonitorSmartphone } from "lucide-react";

export function PasswordCard() {
  const t = useT();
  const [state, formAction, pending] = useActionState(changePasswordAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.saved) formRef.current?.reset(); }, [state]);

  return (
    <Card className="p-5">
      <h2 className="font-medium flex items-center gap-2 mb-1"><Lock aria-hidden="true" className="h-4 w-4 text-forge" /> {t("settings.passwordTitle")}</h2>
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
        {state?.saved && <p role="status" className="text-pos text-xs">{t(state.othersKept ? "settings.passwordSavedOthersKept" : "settings.passwordSaved")}</p>}
        <Button type="submit" busy={pending}>{pending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null} {t("auth.savePassword")}</Button>
      </form>
      <OtherSessions />
    </Card>
  );
}

function OtherSessions() {
  const t = useT();
  const [state, formAction, pending] = useActionState(signOutOthersAction, undefined);
  return (
    <form action={formAction} className="mt-6 pt-5 border-t border-line max-w-sm space-y-2">
      <h3 className="text-sm font-medium flex items-center gap-2"><MonitorSmartphone aria-hidden="true" className="h-4 w-4 text-forge" /> {t("settings.sessionsTitle")}</h3>
      <p className="text-xs text-dim">{t("settings.sessionsSub")}</p>
      {state?.code && <p role="alert" className="text-neg text-xs">{t(`settings.sessionsErr.${state.code}`)}</p>}
      {state?.ok && <p role="status" className="text-pos text-xs">{t("settings.sessionsDone")}</p>}
      <Button type="submit" variant="ghost" busy={pending}>{pending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null} {t("settings.sessionsButton")}</Button>
    </form>
  );
}

const input = "block mt-1 w-full rounded-lg bg-surface-2 border border-line px-3 py-2 text-sm outline-none focus:border-forge";
