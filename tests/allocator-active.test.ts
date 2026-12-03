import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allocationPool, type PoolCampaign } from "../lib/campaigns/allocate";
import { LOCALES, t } from "../lib/i18n";

// The smart budget split only covers campaigns that spend (active) and never
// adds daily budgets in different currencies. Pure functions, no network.
const c = (id: string, status: PoolCampaign["status"], currency = "USD", budget = 10, roas = 2, paused = status === "paused"): PoolCampaign => ({
  externalId: id, status, paused, draft: { name: id, budgetDaily: budget, currency }, result: { roas },
});

test("paused, draft and ended campaigns are left out of the split", () => {
  const pool = allocationPool([c("a", "active"), c("b", "paused"), c("d", "draft"), c("e", "ended")]);
  assert.equal(pool.currency, "USD");
  assert.deepEqual(pool.items.map((i) => i.id), ["a"]);
  assert.equal(pool.otherCurrencyCount, 0);
});

test("a campaign paused on screen but still marked active is left out", () => {
  assert.deepEqual(allocationPool([c("a", "active", "USD", 10, 2, true)]), { currency: null, items: [], otherCurrencyCount: 0 });
});

test("no active campaigns means no split", () => {
  assert.deepEqual(allocationPool([]), { currency: null, items: [], otherCurrencyCount: 0 });
  assert.equal(allocationPool([c("b", "paused"), c("e", "ended")]).currency, null);
});

test("budgets in different currencies are never added; the most used currency wins", () => {
  const pool = allocationPool([c("u1", "active", "USD"), c("o1", "active", "OMR", 40), c("o2", "active", "OMR", 25), c("o3", "paused", "OMR")]);
  assert.equal(pool.currency, "OMR");
  assert.deepEqual(pool.items.map((i) => [i.id, i.currentDaily]), [["o1", 40], ["o2", 25]]);
  assert.equal(pool.otherCurrencyCount, 1);
});

test("a currency tie goes to the newest campaign's currency", () => {
  const pool = allocationPool([c("new", "active", "AED"), c("old", "active", "SAR")]);
  assert.equal(pool.currency, "AED");
  assert.equal(pool.otherCurrencyCount, 1);
});

test("allocator copy exists in every locale without dash characters", () => {
  for (const key of ["campaigns.allocNote", "campaigns.allocActiveOnly", "campaigns.allocOtherCurrency"]) {
    for (const l of LOCALES) {
      const msg = t(l, key);
      assert.notEqual(msg, key, `${key} ${l}`);
      assert.doesNotMatch(msg, /[‐-―-]/, `${key} ${l}`);
    }
  }
  for (const l of LOCALES) {
    assert.match(t(l, "campaigns.allocOtherCurrency"), /\{currency\}/);
    assert.match(t(l, "campaigns.allocOtherCurrency"), /\{count\}/);
  }
});

test("the campaigns screen splits the active pool and formats amounts in its currency", () => {
  const src = readFileSync(new URL("../components/campaigns/CampaignsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /allocationPool\(campaigns\)/);
  assert.match(src, /allocateBudget\(total, pool\.items\)/);
  assert.match(src, /formatMoney\(a\.recommendedDaily, currency\)/);
  assert.doesNotMatch(src, /allocateBudget\(total, campaigns/);
});

test("two unsaved launches of the same draft get separate screen keys", () => {
  const src = readFileSync(new URL("../components/campaigns/CampaignsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /externalId: c\.dbId \?\? `local-\$\{\+\+localSeq\.current\}-\$\{c\.externalId\}`/);
});
