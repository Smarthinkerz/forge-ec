import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCALES, t } from "../lib/i18n";

// Settings buttons stayed clickable while their work ran (a double click on
// "Generate key" created two API keys), the new key and the branding result
// were not announced reliably, and "Copied" showed even when the browser
// refused to copy.

const api = () => readFileSync("components/settings/ApiBrandingClient.tsx", "utf8");

test("generate key and save branding pass their running state as busy", () => {
  const src = api();
  assert.ok(src.includes("<Button onClick={gen} busy={pending}>"));
  assert.ok(src.includes("<Button onClick={save} busy={pending}>"));
  const pw = readFileSync("components/settings/PasswordCard.tsx", "utf8");
  assert.ok(pw.includes('<Button type="submit" busy={pending}>'));
  assert.ok(pw.includes('<Button type="submit" variant="ghost" busy={pending}>'));
  assert.doesNotMatch(pw, /disabled=\{pending\}/);
});

test("a new key is announced through a mounted live region", () => {
  const src = api();
  assert.ok(src.includes('setAnnounce(t("a11y.keyReady"))'));
  assert.ok(src.includes("<LiveStatus message={announce} />"));
});

test("branding result uses a mounted status and errors use an alert", () => {
  const src = api();
  assert.ok(src.includes('<p role="status" aria-live="polite" className="text-xs text-dim">{status}</p>'));
  assert.doesNotMatch(src, /\{status && <p role="status"/);
  assert.ok(src.includes('{error && <p role="alert" className="text-xs text-neg">{error}</p>}'));
});

test("copy only reports success after the clipboard write resolves", () => {
  const src = api();
  assert.ok(src.includes("await navigator.clipboard.writeText(key);\n      setCopied(true);"));
  assert.doesNotMatch(src, /navigator\.clipboard\?\.writeText\(fresh\); setCopied\(true\)/);
});

test("key announcement is translated without dashes", () => {
  for (const loc of LOCALES) {
    const v = t(loc, "a11y.keyReady");
    assert.notEqual(v, "a11y.keyReady", `${loc} missing`);
    assert.doesNotMatch(v, /[-‐-―]/, `${loc} has a dash`);
    if (loc !== "en") assert.notEqual(v, t("en", "a11y.keyReady"), `${loc} not translated`);
  }
});
