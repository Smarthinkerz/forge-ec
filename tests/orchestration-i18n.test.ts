import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { FLOW_TEMPLATES, simulateFlow } from "../lib/funnel/flows";
import { personalize, type Segment } from "../lib/funnel/personalize";

// Flow templates, the onsite banner and the sample landing products are shown
// on the Orchestration screen; they must read in the viewer's language and
// carry no dash characters.
const LOCALES = ["en", "ar", "ja"] as const;
const SEGMENTS: Segment[] = ["new", "returning", "cart_abandoner", "vip"];

function keysUsed(): string[] {
  const keys: string[] = [];
  for (const f of FLOW_TEMPLATES) {
    keys.push(`orch.flowName.${f.id}`, `orch.flowTrigger.${f.id}`);
    for (const s of f.steps) if (s.kind !== "wait") keys.push(`orch.step.${s.key}`);
  }
  for (const s of SEGMENTS) for (const f of ["headline", "offer", "cta", "reasoning"]) keys.push(`orch.p.${s}.${f}`);
  for (const n of [1, 2]) keys.push(`orch.sampleProduct${n}.title`, `orch.sampleProduct${n}.desc`);
  return keys;
}

test("every message step has a translation key and the projection carries it", () => {
  for (const f of FLOW_TEMPLATES) {
    for (const s of f.steps) if (s.kind !== "wait") assert.ok(s.key, `${f.id} ${s.label} has no key`);
    const p = simulateFlow(f, 1000);
    const expected = f.steps.filter((s) => s.kind !== "wait").map((s) => s.key);
    assert.deepEqual(p.steps.map((s) => s.key), expected);
  }
});

test("flow, banner and sample product copy is translated in en, ar and ja", () => {
  for (const locale of LOCALES) {
    for (const k of keysUsed()) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k} missing`);
      if (locale !== "en") assert.notEqual(v, t("en", k), `${locale} ${k} untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${k} has a dash`);
    }
  }
});

test("english keys match the source templates and personalization rules", () => {
  for (const f of FLOW_TEMPLATES) {
    assert.equal(t("en", `orch.flowName.${f.id}`), f.name);
    assert.equal(t("en", `orch.flowTrigger.${f.id}`), f.trigger);
    for (const s of f.steps) if (s.key) assert.equal(t("en", `orch.step.${s.key}`), s.label);
  }
  for (const s of SEGMENTS) {
    const p = personalize(s);
    for (const f of ["headline", "offer", "cta", "reasoning"] as const) {
      assert.equal(t("en", `orch.p.${s}.${f}`), p[f]);
      assert.doesNotMatch(p[f], /[-–—]/);
    }
  }
});

test("the orchestration screen reads this copy from translations", () => {
  const src = readFileSync("components/funnel/OrchestrationClient.tsx", "utf8");
  assert.match(src, /t\(`orch\.flowName\.\$\{f\.id\}`\)/);
  assert.match(src, /t\(`orch\.flowTrigger\.\$\{result\.template\.id\}`\)/);
  assert.match(src, /s\.key \? t\(`orch\.step\.\$\{s\.key\}`\) : s\.label/);
  for (const f of ["headline", "offer", "cta", "reasoning"]) assert.match(src, new RegExp(`t\\(\`orch\\.p\\.\\$\\{p\\.segment\\}\\.${f}\`\\)`));
  assert.match(src, /t\("orch\.sampleProduct1\.title"\)/);
  assert.doesNotMatch(src, /Merino Wool Crew Sweater|\{p\.headline\}|\{f\.name\}/);
});
