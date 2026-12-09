import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Recommendation lines used a fixed "→" character, which points away from the
// text in Arabic (right to left). They now use an icon mirrored for RTL.
const FILES = ["components/stores/StoresClient.tsx", "components/analytics/AnalyticsClient.tsx"];

test("recommendation lines use a direction aware arrow icon", () => {
  for (const f of FILES) {
    const src = readFileSync(f, "utf8");
    assert.doesNotMatch(src, />→ \{/, `${f} still starts a line with a fixed arrow`);
    assert.match(src, /<ArrowRight aria-hidden="true" className="[^"]*rtl:-scale-x-100"/, `${f} arrow is not mirrored for RTL`);
  }
});

test("the root layout sets dir so the rtl: variant applies", () => {
  assert.match(readFileSync("app/layout.tsx", "utf8"), /dir=\{dir\(locale\)\}/);
});
