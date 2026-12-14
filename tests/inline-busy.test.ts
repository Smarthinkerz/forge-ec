import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import "./react-global";
import { Button } from "../components/ui/Button";

// Row buttons (campaign pause or resume, creative save and archive, store
// resync and remove) stayed clickable while their request ran and did not say
// which row they act on. Button also dropped aria-label silently.

test("Button forwards aria-label to the button and the link", () => {
  assert.match(renderToStaticMarkup(Button({ "aria-label": "Archive: Summer sale", children: "Archive" })), /aria-label="Archive: Summer sale"/);
  assert.match(renderToStaticMarkup(Button({ href: "/x", "aria-label": "Open", children: "Go" })), /aria-label="Open"/);
});

test("Button without aria-label renders no aria-label", () => {
  assert.doesNotMatch(renderToStaticMarkup(Button({ children: "Go" })), /aria-label/);
});

test("creative save and archive show busy state", () => {
  const src = readFileSync("components/creative/CreativeClient.tsx", "utf8");
  assert.match(src, /onClick=\{onSave\} done=\{isSaved\} busy=\{saving\}/);
  assert.match(src, /disabled=\{archivingId !== null\} busy=\{archivingId === s\.id\}/);
});

test("campaign pause guards double clicks and names the campaign", () => {
  const src = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.match(src, /function togglePause\(c: LiveCampaign\) \{\n    if \(pausing\) return;/);
  assert.match(src, /aria-busy=\{\(pausing && pausingId === c\.externalId\) \|\| undefined\}/);
  assert.match(src, /aria-label=\{`\$\{c\.paused \? t\("campaigns\.resume"\) : t\("campaigns\.pause"\)\}: \$\{c\.draft\.name\}`\}/);
  assert.match(src, /finally \{\n        setPausingId\(null\);/);
});

test("store row actions lock every row while one runs and name the store", () => {
  const src = readFileSync("components/stores/StoresClient.tsx", "utf8");
  assert.match(src, /async function doResync\(id: string\) \{\n    if \(busy\) return;/);
  assert.match(src, /async function doDelete\(id: string\) \{\n    if \(busy\) return;/);
  assert.match(src, /onClick=\{\(\) => doDelete\(s\.id\)\} disabled=\{busy !== null && busy !== s\.id\} aria-disabled=\{busy !== null \|\| undefined\} aria-busy=\{busy === s\.id \|\| undefined\}/);
  assert.match(src, /aria-label=\{`\$\{t\("stores\.remove"\)\}: \$\{s\.name\}`\}/);
  assert.match(src, /aria-label=\{`\$\{t\("stores\.resync"\)\}: \$\{s\.name\}`\}/);
});
