import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Errors from unfinished live adapters reach the UI, so they follow the copy
// rules: no em or en dashes.
const FILES = ["lib/channels/real.ts", "lib/messaging/real.ts", "lib/creative/providers/image.ts", "lib/analytics-engine/ga4.ts", "lib/agents/rules.ts"];

test("adapter error messages and agent rationales contain no em or en dashes", () => {
  for (const f of FILES) {
    const strings = readFileSync(f, "utf8").match(/(["`])(?:\\.|(?!\1).)*\1/g) ?? [];
    for (const s of strings) assert.doesNotMatch(s, /[–—]/, `${f}: ${s}`);
  }
});
