import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { dir, t, isLocale, DEFAULT_LOCALE } from "@/lib/i18n";
import { requestLocale } from "@/lib/i18n/server";
import { siteTitle } from "@/lib/i18n/meta";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jb" });

// The tab title follows the viewer's language; pages override it with their own.
export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  return { ...baseMetadata, title: siteTitle(t(locale, "marketing.tagline")) };
}

const baseMetadata: Metadata = {
  description:
    "ForgeEC is an AI powered ecommerce growth operating system: campaign planning across ad channels, creative generation, attribution and agent driven budget recommendations. Built for global commerce, privacy first.",
  openGraph: { title: "ForgeEC", description: "The autonomous growth OS for global commerce.", type: "website" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const localeCookie = jar.get("locale")?.value;
  const locale = isLocale(localeCookie) ? localeCookie : DEFAULT_LOCALE;
  const theme = jar.get("theme")?.value === "light" ? "light" : "dark";

  return (
    <html lang={locale} dir={dir(locale)} className={`${inter.variable} ${mono.variable} ${theme === "light" ? "light" : ""}`}>
      <body>{children}</body>
    </html>
  );
}
