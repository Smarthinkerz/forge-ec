// Stable codes for settings action failures, so the screen can show them in
// the member's language. The English `error` text stays for compatibility.
// No server imports: the settings screen (a client component) uses this file.

export const SETTINGS_ERROR_CODES = ["signedOut", "role", "brandingInvalid", "brandingSaveFailed", "keySaveFailed"] as const;
export type SettingsErrorCode = (typeof SETTINGS_ERROR_CODES)[number];

/** Text to show for a failed settings action in the member's language. */
export function settingsErrorText(t: (key: string) => string, out: { error?: string; code?: SettingsErrorCode }): string {
  if (out.code && (SETTINGS_ERROR_CODES as readonly string[]).includes(out.code)) return t(`settings.err.${out.code}`);
  return out.error || t("settings.actionFailed");
}
