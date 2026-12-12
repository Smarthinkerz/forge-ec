import Link from "next/link";
import type { ReactNode } from "react";
import { LangSwitch } from "@/components/marketing/LangSwitch";
import type { Locale } from "@/lib/i18n";

/** Centered single column layout shared by the password reset screens. */
export function AuthShell({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-8 relative">
      <div className="absolute top-5 end-5 z-10">
        <LangSwitch locale={locale} />
      </div>
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center gap-2 mb-10">
          <span className="grid place-items-center h-7 w-7 rounded-lg bg-forge text-on-forge font-bold text-sm">F</span>
          <span className="font-semibold tracking-tight">Forge<span className="text-forge">EC</span></span>
        </Link>
        {children}
      </div>
    </main>
  );
}
