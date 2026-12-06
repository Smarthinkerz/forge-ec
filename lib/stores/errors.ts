// Stable codes for store action failures, so the screen can show them in the
// member's language. The English `error` text stays for API compatibility;
// codes marked with detail keep the adapter's own message next to the
// translated sentence because it names the platform's reason.

export const STORE_ERROR_CODES = [
  "invalid", "signedOut", "role", "credentialsMissing", "connectionFailed",
  "databaseOff", "notFound", "loadFailed", "noCredentials", "syncFailed", "syncSaveFailed",
  "rateLimited",
] as const;
export type StoreErrorCode = (typeof STORE_ERROR_CODES)[number];

/** Codes whose English `error` carries the platform's own message. */
export const STORE_ERROR_WITH_DETAIL: ReadonlySet<StoreErrorCode> = new Set(["connectionFailed", "syncFailed"]);

export type StoreFailure = { ok: false; error: string; code: StoreErrorCode };

export function storeFail(code: StoreErrorCode, error: string): StoreFailure {
  return { ok: false, error, code };
}

/** Text to show for a failed store action in the member's language. */
export function storeErrorText(
  t: (key: string) => string,
  out: { error?: string; code?: StoreErrorCode },
  fallbackKey = "stores.actionFailed",
): string {
  if (out.code && (STORE_ERROR_CODES as readonly string[]).includes(out.code)) {
    const text = t(`stores.err.${out.code}`);
    return STORE_ERROR_WITH_DETAIL.has(out.code) && out.error ? `${text} (${out.error})` : text;
  }
  return out.error || t(fallbackKey);
}
