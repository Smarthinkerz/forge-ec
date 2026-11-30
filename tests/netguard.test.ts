import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { assertPublicUrl, guardedFetch, isBlockedAddress, setResolverForTests, BlockedHostError } from "../lib/stores/netguard";
import { ShopifyAdapter, WooCommerceAdapter, BigCommerceAdapter, MagentoAdapter } from "../lib/stores/real";

// No test in this file touches the network: DNS is replaced with a fake
// resolver and global fetch is replaced with a recorder.
const realFetch = globalThis.fetch;
let calls: string[] = [];
function stubFetch(res: () => Response) {
  calls = [];
  globalThis.fetch = (async (input: string | URL | Request) => { calls.push(String(input)); return res(); }) as typeof fetch;
}
afterEach(() => { globalThis.fetch = realFetch; setResolverForTests(); calls = []; });

const publicDns = async () => ["93.184.216.34"];

test("private, loopback, link local and reserved addresses are blocked", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254",
    "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fc00::1", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1"]) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
  for (const ip of ["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700::1111"]) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

test("only public https hosts are accepted", async () => {
  setResolverForTests(publicDns);
  assert.equal((await assertPublicUrl("https://shop.example.com/wp-json")).hostname, "shop.example.com");
  for (const bad of ["http://shop.example.com", "https://localhost", "https://127.0.0.1", "https://[::1]/x",
    "https://169.254.169.254/latest/meta-data", "https://printer.local", "https://db.internal", "https://intranet",
    "https://user:pw@shop.example.com", "https://shop.example.com:8443", "file:///etc/passwd", "not a url"]) {
    await assert.rejects(assertPublicUrl(bad), BlockedHostError, bad);
  }
});

test("hosts that resolve to private addresses are blocked", async () => {
  setResolverForTests(async () => ["93.184.216.34", "10.0.0.5"]);
  await assert.rejects(assertPublicUrl("https://rebind.example.com"), /private or reserved/);
  setResolverForTests(async () => { throw new Error("ENOTFOUND"); });
  await assert.rejects(assertPublicUrl("https://missing.example.com"), /could not be resolved/);
});

test("guardedFetch refuses redirects and never calls fetch for blocked hosts", async () => {
  setResolverForTests(publicDns);
  stubFetch(() => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }));
  await assert.rejects(guardedFetch("https://shop.example.com/x"), /redirect/);
  assert.equal(calls.length, 1);

  stubFetch(() => new Response("{}"));
  await assert.rejects(guardedFetch("https://127.0.0.1/x"), BlockedHostError);
  assert.equal(calls.length, 0);
});

test("WooCommerce and Magento adapters reject internal store URLs before any request", async () => {
  setResolverForTests(publicDns);
  stubFetch(() => new Response("[]"));
  await assert.rejects(new WooCommerceAdapter().getStoreInfo({ siteUrl: "http://localhost:8080", consumerKey: "ck", consumerSecret: "cs" }), BlockedHostError);
  await assert.rejects(new MagentoAdapter().listProducts({ baseUrl: "https://169.254.169.254", accessToken: "t" }), BlockedHostError);
  assert.equal(calls.length, 0);
});

test("WooCommerce adapter still works against a public store", async () => {
  setResolverForTests(publicDns);
  stubFetch(() => new Response(JSON.stringify([{ id: 1, name: "Mug", price: "12", images: [] }]), { headers: { "x-wp-total": "1" } }));
  const products = await new WooCommerceAdapter().listProducts({ siteUrl: "shop.example.com", consumerKey: "ck", consumerSecret: "cs" }, 5);
  assert.equal(products[0].title, "Mug");
  assert.ok(calls.every((u) => u.startsWith("https://shop.example.com/wp-json/wc/v3/")));
});

test("Shopify domain and BigCommerce hash are validated", async () => {
  setResolverForTests(publicDns);
  stubFetch(() => new Response("{}"));
  await assert.rejects(new ShopifyAdapter().getStoreInfo({ shop: "evil.example.com", accessToken: "t" }), /myshopify\.com/);
  await assert.rejects(new ShopifyAdapter().getStoreInfo({ shop: "127.0.0.1", accessToken: "t" }), /myshopify\.com/);
  await assert.rejects(new BigCommerceAdapter().getStoreInfo({ storeHash: "abc/../../x", accessToken: "t" }), /letters and numbers/);
  assert.equal(calls.length, 0);
});
