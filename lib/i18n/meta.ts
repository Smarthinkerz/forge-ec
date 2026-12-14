// Translated browser tab titles. Server only: reads the locale cookie.
import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { requestLocale } from "@/lib/i18n/server";

export const BRAND = "ForgeEC";

/** "<translated page name> · ForgeEC" in the viewer's language. */
export async function pageMetadata(key: string): Promise<Metadata> {
  const locale = await requestLocale();
  return { title: `${t(locale, key)} · ${BRAND}` };
}

/** Site title: "ForgeEC: <translated tagline>" without the tagline's final stop. */
export function siteTitle(tagline: string): string {
  return `${BRAND}: ${tagline.replace(/[.。]$/u, "")}`;
}
