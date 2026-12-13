import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// In the light theme the orange (234 88 12) was 3.3 to 3.6:1 as text on the
// light surfaces (wordmark, active nav link, demo banner, highlights).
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
const mix = (fg: number[], bg: number[], a: number) => fg.map((f, i) => Math.round(f * a + bg[i] * (1 - a)));

const [, light] = read("app/globals.css").split(".light {");

test("light theme orange text meets 4.5:1 on every light surface and tint", () => {
  const forge = channels(light, "forge");
  for (const name of ["bg", "surface", "surface-2"]) {
    assert.ok(ratio(forge, channels(light, name)) >= 4.5, name);
  }
  // Active nav link (forge/12 on surface) and demo banner (forge/10 on bg).
  assert.ok(ratio(forge, mix(forge, channels(light, "surface"), 0.12)) >= 4.5);
  assert.ok(ratio(forge, mix(forge, channels(light, "bg"), 0.1)) >= 4.5);
});

test("light theme status colors meet 4.5:1 as text on surfaces and their tints", () => {
  for (const name of ["cyan", "green", "red"]) {
    const c = channels(light, name);
    for (const bg of ["bg", "surface", "surface-2"]) assert.ok(ratio(c, channels(light, bg)) >= 4.5, `${name} on ${bg}`);
    assert.ok(ratio(c, mix(c, channels(light, "surface"), 0.15)) >= 4.5, `${name} on its tint`);
    assert.ok(ratio(c, mix(c, channels(light, "bg"), 0.2)) >= 4.5, `${name} on its tint over bg`);
  }
});

test("light theme uses white text on the darker orange", () => {
  assert.deepEqual(channels(light, "on-forge"), [255, 255, 255]);
});

test("login tagline is readable over the orange glow", () => {
  assert.match(read("app/(auth)/login/page.tsx"), /<p className="text-sm text-ink\/80 mt-5">/);
});
