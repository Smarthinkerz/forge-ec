import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The agent engine is a pure function run on demand. It never changes a
// campaign, a budget or an ad account, so the copy must not say it monitors
// around the clock or that actions were applied.
const LOCALES = ["en", "ar", "ja"] as const;
const KEYS = ["agents.subtitle", "agents.notExecuted", "agents.levelSupervisedDesc", "agents.levelAutonomousDesc", "agents.applied", "landing.feat2Desc"];

test("agent copy exists in every locale", () => {
  for (const l of LOCALES) for (const k of KEYS) assert.notEqual(t(l, k), k, `${l} ${k}`);
});

test("agent copy claims no round the clock monitoring or automatic execution", () => {
  for (const l of LOCALES) {
    for (const k of KEYS) {
      const v = t(l, k);
      assert.doesNotMatch(v, /24\/7|24時間|على مدار الساعة/, `${l} ${k}`);
      assert.doesNotMatch(v, /auto.?appl|自動適用|يطبّق/i, `${l} ${k}`);
    }
  }
  assert.doesNotMatch(t("en", "agents.applied"), /^Applied$/);
  assert.match(t("en", "agents.notExecuted"), /does not change your ad accounts/);
});

test("english agent copy uses no dash characters", () => {
  for (const k of KEYS) assert.doesNotMatch(t("en", k), /[-–—]/, k);
});

test("the agents screen shows the not executed note", () => {
  const src = readFileSync(new URL("../components/agents/AgentsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /\{t\("agents\.notExecuted"\)\}/);
});
