import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// White text on the forge orange is 2.84:1 (dark theme) and 3.56:1 (light),
// below the WCAG AA 4.5:1 minimum. Text on forge uses the on-forge token.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const channels = (css: string, name: string) => {
  const m = css.match(new RegExp(`--${name}: (\\d+) (\\d+) (\\d+);`));
  assert.ok(m, name);
  return [m[1], m[2], m[3]].map(Number);
};
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("on-forge text meets 4.5:1 on forge and forge-bright in both themes", () => {
  const css = read("app/globals.css");
  const [dark, light] = css.split(".light {");
  for (const block of [dark, light]) {
    const on = channels(block, "on-forge");
    assert.ok(ratio(on, channels(block, "forge")) >= 4.5);
    assert.ok(ratio(on, channels(block, "forge-bright")) >= 4.5);
  }
  assert.match(read("tailwind.config.ts"), /"on-forge": c\("--on-forge"\)/);
});

test("no white text on forge backgrounds outside checkout", () => {
  for (const f of [
    "components/ui/Button.tsx", "components/funnel/OrchestrationClient.tsx", "components/app/Sidebar.tsx",
    "components/marketing/LangSwitch.tsx", "app/(marketing)/page.tsx", "app/(auth)/AuthShell.tsx", "app/(auth)/login/AuthForm.tsx",
  ]) {
    const src = read(f);
    assert.doesNotMatch(src, /bg-forge (?:[\w.-]+ )*text-white/, f);
    assert.match(src, /text-on-forge/, f);
  }
});

test("branding preview picks a readable text color for the chosen accent", async () => {
  const { readableTextOn } = await import("../lib/utils/format");
  assert.equal(readableTextOn("#ff6b2c"), "#0b0e14");
  assert.equal(readableTextOn("#1d4ed8"), "#ffffff");
  assert.equal(readableTextOn("#fff"), "#0b0e14");
  assert.equal(readableTextOn("#000000"), "#ffffff");
  assert.equal(readableTextOn("not a color"), "#0b0e14");
  const src = read("components/settings/ApiBrandingClient.tsx");
  assert.doesNotMatch(src, /text-white/);
  assert.equal(src.match(/color: readableTextOn\(accent\)/g)?.length, 2);
});
