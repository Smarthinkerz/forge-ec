import "./react-global";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { formatAxisMoney, formatCount, formatWhen } from "../lib/utils/format";
import { LocalTime } from "../components/ui/LocalTime";
import { LocaleProvider } from "../lib/i18n/client";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("axis labels stay distinct for a small store", () => {
  const ticks = [0, 350, 700, 1050, 1400].map(formatAxisMoney);
  assert.deepEqual(ticks, ["$0", "$350", "$700", "$1.1K", "$1.4K"]);
  assert.equal(formatAxisMoney(24000), "$24K");
});

test("dates follow the screen language with the digits the app uses", () => {
  const iso = "2026-12-14T21:30:00Z";
  assert.equal(formatWhen(iso, "en", { timeZone: "UTC" }), "Dec 14, 2026");
  for (const l of ["ar", "ja"]) {
    const s = formatWhen(iso, l, { timeZone: "UTC" });
    assert.match(s, /2026/, l);
    assert.doesNotMatch(s, /[\u0660-\u0669]/, l);
  }
  assert.match(formatWhen(iso, "en", { time: true, timeZone: "Asia/Muscat" }), /Dec 15, 2026.*1:30/);
  assert.equal(formatWhen("not a date", "en"), "");
  assert.equal(formatCount(12345), "12,345");
});

test("the server renders a date in UTC, so the browser's first render matches", () => {
  const html = renderToString(createElement(LocaleProvider, { locale: "en" } as React.ComponentProps<typeof LocaleProvider>, createElement(LocalTime, { iso: "2026-12-14T21:30:00Z" })));
  assert.equal(html, '<time dateTime="2026-12-14T21:30:00Z">Dec 14, 2026</time>');
});

test("no screen formats with the browser's own locale", () => {
  const files = ["app", "components"].flatMap((d) =>
    (readdirSync(new URL(`../${d}`, import.meta.url), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => `${d}/${f}`));
  assert.ok(files.length > 20);
  for (const f of files) assert.doesNotMatch(read(f), /\.toLocale(Date|Time)?String\(/, f);
});

test("charts keep their axis labels outside the plot in Arabic", () => {
  for (const f of ["components/dashboard/PerformanceChart.tsx", "components/analytics/AnalyticsClient.tsx"]) {
    assert.match(read(f), /<div dir="ltr" className="h-full w-full">\s*<ResponsiveContainer/, f);
  }
});

test("tables and buttons align with the reading direction", () => {
  for (const f of ["app/(app)/dashboard/page.tsx", "components/agents/AgentsClient.tsx"]) {
    assert.doesNotMatch(read(f), /\btext-(left|right)\b/, f);
  }
});

test("saved campaign, store and creative rows wrap on a phone", () => {
  assert.match(read("components/campaigns/CampaignsClient.tsx"), /max-w-full flex flex-wrap items-center[^>]*>\s*<bdi className="min-w-0 max-w-full break-words/);
  assert.match(read("components/stores/StoresClient.tsx"), /flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 border-t/);
  assert.match(read("components/creative/CreativeClient.tsx"), /py-3 flex flex-wrap sm:flex-nowrap/);
});

test("archiving a creative moves focus to the list heading", () => {
  const src = read("components/creative/CreativeClient.tsx");
  assert.match(src, /savedHeading\.current\?\.focus\(\)/);
  assert.match(src, /<h2 ref=\{headingRef\} tabIndex=\{-1\}/);
});
