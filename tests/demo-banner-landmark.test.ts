import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// axe "region": the demo mode banner sat outside every landmark on all app
// pages, so screen reader users moving by landmark never reached it.

test("demo banner is a named complementary landmark", () => {
  const src = readFileSync("app/(app)/layout.tsx", "utf8");
  const i = src.indexOf('t(locale, "app.demoBanner")');
  assert.ok(i > 0);
  const tag = src.slice(src.lastIndexOf("<aside", i), i);
  assert.ok(src.lastIndexOf("<aside", i) > src.lastIndexOf("</header>", i), "banner after the header");
  assert.match(tag, /^<aside aria-label=\{t\(locale, "app\.demoWorkspace"\)\}/);
  assert.ok(src.slice(i).indexOf("</aside>") < src.slice(i).indexOf("<main"), "closed before main");
});
