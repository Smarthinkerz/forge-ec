import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextAfterAuth, cleanPlan, emailRedirectUrl, resolveAuthCallback } from "../lib/auth-redirect";

test("nextAfterAuth only returns fixed internal paths", () => {
  assert.equal(nextAfterAuth("starter"), "/api/checkout?plan=starter");
  assert.equal(nextAfterAuth("growth"), "/api/checkout?plan=growth");
  for (const bad of ["free", "enterprise", "", null, undefined, "//evil.example", "https://evil.example", "growth&x=1", "/dashboard"]) {
    assert.equal(nextAfterAuth(bad), "/dashboard", String(bad));
  }
});

test("cleanPlan drops anything that is not a known plan", () => {
  assert.equal(cleanPlan(" growth "), "growth");
  assert.equal(cleanPlan("growth&admin=1"), "");
  assert.equal(cleanPlan(42), "");
});

test("emailRedirectUrl targets the callback on the configured https origin only", () => {
  assert.equal(emailRedirectUrl(undefined, "growth"), undefined);
  assert.equal(emailRedirectUrl("not a url", "growth"), undefined);
  assert.equal(emailRedirectUrl("http://forge.example", "growth"), undefined);
  assert.equal(emailRedirectUrl("https://forge.example/some/path", "growth"), "https://forge.example/auth/callback?plan=growth");
  assert.equal(emailRedirectUrl("https://forge.example", "bogus"), "https://forge.example/auth/callback");
  assert.equal(emailRedirectUrl("http://localhost:3000", ""), "http://localhost:3000/auth/callback");
});

test("auth callback exchanges the code and routes by plan", async () => {
  const seen: string[] = [];
  const ok = async (c: string) => { seen.push(c); return { error: null }; };
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc&plan=growth"), ok), "/api/checkout?plan=growth");
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc&next=https://evil.example"), ok), "/dashboard");
  assert.deepEqual(seen, ["abc", "abc"]);
});

test("auth callback fails closed", async () => {
  const fail = async () => ({ error: new Error("expired") });
  const boom = async () => { throw new Error("network"); };
  const ok = async () => ({ error: null });
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc"), fail), "/login?confirm=failed");
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc"), boom), "/login?confirm=failed");
  assert.equal(await resolveAuthCallback(new URLSearchParams(""), ok), "/login?confirm=failed");
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=" + "x".repeat(600)), ok), "/login?confirm=failed");
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc"), null), "/login?confirm=failed");
});

test("app layout gates signed out users and offers sign out", () => {
  const layout = readFileSync(new URL("../app/(app)/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /isSupabaseConfigured\(\) && !\(await getUser\(\)\)\) redirect\("\/login"\)/);
  assert.match(layout, /action=\{signOut\}/);
  const actions = readFileSync(new URL("../app/(auth)/actions.ts", import.meta.url), "utf8");
  assert.match(actions, /export async function signOut/);
  assert.match(actions, /signOutThisDevice\(supabase\.auth\)/);
});
