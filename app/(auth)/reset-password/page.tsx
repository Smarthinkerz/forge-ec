import { pageMetadata } from "@/lib/i18n/meta";
import { cookies } from "next/headers";
import { ResetForm } from "./ResetForm";
import { AuthShell } from "../AuthShell";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

export const generateMetadata = () => pageMetadata("meta.newPassword");
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const lc = (await cookies()).get("locale")?.value;
  const locale: Locale = isLocale(lc) ? lc : DEFAULT_LOCALE;
  // The reset link signs the user in through /auth/callback; without that
  // session there is nothing to update, so the page offers a new link.
  let hasSession = false;
  if (isSupabaseConfigured()) {
    try { hasSession = Boolean(await getUser()); } catch { hasSession = false; }
  }
  return (
    <AuthShell locale={locale}>
      <ResetForm hasSession={hasSession} locale={locale} />
    </AuthShell>
  );
}
