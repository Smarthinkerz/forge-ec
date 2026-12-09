// The viewer's interface language on the server (server actions and pages),
// read from the locale cookie. Falls back to the default outside a request.
import { cookies } from "next/headers";
import { isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

export async function requestLocale(): Promise<Locale> {
  try {
    const lc = (await cookies()).get("locale")?.value;
    return isLocale(lc) ? lc : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}
