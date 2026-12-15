"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/lib/i18n/client";
import { formatWhen } from "@/lib/utils/format";

/**
 * A date in the viewer's language and time zone. The server does not know the
 * browser's time zone, so the first render uses UTC on both sides (otherwise
 * React throws the server HTML away) and switches to local time after that.
 */
export function LocalTime({ iso, time = false }: { iso: string; time?: boolean }) {
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  return <time dateTime={iso}>{formatWhen(iso, locale, { time, timeZone: mounted ? undefined : "UTC" })}</time>;
}
