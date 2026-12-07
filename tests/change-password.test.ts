import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { authFail, authErrorCode } from "../lib/auth-errors";
import { changePasswordWith, type PasswordAuth } from "../lib/settings/password";
import { CHANGE_PER_USER, CHANGE_PER_IP } from "../lib/security/auth-limits";
import { _resetRateLimit } from "../lib/security/ratelimit";

// Settings change password: a fake Supabase auth object records every call, so
// nothing leaves the process.
type Call = { fn: string; arg?: unknown };
function fakeAuth(opts: { user?: { id: string; email?: string | null } | null; currentOk?: boolean; checkError?: object; updateError?: object; signOutError?: object } = {}) {
  const calls: Call[] = [];
  const user = opts.user === undefined ? { id: "u1", email: "owner@example.com" } : opts.user;
  const auth: PasswordAuth = {
    async getUser() { calls.push({ fn: "getUser" }); return { data: { user } }; },
    async signInWithPassword(c) {
      calls.push({ fn: "signIn", arg: c });
      if (opts.checkError) return { error: opts.checkError };
      return { error: opts.currentOk === false ? { code: "invalid_credentials", status: 400 } : null };
    },
    async updateUser(a) { calls.push({ fn: "update", arg: a }); return { error: opts.updateError ?? null }; },
    async signOut(o) { calls.push({ fn: "signOut", arg: o }); return { error: opts.signOutError ?? null }; },
  };
  return { auth, calls };
}
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const good = { current: "old-password-1", password: "new-password-1", confirm: "new-password-1" };

beforeEach(() => _resetRateLimit());

test("checks the current password, then saves the new one", async () => {
  const { auth, calls } = fakeAuth();
  assert.deepEqual(await changePasswordWith(auth, "203.0.113.1", form(good)), { saved: true });
  assert.deepEqual(calls.map((c) => c.fn), ["getUser", "signIn", "update", "signOut"]);
  assert.deepEqual(calls[1].arg, { email: "owner@example.com", password: "old-password-1" });
  assert.deepEqual(calls[2].arg, { password: "new-password-1" });
  assert.deepEqual(calls[3].arg, { scope: "others" });
});

test("a wrong current password never changes the password", async () => {
  const { auth, calls } = fakeAuth({ currentOk: false });
  assert.deepEqual(await changePasswordWith(auth, "203.0.113.1", form(good)), authFail("currentPasswordWrong"));
  assert.ok(!calls.some((c) => c.fn === "update"));
});

test("input is validated before Supabase is called", async () => {
  const cases: [Record<string, string>, Parameters<typeof authFail>[0]][] = [
    [{ ...good, current: "" }, "currentPasswordWrong"],
    [{ ...good, password: "short", confirm: "short" }, "passwordShort"],
    [{ ...good, password: "x".repeat(257), confirm: "x".repeat(257) }, "weakPassword"],
    [{ ...good, confirm: "new-password-2" }, "passwordMismatch"],
    [{ current: "same-password", password: "same-password", confirm: "same-password" }, "samePassword"],
  ];
  for (const [fields, code] of cases) {
    const { auth, calls } = fakeAuth();
    assert.deepEqual(await changePasswordWith(auth, "203.0.113.1", form(fields)), authFail(code), code);
    assert.deepEqual(calls, [], code);
  }
});

test("needs a signed in user with an email", async () => {
  const none = fakeAuth({ user: null });
  assert.deepEqual(await changePasswordWith(none.auth, "203.0.113.1", form(good)), authFail("sessionExpired"));
  const noEmail = fakeAuth({ user: { id: "u2", email: null } });
  assert.deepEqual(await changePasswordWith(noEmail.auth, "203.0.113.1", form(good)), authFail("unknown"));
  assert.ok(![...none.calls, ...noEmail.calls].some((c) => c.fn !== "getUser"));
});

test("current password guesses are limited per user and per client address", async () => {
  for (let i = 0; i < CHANGE_PER_USER; i++) {
    const { auth } = fakeAuth({ currentOk: false });
    await changePasswordWith(auth, `198.51.100.${i}`, form(good));
  }
  const blocked = fakeAuth();
  assert.deepEqual(await changePasswordWith(blocked.auth, "198.51.100.200", form(good)), authFail("rateLimited"));
  assert.ok(!blocked.calls.some((c) => c.fn === "signIn"));

  _resetRateLimit();
  for (let i = 0; i < CHANGE_PER_IP; i++) {
    const { auth } = fakeAuth({ user: { id: `user-${i}`, email: `u${i}@example.com` }, currentOk: false });
    await changePasswordWith(auth, "198.51.100.9", form(good));
  }
  const sameIp = fakeAuth({ user: { id: "fresh", email: "fresh@example.com" } });
  assert.deepEqual(await changePasswordWith(sameIp.auth, "198.51.100.9", form(good)), authFail("rateLimited"));
});

test("Supabase errors map to fixed codes, never raw text", async () => {
  const weak = fakeAuth({ updateError: { code: "weak_password", message: "Password should contain digits" } });
  assert.deepEqual(await changePasswordWith(weak.auth, "203.0.113.1", form(good)), authFail("weakPassword"));
  const expired = fakeAuth({ updateError: { code: "session_not_found" } });
  assert.deepEqual(await changePasswordWith(expired.auth, "203.0.113.1", form(good)), authFail("sessionExpired"));
  const limited = fakeAuth({ checkError: { status: 429, message: "rate limit" } });
  assert.deepEqual(await changePasswordWith(limited.auth, "203.0.113.1", form(good)), authFail("rateLimited"));
  assert.equal(authErrorCode({ code: "session_expired" }, "change"), "sessionExpired");
  assert.equal(authErrorCode({ code: "session_expired" }, "reset"), "resetExpired");
});

test("Settings shows the card only with Supabase, and its copy is translated without dashes", () => {
  const page = readFileSync("app/(app)/settings/page.tsx", "utf8");
  assert.match(page, /isSupabaseConfigured\(\) && <PasswordCard \/>/);
  const keys = ["settings.passwordTitle", "settings.passwordSub", "settings.currentPassword", "settings.passwordSaved",
    "auth.err.currentPasswordWrong", "auth.err.sessionExpired"];
  for (const key of keys) {
    for (const locale of ["en", "ar", "ja"] as const) {
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(v, t("en", key), `${locale} ${key} is untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${key}`);
    }
  }
});
