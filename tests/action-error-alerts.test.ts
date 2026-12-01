import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("creative and orchestration screens catch rejected actions and show an alert", () => {
  const creative = src("components/creative/CreativeClient.tsx");
  assert.match(creative, /try \{\s*const c = await generateCreativeAction/);
  assert.match(creative, /role="alert"[^>]*>\{t\("creative.generateFailed"\)\}/);
  const orch = src("components/funnel/OrchestrationClient.tsx");
  assert.match(orch, /try \{ setResult\(await simulateFlowAction/);
  assert.match(orch, /try \{ setResult\(await generateLandingAction/);
  assert.match(orch, /role="alert"[^>]*>\{t\("orch.actionFailed"\)\}/);
  assert.match(orch, /role="alert"[^>]*>\{t\("creative.generateFailed"\)\}/);
  // No unguarded action call left inside a transition.
  assert.doesNotMatch(orch + creative, /start\(async \(\) => setResult\(await/);
});

test("action failure messages exist in every locale without dashes", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of ["creative.generateFailed", "orch.actionFailed"]) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k}`);
      if (locale === "en") assert.doesNotMatch(v, /[-–—]/);
    }
  }
});

test("campaign drafting and product optimization catch rejected actions", () => {
  const campaigns = src("components/campaigns/CampaignsClient.tsx");
  assert.match(campaigns, /try \{ setDraft\(await draftCampaignAction/);
  assert.match(campaigns, /draftError && <p role="alert"/);
  const stores = src("components/stores/StoresClient.tsx");
  assert.match(stores, /try \{ setCopy\(await optimizeProduct/);
  assert.match(stores, /failed && <p role="alert"/);
  assert.doesNotMatch(campaigns + stores, /=> set(Draft|Copy)\(await/);
});

test("store connect, resync and delete surface failures instead of crashing or ignoring them", () => {
  const stores = src("components/stores/StoresClient.tsx");
  assert.match(stores, /try \{\s*const out = await connectStore/);
  assert.match(stores, /try \{\s*const out = await resyncStore\(id\);[\s\S]*?else setRowError\(/);
  assert.match(stores, /try \{\s*const out = await deleteStore\(id\);\s*if \(!out\.ok\) setRowError\(/);
  assert.match(stores, /finally \{\s*setBusy\(null\)/);
  assert.match(stores, /rowError && <p role="alert"/);
  assert.doesNotMatch(stores, /^\s*await deleteStore\(id\);$/m);
});

test("agent runs and settings actions catch rejected calls", () => {
  const agents = src("components/agents/AgentsClient.tsx");
  assert.match(agents, /try \{\s*const r = await runAgentAction\(level\)/);
  assert.match(agents, /failed && <p role="alert"[^>]*>\{t\("agents.runFailed"\)\}/);
  const settings = src("components/settings/ApiBrandingClient.tsx");
  assert.match(settings, /try \{\s*const r = await generateKeyAction/);
  assert.match(settings, /try \{\s*const r = await saveBrandingAction/);
  assert.equal((settings.match(/t\("settings.actionFailed"\)/g) ?? []).length, 2);
});

test("new store, agent and settings failure messages exist in every locale without dashes", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of ["stores.actionFailed", "agents.runFailed", "settings.actionFailed"]) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k}`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${k}`);
    }
  }
});
