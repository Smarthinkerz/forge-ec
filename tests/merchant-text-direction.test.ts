import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isolate } from "../lib/utils/format";

// Merchant names (stores, campaigns, products) may be English inside the
// Arabic layout or Arabic inside the English one. Each is isolated so its
// punctuation and numbers keep their own direction.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("isolate wraps text in first strong isolate marks", () => {
  assert.equal(isolate("Summer Sale 2026!"), "⁨Summer Sale 2026!⁩");
  assert.equal(isolate(""), "⁨⁩");
});

test("store, campaign and dashboard names are isolated", () => {
  assert.match(read("components/stores/StoresClient.tsx"), /<bdi className="truncate">\{s\.name\}<\/bdi>/);
  const camp = read("components/campaigns/CampaignsClient.tsx");
  assert.match(camp, /<input dir="auto" value=\{draft\.name\}/);
  assert.match(camp, /<bdi className="[^"]*font-medium">\{c\.draft\.name\}<\/bdi>/);
  assert.match(camp, /<bdi className="truncate pe-4">\{a\.name\}<\/bdi>/);
  assert.match(read("app/(app)/dashboard/page.tsx"), /<bdi>\{c\.name\}<\/bdi>/);
  assert.match(read("components/agents/AgentsClient.tsx"), /<bdi className="text-xs text-dim">\{campaignLabel\(t, a\)\}<\/bdi>/);
});

test("creative studio product options isolate the product title", () => {
  assert.match(read("components/creative/CreativeClient.tsx"), /\{isolate\(p\.title\)\}/);
});
