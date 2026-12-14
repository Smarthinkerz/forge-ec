import { pageMetadata } from "@/lib/i18n/meta";
import { cookies } from "next/headers";
import { ForgotForm } from "./ForgotForm";
import { AuthShell } from "../AuthShell";
import { isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

export const generateMetadata = () => pageMetadata("meta.resetPassword");

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  const lc = (await cookies()).get("locale")?.value;
  const locale: Locale = isLocale(lc) ? lc : DEFAULT_LOCALE;
  return (
    <AuthShell locale={locale}>
      <ForgotForm expired={expired === "1"} locale={locale} />
    </AuthShell>
  );
}
