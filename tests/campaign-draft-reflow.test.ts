import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// At 320px the draft name field plus the Sample badge is wider than the card.
// The name column must be allowed to shrink and the badge to wrap, so the
// page never scrolls sideways after Draft with AI.

const src = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");

test("the draft name column can shrink below its content width", () => {
  assert.match(src, /flex-wrap gap-2">\s*<div className="min-w-0 max-w-full">\s*<div className="font-medium flex flex-wrap items-center gap-2">/);
});

test("the draft name input stays capped to its column", () => {
  assert.match(src, /className="min-w-0 w-56 max-w-full rounded-lg bg-surface-2/);
});
