import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Sidebar, MobileNav } from "@/components/app/Sidebar";
import { Controls } from "@/components/app/Controls";
import { LocaleProvider } from "@/lib/i18n/client";
import { t, isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";
import { getOrgContext, getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const NAV_KEYS = ["nav.dashboard", "nav.stores", "nav.campaigns", "nav.creative", "nav.analytics", "nav.agents", "nav.orchestration", "nav.settings", "app.navLabel"];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const lc = jar.get("locale")?.value;
  const locale: Locale = isLocale(lc) ? lc : DEFAULT_LOCALE;
  const labels = Object.fromEntries(NAV_KEYS.map((k) => [k, t(locale, k)]));

  // With accounts enabled, app pages are for signed in users only. Demo mode stays open.
  if (isSupabaseConfigured() && !(await getUser())) redirect("/login");

  const org = await getOrgContext();
  const orgLabel = org?.orgName ?? t(locale, isSupabaseConfigured() ? "app.defaultWorkspace" : "app.demoWorkspace");

  return (
    <LocaleProvider locale={locale}>
      {/* First Tab stop: jump past the sidebar and header to the page content. */}
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:shadow">
        {t(locale, "a11y.skipToMain")}
      </a>
      <div className="flex">
        <Sidebar labels={labels} />
        <div className="flex-1 min-w-0">
          <header className="h-16 border-b border-line bg-surface/70 backdrop-blur sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              {/* On phones the workspace name gets the room: the label hides and the name truncates to one line. */}
              <span className="hidden sm:inline shrink-0 whitespace-nowrap text-dim">{t(locale, "app.workspace")}</span>
              <span className="min-w-0 truncate whitespace-nowrap font-medium" title={orgLabel}>{orgLabel}</span>
              {org && <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-2 px-2 py-0.5 text-xs text-dim">{t(locale, `role.${org.role}`)}</span>}
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <Controls locale={locale} />
              {isSupabaseConfigured() ? (
                <form action={signOut}>
                  <button type="submit" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-dim hover:text-ink hover:bg-surface-2 transition-colors">
                    <LogOut aria-hidden="true" className="h-4 w-4" />
                    <span className="sr-only sm:not-sr-only">{t(locale, "app.signOut")}</span>
                  </button>
                </form>
              ) : (
                <span aria-hidden="true" className="h-8 w-8 rounded-full bg-surface-2 grid place-items-center text-xs text-dim">D</span>
              )}
            </div>
          </header>
          <MobileNav labels={labels} />
          {!isSupabaseConfigured() && (
            // A named landmark, so screen reader users moving by region do not skip it.
            <aside aria-label={t(locale, "app.demoWorkspace")} className="bg-forge/10 text-forge text-sm px-4 sm:px-6 py-2 border-b border-forge/20">
              {t(locale, "app.demoBanner")}
            </aside>
          )}
          <main id="main" tabIndex={-1} className="p-6">{children}</main>
        </div>
      </div>
    </LocaleProvider>
  );
}
