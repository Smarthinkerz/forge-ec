import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SETTINGS_ERROR_CODES, settingsErrorText } from "../lib/settings/errors";
import { t } from "../lib/i18n";
import { DENY_ROLE, DENY_SIGNED_OUT } from "../lib/authz";
import { BRANDING_INVALID, BRANDING_SAVE_FAILED, KEY_SAVE_FAILED } from "../lib/validation/actions";

test("every settings error code is translated in en, ar and ja", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const code of SETTINGS_ERROR_CODES) {
      const key = `settings.err.${code}`;
      assert.notEqual(t(locale, key), key, `${locale} ${key}`);
    }
  }
});

test("English translations match the English error text kept for compatibility", () => {
  const english: Record<string, string> = {
    signedOut: DENY_SIGNED_OUT, role: DENY_ROLE, brandingInvalid: BRANDING_INVALID,
    brandingSaveFailed: BRANDING_SAVE_FAILED, keySaveFailed: KEY_SAVE_FAILED,
  };
  for (const code of SETTINGS_ERROR_CODES) assert.equal(t("en", `settings.err.${code}`), english[code], code);
});

test("a coded failure shows in the member's language", () => {
  const ar = (k: string) => t("ar", k);
  assert.equal(settingsErrorText(ar, { error: KEY_SAVE_FAILED, code: "keySaveFailed" }), t("ar", "settings.err.keySaveFailed"));
  assert.notEqual(settingsErrorText(ar, { error: DENY_ROLE, code: "role" }), DENY_ROLE);
});

test("uncoded or unknown failures fall back to the text, then the generic message", () => {
  const ja = (k: string) => t("ja", k);
  assert.equal(settingsErrorText(ja, { error: "plain" }), "plain");
  assert.equal(settingsErrorText(ja, { error: "", code: "nope" as never }), t("ja", "settings.actionFailed"));
});

test("the settings screen translates errors and the helper stays client safe", () => {
  const client = readFileSync(new URL("../components/settings/ApiBrandingClient.tsx", import.meta.url), "utf8");
  assert.match(client, /setKeyError\(r\.error \? settingsErrorText\(t, r\) : null\)/);
  assert.match(client, /if \(r\.error\) setError\(settingsErrorText\(t, r\)\);/);
  const helper = readFileSync(new URL("../lib/settings/errors.ts", import.meta.url), "utf8");
  assert.doesNotMatch(helper, /^import /m);
});
