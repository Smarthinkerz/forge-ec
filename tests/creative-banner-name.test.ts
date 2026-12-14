import { test } from "node:test";
import assert from "node:assert/strict";
import { bannerSVG, bannerLabel } from "../lib/creative/svg";
import { DEFAULT_BRAND } from "../lib/creative/brand";

// The generated banner is shown with role="img". Without a title it has no
// accessible name, so screen readers announced an unnamed image.

const copy = { headline: "Soft merino for every day", body: "Warm and light.", cta: "Shop now" };

test("the banner has a title as its first child with the words it shows", () => {
  const svg = bannerSVG({ brand: DEFAULT_BRAND, copy, productTitle: "Merino sweater", price: "$59" });
  assert.match(svg, /role="img"[^>]*>\s*<title>Soft merino for every day\. Merino sweater \$59\. Shop now<\/title>/);
});

test("the label skips a missing price and escapes markup", () => {
  assert.equal(bannerLabel(copy, "Merino sweater"), "Soft merino for every day. Merino sweater. Shop now");
  const svg = bannerSVG({ brand: DEFAULT_BRAND, copy: { ...copy, headline: "<b>Big</b> & bold" }, productTitle: "Tee" });
  assert.match(svg, /<title>&lt;b&gt;Big&lt;\/b&gt; &amp; bold\. Tee\. Shop now<\/title>/);
  assert.doesNotMatch(svg, /<title>[^<]*<b>/);
});

test("Arabic and Japanese banners are named in the ad language", () => {
  const ar = bannerSVG({ brand: DEFAULT_BRAND, copy: { headline: "صوف ناعم", body: "", cta: "تسوق الآن" }, productTitle: "كنزة", rtl: true });
  assert.match(ar, /xml:lang="ar">\s*<title>صوف ناعم\. كنزة\. تسوق الآن<\/title>/);
  const ja = bannerSVG({ brand: DEFAULT_BRAND, copy: { headline: "やわらかなウール", body: "", cta: "今すぐ購入" }, productTitle: "セーター" });
  assert.match(ja, /<title>やわらかなウール\. セーター\. 今すぐ購入<\/title>/);
});
