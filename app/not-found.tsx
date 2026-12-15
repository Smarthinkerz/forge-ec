import Link from "next/link";
import { t } from "@/lib/i18n";
import { requestLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/i18n/meta";

export const generateMetadata = () => pageMetadata("notFound.title");

export default async function NotFound() {
  const locale = await requestLocale();
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-md text-center">
        <p aria-hidden="true" className="font-mono text-sm text-dim">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{t(locale, "notFound.title")}</h1>
        <p className="mt-3 text-dim">{t(locale, "notFound.body")}</p>
        <div className="mt-6">
          <Link href="/" className="inline-block rounded-lg bg-forge px-4 py-2 text-sm font-medium text-on-forge">
            {t(locale, "error.home")}
          </Link>
        </div>
      </div>
    </main>
  );
}
