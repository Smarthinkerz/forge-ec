import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { STORE_ERROR_CODES, storeErrorText, storeFail } from "../lib/stores/errors";

// Store action failures used to reach the screen as English only strings.
// They now carry a stable code the screen translates.

test("every store error code has a translation in every locale", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const code of STORE_ERROR_CODES) {
      const key = `stores.err.${code}`;
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale === "en") assert.doesNotMatch(v, /[-–—]/, key);
    }
  }
});

test("storeErrorText translates by code and keeps platform detail only where useful", () => {
  const ar = (k: string) => t("ar", k);
  assert.equal(storeErrorText(ar, storeFail("notFound", "Store not found.")), t("ar", "stores.err.notFound"));
  assert.equal(storeErrorText(ar, storeFail("connectionFailed", "Shopify returned 401")), `${t("ar", "stores.err.connectionFailed")} (Shopify returned 401)`);
  assert.equal(storeErrorText(ar, { error: "" }), t("ar", "stores.actionFailed"));
  assert.equal(storeErrorText(ar, { error: "legacy text" }), "legacy text");
  // An unknown code from an older server falls back to its text.
  assert.equal(storeErrorText(ar, { error: "x", code: "nope" as never }), "x");
});

test("store actions return a code with every failure and the screen translates it", () => {
  const actions = readFileSync(new URL("../app/(app)/stores/actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(actions, /return \{ ok: false, error:/);
  const client = readFileSync(new URL("../components/stores/StoresClient.tsx", import.meta.url), "utf8");
  assert.equal((client.match(/storeErrorText\(t, out\)/g) ?? []).length, 3);
  assert.doesNotMatch(client, /setError\(out\.error\)/);
});

test("resync tells a database error apart from a missing store", () => {
  const actions = readFileSync(new URL("../app/(app)/stores/actions.ts", import.meta.url), "utf8");
  const body = actions.slice(actions.indexOf("export async function resyncStore"), actions.indexOf("export async function deleteStore"));
  assert.match(body, /const \{ data: s, error \} = await supabase/);
  assert.match(body, /if \(error\) return storeFail\("loadFailed"/);
  assert.match(body, /\.maybeSingle\(\)/);
});

test("the client side error module imports no server code", () => {
  const src = readFileSync(new URL("../lib/stores/errors.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /from "@\/lib\/(authz|auth|supabase)/);
});
