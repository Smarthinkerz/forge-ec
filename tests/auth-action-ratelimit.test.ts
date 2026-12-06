import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Sign in and sign up call Supabase Auth from our server, so Supabase only
// sees the server's address. The actions count attempts per client address
// and per account before calling Supabase. Env values are placeholders and
// fetch is stubbed, so nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let limits: typeof import("../lib/security/auth-limits");
let actions: typeof import("../app/(auth)/actions");
let resetRate: () => void;

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  limits = await import("../lib/security/auth-limits");
  actions = await import("../app/(auth)/actions");
  ({ _resetRateLimit: resetRate } = await import("../lib/security/ratelimit"));
});

after(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; resetRate(); });

const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

test("sign in is limited per client address", () => {
  for (let i = 0; i < limits.SIGN_IN_PER_IP; i++) assert.equal(limits.allowSignIn("198.51.100.7", `user${i}@example.com`), true);
  assert.equal(limits.allowSignIn("198.51.100.7", "fresh@example.com"), false);
  assert.equal(limits.allowSignIn("198.51.100.8", "fresh@example.com"), true);
});

test("sign in is limited per account across addresses, case and spaces ignored", () => {
  for (let i = 0; i < limits.SIGN_IN_PER_EMAIL; i++) assert.equal(limits.allowSignIn(`198.51.100.${i}`, "Victim@Example.com"), true);
  assert.equal(limits.allowSignIn("198.51.100.200", " victim@example.com "), false);
  assert.equal(limits.allowSignIn("198.51.100.200", "other@example.com"), true);
});

test("sign up is limited per client address", () => {
  for (let i = 0; i < limits.SIGN_UP_PER_IP; i++) assert.equal(limits.allowSignUp("198.51.100.7"), true);
  assert.equal(limits.allowSignUp("198.51.100.7"), false);
  assert.equal(limits.allowSignUp("198.51.100.9"), true);
});

test("the sign in action answers rateLimited before reaching Supabase", async () => {
  const fd = form({ email: "victim@example.com", password: "wrong-password" });
  for (let i = 0; i < limits.SIGN_IN_PER_EMAIL; i++) {
    // Outside a request the cookie store is unavailable, so these stop at the
    // Supabase client; each one still counts as an attempt.
    await actions.signIn(undefined, fd).catch(() => undefined);
  }
  assert.deepEqual(await actions.signIn(undefined, fd), { error: limits.AUTH_RATE_LIMITED, code: "rateLimited" });
  assert.deepEqual(outbound, []);
});

test("the sign up action answers rateLimited before reaching Supabase", async () => {
  const fd = form({ email: "new@example.com", password: "long-enough-password" });
  for (let i = 0; i < limits.SIGN_UP_PER_IP; i++) await actions.signUp(undefined, fd).catch(() => undefined);
  assert.deepEqual(await actions.signUp(undefined, fd), { error: limits.AUTH_RATE_LIMITED, code: "rateLimited" });
  assert.deepEqual(outbound, []);
});

test("the limits keep no raw email address in memory keys", () => {
  const src = readFileSync("lib/security/auth-limits.ts", "utf8");
  assert.match(src, /createHash\("sha256"\)/);
  assert.match(src, /auth:in:email:\$\{emailKey\(email\)\}/);
});

test("the form shows the translated message, with no dashes", async () => {
  const { t } = await import("../lib/i18n");
  for (const l of ["en", "ar", "ja"] as const) {
    const v = t(l, "auth.err.rateLimited");
    assert.notEqual(v, "auth.err.rateLimited", l);
    assert.doesNotMatch(v, /[-–—]/, l);
  }
  const form = readFileSync("app/(auth)/login/AuthForm.tsx", "utf8");
  // rateLimited is one of the codes the form translates through auth.err.<code>.
  assert.match(form, /isAuthErrorCode\(state\.code\) \? t\(locale, `auth\.err\.\$\{state\.code\}`\)/);
});
