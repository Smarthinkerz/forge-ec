import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The sidebar is hidden below md, which left phones with no way to move between app pages.
const sidebar = readFileSync(new URL("../components/app/Sidebar.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/(app)/layout.tsx", import.meta.url), "utf8");

test("app layout renders a phone navigation under the header", () => {
  assert.match(layout, /import \{ Sidebar, MobileNav \} from "@\/components\/app\/Sidebar"/);
  assert.match(layout, /<\/header>\s*<MobileNav labels=\{labels\} \/>/);
  assert.match(layout, /"app\.navLabel"\]/);
});

test("phone navigation only shows below md and scrolls inside itself", () => {
  assert.match(sidebar, /export function MobileNav/);
  assert.match(sidebar, /className="md:hidden border-b border-line bg-surface"/);
  assert.match(sidebar, /<ul className="flex gap-1 overflow-x-auto px-3 py-2">/);
  assert.match(sidebar, /whitespace-nowrap rounded-full/);
});

test("both navigations are named and mark the current page", () => {
  assert.equal((sidebar.match(/aria-label=\{labels\["app\.navLabel"\]\}/g) ?? []).length, 2);
  assert.equal((sidebar.match(/aria-current=\{active \? "page" : undefined\}/g) ?? []).length, 2);
  assert.equal((sidebar.match(/<it\.icon aria-hidden="true"/g) ?? []).length, 2);
});

test("navigation label is translated", () => {
  assert.equal(t("en", "app.navLabel"), "Main navigation");
  assert.notEqual(t("ar", "app.navLabel"), "Main navigation");
  assert.notEqual(t("ja", "app.navLabel"), "Main navigation");
});
