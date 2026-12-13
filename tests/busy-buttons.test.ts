import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import "./react-global";
import { createElement } from "react";
import { Button } from "../components/ui/Button";

// AI and launch buttons stayed clickable while their work ran, so a double
// click sent a second AI request or launched (and saved) the campaign twice.

test("a busy button is disabled and announced as busy", () => {
  const html = renderToStaticMarkup(createElement(Button, { busy: true, children: "Go" }));
  assert.match(html, /disabled=""/);
  assert.match(html, /aria-busy="true"/);
});

test("an idle button is enabled and has no aria-busy", () => {
  const html = renderToStaticMarkup(createElement(Button, { children: "Go" }));
  assert.doesNotMatch(html, /disabled/);
  assert.doesNotMatch(html, /aria-busy/);
});

test("every AI, launch, connect and resync button passes its running state as busy", () => {
  const cases: [string, RegExp[]][] = [
    ["components/creative/CreativeClient.tsx", [/<Button onClick=\{generate\} busy=\{pending\}>/]],
    ["components/agents/AgentsClient.tsx", [/<Button onClick=\{go\} busy=\{pending\}>/]],
    ["components/funnel/OrchestrationClient.tsx", [/<Button onClick=\{run\} busy=\{pending\}>/, /<Button onClick=\{gen\} busy=\{pending\}>/]],
    ["components/campaigns/CampaignsClient.tsx", [/<Button onClick=\{doDraft\} busy=\{drafting\}>/, /<Button onClick=\{doLaunch\} busy=\{launching\}>/]],
    ["components/stores/StoresClient.tsx", [/onClick=\{optimize\} busy=\{pending\}/, /connect\(selected, "live"\)\} busy=\{pending\}/, /doResync\(s\.id\)\} busy=\{busy === s\.id\}/]],
  ];
  for (const [f, res] of cases) {
    const src = readFileSync(f, "utf8");
    for (const re of res) assert.match(src, re, `${f} ${re}`);
  }
});
