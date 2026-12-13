import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Error messages used Tailwind's fixed text-red-400 (about 2.8:1 on the light
// theme surfaces) instead of the theme aware text-neg token. They only show on
// failure, so page scans with no errors never caught them.

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

test("no component uses fixed Tailwind palette colors for text, borders or backgrounds", () => {
  const bad: string[] = [];
  for (const f of [...files("components"), ...files("app")]) {
    const src = readFileSync(f, "utf8");
    const m = src.match(/\b(?:text|bg|border)-(?:red|green|emerald|amber|yellow|sky|blue|orange|rose)-\d{2,3}\b/g);
    if (m) bad.push(`${f}: ${m.join(", ")}`);
  }
  assert.deepEqual(bad, []);
});

test("error alerts use the theme aware negative token", () => {
  for (const f of ["components/campaigns/CampaignsClient.tsx", "components/creative/CreativeClient.tsx", "components/funnel/OrchestrationClient.tsx", "components/stores/StoresClient.tsx", "components/settings/ApiBrandingClient.tsx"]) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/<p[^>]*role="alert"[^>]*>/g)) assert.match(m[0], /text-neg/, `${f}: ${m[0]}`);
  }
});

test("the negative token is darker in the light theme", () => {
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css.slice(css.indexOf(".light")), /--red: 153 27 27;/);
});
