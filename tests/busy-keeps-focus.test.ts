import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import "./react-global";
import { Button } from "../components/ui/Button";

// Pressing Enter on Draft with AI, Launch, Generate or Save disabled the
// button, and a disabled button gives up keyboard focus, so focus fell back to
// the page start. Launching and removing a store also took the focused button
// away for good.

type El = { props: { onClick?: (e: { preventDefault: () => void }) => void; disabled?: boolean } };
const el = (props: Parameters<typeof Button>[0]) => Button(props) as unknown as El;

test("a busy or done button ignores clicks, including form submits", () => {
  for (const extra of [{ busy: true }, { done: true }, { busy: true, disabled: true }]) {
    let called = 0;
    let prevented = 0;
    const b = el({ ...extra, type: "submit", onClick: () => called++, children: "Go" });
    assert.equal(b.props.disabled, false, `${JSON.stringify(extra)} stays focusable`);
    b.props.onClick?.({ preventDefault: () => prevented++ });
    assert.equal(called, 0, `${JSON.stringify(extra)} does not run the action`);
    assert.equal(prevented, 1, `${JSON.stringify(extra)} stops the form submit`);
  }
});

test("an idle button runs its action and a plain disabled button stays disabled", () => {
  let called = 0;
  el({ onClick: () => called++, children: "Go" }).props.onClick?.({ preventDefault: () => {} });
  assert.equal(called, 1);
  const html = renderToStaticMarkup(Button({ disabled: true, children: "Go" }));
  assert.match(html, /disabled=""/);
  assert.doesNotMatch(html, /aria-disabled/);
});

test("a done button is unavailable but not announced as busy", () => {
  const html = renderToStaticMarkup(Button({ done: true, children: "Saved" }));
  assert.match(html, /aria-disabled="true"/);
  assert.doesNotMatch(html, /aria-busy/);
  assert.doesNotMatch(html, /disabled=""/);
});

test("campaign pause keeps focus on the button that is running", () => {
  const src = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.ok(src.includes("disabled={pausing && pausingId !== c.externalId} aria-disabled={pausing || undefined}"));
});

test("after launch focus moves to the launched campaigns heading", () => {
  const src = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.ok(src.includes('<h2 ref={launchedRef} tabIndex={-1} className="font-medium mb-4">{t("campaigns.launched")}</h2>'));
  assert.match(src, /setAnnounce\(t\("a11y\.launchDone"\)\);[\s\S]{0,200}setFocusLaunched\(true\);/);
  assert.match(src, /if \(!focusLaunched\) return;\n    launchedRef\.current\?\.focus\(\);/);
});

test("after removing a store focus moves to the saved stores heading", () => {
  const src = readFileSync("components/stores/StoresClient.tsx", "utf8");
  assert.ok(src.includes('<h2 ref={headingRef} tabIndex={-1} className="font-medium mb-4">{t("stores.savedStores")}</h2>'));
  assert.match(src, /setBusy\(null\);\n      onChange\(\);\n      headingRef\.current\?\.focus\(\);/);
});
