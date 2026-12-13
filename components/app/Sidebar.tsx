"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Store, Megaphone, Sparkles, BarChart3, Bot, Workflow, Settings } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const items = [
  { href: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
  { href: "/stores", key: "nav.stores", icon: Store },
  { href: "/campaigns", key: "nav.campaigns", icon: Megaphone },
  { href: "/creative", key: "nav.creative", icon: Sparkles },
  { href: "/analytics", key: "nav.analytics", icon: BarChart3 },
  { href: "/agents", key: "nav.agents", icon: Bot },
  { href: "/orchestration", key: "nav.orchestration", icon: Workflow },
  { href: "/settings", key: "nav.settings", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar({ labels }: { labels: Record<string, string> }) {
  const pathname = usePathname();
  return (
    <aside className="w-60 shrink-0 border-e border-line bg-surface min-h-screen sticky top-0 hidden md:flex flex-col">
      <Link href="/dashboard" className="flex items-center gap-2 px-5 h-16 border-b border-line">
        <span aria-hidden="true" className="grid place-items-center h-7 w-7 rounded-lg bg-forge text-on-forge font-bold text-sm">F</span>
        <span className="font-semibold tracking-tight">Forge<span className="text-forge">EC</span></span>
      </Link>
      <nav aria-label={labels["app.navLabel"]} className="p-3 flex flex-col gap-1">
        {items.map((it) => {
          const active = isActive(pathname, it.href);
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                active ? "bg-forge/12 text-forge" : "text-dim hover:bg-surface-2 hover:text-ink",
              )}>
              <it.icon aria-hidden="true" className="h-[18px] w-[18px]" /> {labels[it.key]}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

// Below md the sidebar is hidden, so phones get a scrollable tab strip under the header.
export function MobileNav({ labels }: { labels: Record<string, string> }) {
  const pathname = usePathname();
  return (
    <nav aria-label={labels["app.navLabel"]} className="md:hidden border-b border-line bg-surface">
      <ul className="flex gap-1 overflow-x-auto px-3 py-2">
        {items.map((it) => {
          const active = isActive(pathname, it.href);
          return (
            <li key={it.href} className="shrink-0">
              <Link href={it.href} aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors",
                  active ? "bg-forge/12 text-forge" : "text-dim hover:bg-surface-2 hover:text-ink",
                )}>
                <it.icon aria-hidden="true" className="h-4 w-4" /> {labels[it.key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
