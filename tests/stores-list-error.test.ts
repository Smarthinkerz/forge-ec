import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The connected stores list used to swallow load failures, so a database
// outage looked like "no stores". The action now throws on a database error
// and the screen shows a translated alert.
const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("listSavedStores reports database failures instead of returning an empty list", () => {
  const actions = src("app/(app)/stores/actions.ts");
  const body = actions.slice(actions.indexOf("export async function listSavedStores"), actions.indexOf("interface StoreRow"));
  assert.match(body, /const \{ data, error \} = await supabase/);
  assert.match(body, /if \(error\) throw new Error\(/);
  assert.match(body, /catch \{\s*throw new Error\(/);
  assert.doesNotMatch(body, /catch \{\s*return \[\];/);
});

test("the stores screen shows an alert when the list cannot load", () => {
  const client = src("components/stores/StoresClient.tsx");
  assert.doesNotMatch(client, /listSavedStores\(\)\.then\(setSaved\)\.catch\(\(\) => \{\}\)/);
  assert.match(client, /\.catch\(\(\) => setListFailed\(true\)\)/);
  assert.match(client, /listFailed && <p role="alert"[^>]*>\{t\("stores\.listFailed"\)\}/);
});

test("the list failure message exists in every locale without dashes", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    const v = t(locale, "stores.listFailed");
    assert.notEqual(v, "stores.listFailed", locale);
    if (locale === "en") assert.doesNotMatch(v, /[-–—]/);
  }
});
