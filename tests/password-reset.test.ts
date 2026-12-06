import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { t } from "../lib/i18n";
import { resolveAuthCallback, recoveryRedirectUrl } from "../lib/auth-redirect";
import { authErrorCode, authFail } from "../lib/auth-errors";

// Password reset: /forgot-password sends a Supabase reset link, the link comes
// back through /auth/callback?flow=recovery, and /reset-password saves the new
// password. Env values are placeholders and fetch is stubbed, so nothing
// leaves the process.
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

test("the reset link returns to the callback flagged as a recovery, on https only", () => {
  assert.equal(recoveryRedirectUrl(undefined), undefined);
  assert.equal(recoveryRedirectUrl("http://forge.example"), undefined);
  assert.equal(recoveryRedirectUrl("https://forge.example/x"), "https://forge.example/auth/callback?flow=recovery");
});

test("a recovery callback lands on /reset-password, and fails to a fresh link request", async () => {
  const ok = async () => ({ error: null });
  const fail = async () => ({ error: new Error("expired") });
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc&flow=recovery"), ok), "/reset-password");
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc&flow=recovery&plan=growth"), ok), "/reset-password");
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc&flow=recovery"), fail), "/forgot-password?expired=1");
  assert.equal(await resolveAuthCallback(new URLSearchParams("flow=recovery"), ok), "/forgot-password?expired=1");
  // Any other flow value is a normal confirmation.
  assert.equal(await resolveAuthCallback(new URLSearchParams("code=abc&flow=https://evil.example"), ok), "/dashboard");
});

test("reset requests are limited per client address and per account", () => {
  for (let i = 0; i < limits.RESET_PER_EMAIL; i++) assert.equal(limits.allowPasswordReset(`198.51.100.${i}`, "Victim@Example.com"), true);
  assert.equal(limits.allowPasswordReset("198.51.100.99", " victim@example.com "), false);
  resetRate();
  for (let i = 0; i < limits.RESET_PER_IP; i++) assert.equal(limits.allowPasswordReset("198.51.100.7", `u${i}@example.com`), true);
  assert.equal(limits.allowPasswordReset("198.51.100.7", "fresh@example.com"), false);
});

test("the reset request action checks the address and limits before Supabase", async () => {
  assert.deepEqual(await actions.requestPasswordReset(undefined, form({ email: "not an email" })), authFail("invalidEmail"));
  const fd = form({ email: "victim@example.com" });
  for (let i = 0; i < limits.RESET_PER_EMAIL; i++) await actions.requestPasswordReset(undefined, fd).catch(() => undefined);
  assert.deepEqual(await actions.requestPasswordReset(undefined, fd), authFail("rateLimited"));
  assert.deepEqual(outbound, []);
});

test("the new password action validates before touching the session", async () => {
  assert.deepEqual(await actions.updatePassword(undefined, form({ password: "short", confirm: "short" })), authFail("passwordShort"));
  assert.deepEqual(await actions.updatePassword(undefined, form({ password: "long-enough-1", confirm: "long-enough-2" })), authFail("passwordMismatch"));
  const fd = form({ password: "long-enough-pass", confirm: "long-enough-pass" });
  for (let i = 0; i < limits.PASSWORD_UPDATE_PER_IP; i++) await actions.updatePassword(undefined, fd).catch(() => undefined);
  assert.deepEqual(await actions.updatePassword(undefined, fd), authFail("rateLimited"));
  assert.deepEqual(outbound, []);
});

test("Supabase reset errors map to fixed codes", () => {
  assert.equal(authErrorCode({ code: "same_password" }, "reset"), "samePassword");
  assert.equal(authErrorCode({ code: "weak_password" }, "reset"), "weakPassword");
  assert.equal(authErrorCode({ code: "session_not_found" }, "reset"), "resetExpired");
  assert.equal(authErrorCode({ code: "over_email_send_rate_limit" }, "reset"), "rateLimited");
  assert.equal(authErrorCode({ code: "user_not_found", message: "User not found" }, "reset"), "unknown");
});

test("the reset request never reveals whether an account exists", () => {
  const src = readFileSync("app/(auth)/actions.ts", "utf8");
  const body = src.slice(src.indexOf("export async function requestPasswordReset"), src.indexOf("export async function updatePassword"));
  // Only rate limit and invalid address errors are passed through; everything else answers as sent.
  assert.match(body, /code === "rateLimited" \|\| code === "invalidEmail"/);
  assert.match(body, /return \{ sent: true \};/);
  assert.doesNotMatch(body, /error\.message/);
});

test("the login form links to the reset page, and the reset screens are translated without dashes", () => {
  assert.match(readFileSync("app/(auth)/login/AuthForm.tsx", "utf8"), /href="\/forgot-password"/);
  assert.ok(existsSync("app/(auth)/forgot-password/page.tsx"));
  assert.ok(existsSync("app/(auth)/reset-password/page.tsx"));
  const keys = ["auth.forgot", "auth.forgotTitle", "auth.forgotSub", "auth.sendLink", "auth.resetSent", "auth.resetLinkExpired",
    "auth.backToSignIn", "auth.resetTitle", "auth.resetSub", "auth.newPassword", "auth.confirmPassword", "auth.savePassword",
    "auth.resetNoSession", "auth.requestNewLink"];
  for (const key of keys) {
    for (const locale of ["en", "ar", "ja"] as const) {
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(v, t("en", key), `${locale} ${key} is untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${key}`);
    }
  }
});
