import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Every app page slid in on load and anchors scrolled smoothly even when the
// visitor's system asks for reduced motion.

const css = readFileSync("app/globals.css", "utf8");

function reducedBlock(): string {
  const start = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(start > 0, "reduced motion media query present");
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  throw new Error("unclosed block");
}

test("reduced motion turns off the page slide in and smooth scrolling", () => {
  const block = reducedBlock();
  assert.match(block, /html \{ scroll-behavior: auto; \}/);
  assert.match(block, /\.animate-fade-up \{ animation: none; opacity: 1; transform: none; \}/);
  assert.ok(css.indexOf("html { scroll-behavior: smooth; }") < css.indexOf(block), "override comes after the default");
});

test("fade up content is never hidden before the animation", () => {
  // With the animation off, an element that also started at opacity 0 would
  // stay invisible. The keyframes alone set the start state.
  const cfg = readFileSync("tailwind.config.ts", "utf8");
  assert.match(cfg, /"fade-up": \{ "0%": \{ opacity: "0"/);
  for (const f of [
    "app/(app)/dashboard/page.tsx",
    "components/stores/StoresClient.tsx",
    "components/analytics/AnalyticsClient.tsx",
    "components/campaigns/CampaignsClient.tsx",
  ]) {
    const src = readFileSync(f, "utf8");
    assert.ok(src.includes("animate-fade-up"), `${f} uses fade up`);
    assert.doesNotMatch(src, /animate-fade-up[^"]*opacity-0|opacity-0[^"]*animate-fade-up/, `${f} hides content`);
  }
});

test("charts keep Recharts' reduced motion default", () => {
  for (const f of ["components/dashboard/PerformanceChart.tsx", "components/analytics/AnalyticsClient.tsx"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /isAnimationActive=\{?true/, `${f} forces chart animation`);
  }
});
