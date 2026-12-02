"use client";

import { Card } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/client";

/** Shown instead of the plan and usage panel when they cannot be read. */
export function BillingUnavailable() {
  const t = useT();
  return (
    <div className="space-y-6 animate-fade-up">
      <h1 className="text-2xl font-semibold tracking-tight">{t("billing.title")}</h1>
      <Card>
        <p role="alert" className="text-sm text-neg">{t("billing.unavailable")}</p>
      </Card>
    </div>
  );
}
