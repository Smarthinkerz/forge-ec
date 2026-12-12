import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// At 360 to 390px the landing nav wrapped "Sign in" and "Start free" onto two
// lines in English and pushed the Japanese and Arabic button off screen.
const src = readFileSync(new URL("../app/(marketing)/page.tsx", import.meta.url), "utf8");

test("landing nav fits a phone: tighter gutter, wordmark and sign in hidden below sm", () => {
  assert.match(src, /px-4 sm:px-6 flex items-center justify-between gap-2/);
  assert.match(src, /className="sr-only sm:not-sr-only font-semibold tracking-tight">Forge/);
  assert.match(src, /<Link href="\/login" className="hidden sm:inline whitespace-nowrap/);
  assert.match(src, /<Button href="\/login\?plan=free" className="whitespace-nowrap">/);
});

test("nav arrow is decorative and mirrors in right to left", () => {
  assert.match(src, /<ArrowRight aria-hidden="true" className="hidden sm:block h-4 w-4 rtl:-scale-x-100" \/>/);
});

test("language switch labels never wrap", () => {
  const sw = readFileSync(new URL("../components/marketing/LangSwitch.tsx", import.meta.url), "utf8");
  assert.match(sw, /whitespace-nowrap rounded-full px-2 sm:px-2\.5/);
});
