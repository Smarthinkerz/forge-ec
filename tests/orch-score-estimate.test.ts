import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The landing variant score comes from the same rule of thumb as the creative
// card, so the Orchestration panel must call it an estimate and show the note.
test("orch score label says estimate in en, ar, ja without dashes", () => {
  assert.match(t("en", "orch.score"), /estimated/i);
  assert.match(t("ar", "orch.score"), /التقديرية/);
  assert.match(t("ja", "orch.score"), /推定/);
  for (const l of ["en", "ar", "ja"] as const) assert.doesNotMatch(t(l, "orch.score"), /[-–—]/);
});

test("orchestration landing panel shows the score note for real variants", () => {
  const src = readFileSync(new URL("../components/funnel/OrchestrationClient.tsx", import.meta.url), "utf8");
  assert.match(src, /t\("creative\.scoreNote"\)/);
});
