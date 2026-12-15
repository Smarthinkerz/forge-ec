import "./react-global";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { t, LOCALES } from "../lib/i18n";
import { ErrorScreen } from "../components/system/ErrorScreen";
import NotFound, { generateMetadata } from "../app/not-found";

// Errors and unknown URLs show a translated page instead of the framework's
// English default. Rendered in process; no network.
const KEYS = ["error.title", "error.body", "error.reference", "error.retry", "error.home", "notFound.title", "notFound.body"];

test("error and not found copy exists in every language, without dashes", () => {
  for (const key of KEYS) {
    const values = LOCALES.map((l) => t(l, key));
    assert.equal(new Set(values).size, LOCALES.length, `${key} is not translated`);
    for (const v of values) { assert.notEqual(v, key); assert.doesNotMatch(v, /[-–—]/); }
  }
});

const render = (error: Error & { digest?: string }, full?: boolean) =>
  renderToStaticMarkup(React.createElement(AppRouterContext.Provider, { value: {} as never }, React.createElement(ErrorScreen, { error, reset: () => {}, full })));

test("the error screen shows the reference but never the error message", () => {
  const html = render(Object.assign(new Error("secret table name"), { digest: "123456" }), true);
  assert.ok(html.includes("123456"));
  assert.ok(!html.includes("secret table name"));
  assert.match(html, /role="alert"/);
  assert.match(html, /<main/);
});

test("inside the app shell the screen adds no second main landmark", () => {
  const html = render(new Error("x"));
  assert.doesNotMatch(html, /<main/);
  assert.ok(!html.includes(t("en", "error.reference")));
});

test("retry asks the server for a fresh result", () => {
  assert.match(readFileSync("components/system/ErrorScreen.tsx", "utf8"), /router\.refresh\(\); reset\(\);/);
  assert.match(readFileSync("app/error.tsx", "utf8"), /<ErrorScreen error=\{error\} reset=\{reset\} full \/>/);
  assert.match(readFileSync("app/(app)/error.tsx", "utf8"), /<ErrorScreen error=\{error\} reset=\{reset\} \/>/);
});

test("the not found page has a heading, a way home and its own title", async () => {
  const html = renderToStaticMarkup(await NotFound());
  assert.ok(html.includes(t("en", "notFound.title")));
  assert.match(html, /href="\/"/);
  assert.equal((await generateMetadata()).title, "Page not found · ForgeEC");
});
