import { test } from "node:test";
import assert from "node:assert/strict";
import { generateInsights, insightText, type InsightField } from "../lib/analytics-engine/insights";
import { t } from "../lib/i18n";

const SAMPLE = [
  { channel: "meta", spend: 1000, revenue: 2000, conversions: 10, clicks: 2000, prevRevenue: 3000, prevSpend: 1000, days: 14 },
  { channel: "google", spend: 1000, revenue: 6000, conversions: 100, clicks: 1500, prevRevenue: 5000, prevSpend: 1000, days: 14 },
];
const FIELDS: InsightField[] = ["title", "detail", "reasoning", "action"];
const KINDS = ["roasUp", "roasDown", "lowCvr", "scale"];

test("every insight kind has all four fields in en, ar and ja", () => {
  for (const loc of ["en", "ar", "ja"] as const) for (const k of KINDS) for (const f of FIELDS) {
    const key = `insight.${k}.${f}`;
    assert.notEqual(t(loc, key), key, `${loc} ${key}`);
    if (loc !== "en") assert.notEqual(t(loc, key), t("en", key), `${loc} ${key} is untranslated`);
  }
});

test("insights render in the viewer's language with values and channel name filled in", () => {
  const ins = generateInsights(SAMPLE);
  const down = ins.find((i) => i.kind === "roasDown")!;
  assert.deepEqual(down.vars, { pct: "33", roas: "2.0", prev: "3.0" });
  const ar = (k: string) => t("ar", k);
  const title = insightText(ar, down, "title");
  assert.match(title, /33%/);
  assert.ok(title.startsWith(t("ar", "channel.meta")), title);
  assert.match(insightText(ar, down, "detail"), /2\.0x.*3\.0x/);
  const ja = (k: string) => t("ja", k);
  for (const i of ins) for (const f of FIELDS) assert.doesNotMatch(insightText(ja, i, f), /\{\w+\}/);
  const en = (k: string) => t("en", k);
  assert.equal(insightText(en, down, "title"), "Meta: ROAS down 33%".replace("Meta", t("en", "channel.meta")));
});

test("unknown channels keep their code and a missing key falls back to the English field", () => {
  const [ins] = generateInsights([{ channel: "snapchat_x", spend: 100, revenue: 100, conversions: 1, clicks: 500, prevRevenue: 200, prevSpend: 100, days: 14 }]);
  assert.ok(insightText((k) => t("ja", k), ins, "title").startsWith("snapchat_x"));
  assert.equal(insightText((k) => k, ins, "action"), ins.action);
});

test("insight copy has no dash characters in any language", () => {
  const ins = generateInsights(SAMPLE.concat([{ channel: "tiktok", spend: 100, revenue: 150, conversions: 1, clicks: 500, prevRevenue: 100, prevSpend: 100, days: 14 }]));
  assert.deepEqual(new Set(ins.map((i) => i.kind)), new Set(KINDS));
  for (const loc of ["en", "ar", "ja"] as const) for (const i of ins) for (const f of FIELDS) {
    assert.doesNotMatch(insightText((k) => t(loc, k), i, f), /[-‐-―]/, `${loc} ${i.kind} ${f}`);
    assert.doesNotMatch(i[f], /[‐-―]|\w-\w|\//, `english ${i.kind} ${f}`);
  }
});
