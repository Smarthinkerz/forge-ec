import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { changePasswordWith, type PasswordAuth } from "../lib/settings/password";
import { signOutOtherSessions, signOutOthersWith, SIGN_OUT_OTHERS_PER_USER } from "../lib/settings/sessions";
import { _resetRateLimit } from "../lib/security/ratelimit";

// Other sessions: a fake Supabase auth object records every call, so nothing
// leaves the process.
function fake(opts: { user?: { id: string; email?: string | null } | null; signOutError?: object; signOutThrows?: boolean } = {}) {
  const calls: { fn: string; arg?: unknown }[] = [];
  const user = opts.user === undefined ? { id: "u1", email: "owner@example.com" } : opts.user;
  const auth: PasswordAuth = {
    async getUser() { calls.push({ fn: "getUser" }); return { data: { user } }; },
    async signInWithPassword() { calls.push({ fn: "signIn" }); return { error: null }; },
    async updateUser() { calls.push({ fn: "update" }); return { error: null }; },
    async signOut(o) {
      calls.push({ fn: "signOut", arg: o });
      if (opts.signOutThrows) throw new Error("network down");
      return { error: opts.signOutError ?? null };
    },
  };
  return { auth, calls };
}
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const good = { current: "old-password-1", password: "new-password-1", confirm: "new-password-1" };

beforeEach(() => _resetRateLimit());

test("signOutOtherSessions only ever uses the others scope and never throws", async () => {
  const ok = fake();
  assert.equal(await signOutOtherSessions(ok.auth), true);
  assert.deepEqual(ok.calls, [{ fn: "signOut", arg: { scope: "others" } }]);
  assert.equal(await signOutOtherSessions(fake({ signOutError: { status: 500 } }).auth), false);
  assert.equal(await signOutOtherSessions(fake({ signOutThrows: true }).auth), false);
});

test("a password change still succeeds when the revoke fails, and says so", async () => {
  const { auth, calls } = fake({ signOutError: { status: 500, message: "boom" } });
  assert.deepEqual(await changePasswordWith(auth, "203.0.113.5", form(good)), { saved: true, othersKept: true });
  assert.ok(calls.some((c) => c.fn === "update"));
  const thrown = fake({ signOutThrows: true });
  assert.deepEqual(await changePasswordWith(thrown.auth, "203.0.113.6", form(good)), { saved: true, othersKept: true });
});

test("other sessions are not touched when the password was not changed", async () => {
  const { auth, calls } = fake();
  await changePasswordWith(auth, "203.0.113.7", form({ ...good, confirm: "different-1" }));
  assert.ok(!calls.some((c) => c.fn === "signOut"));
});

test("the Settings button needs a signed in user and is limited per user", async () => {
  const none = fake({ user: null });
  assert.deepEqual(await signOutOthersWith(none.auth), { code: "signedOut" });
  assert.ok(!none.calls.some((c) => c.fn === "signOut"));

  for (let i = 0; i < SIGN_OUT_OTHERS_PER_USER; i++) {
    assert.deepEqual(await signOutOthersWith(fake().auth), { ok: true });
  }
  const blocked = fake();
  assert.deepEqual(await signOutOthersWith(blocked.auth), { code: "rateLimited" });
  assert.ok(!blocked.calls.some((c) => c.fn === "signOut"));
  assert.deepEqual(await signOutOthersWith(fake({ user: { id: "u2" } }).auth), { ok: true }, "another user is not blocked");
  assert.deepEqual(await signOutOthersWith(fake({ user: { id: "u3" }, signOutError: { status: 500 } }).auth), { code: "failed" });
});

test("a password reset signs out other sessions before leaving the page", () => {
  const src = readFileSync("app/(auth)/actions.ts", "utf8");
  const fn = src.slice(src.indexOf("export async function updatePassword"), src.indexOf("export async function signOut"));
  assert.match(fn, /updateUser\(\{ password \}\)[\s\S]*signOutOtherSessions\(supabase\.auth\)[\s\S]*redirect\("\/dashboard"\)/);
});

test("the sessions copy is translated in en, ar and ja without dashes", () => {
  const keys = ["settings.passwordSavedOthersKept", "settings.sessionsTitle", "settings.sessionsSub", "settings.sessionsButton",
    "settings.sessionsDone", "settings.sessionsErr.signedOut", "settings.sessionsErr.rateLimited", "settings.sessionsErr.failed"];
  for (const key of keys) {
    for (const locale of ["en", "ar", "ja"] as const) {
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(v, t("en", key), `${locale} ${key} is untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${key}`);
    }
  }
  const card = readFileSync("components/settings/PasswordCard.tsx", "utf8");
  assert.match(card, /signOutOthersAction/);
});

test("the header Sign out ends this device only and never throws", async () => {
  const { signOutThisDevice } = await import("../lib/settings/sessions");
  const calls: unknown[] = [];
  const ok = { async signOut(o: { scope: "local" }) { calls.push(o); return { error: null }; } };
  assert.equal(await signOutThisDevice(ok), true);
  assert.deepEqual(calls, [{ scope: "local" }]);
  assert.equal(await signOutThisDevice({ async signOut() { return { error: { status: 500 } }; } }), false);
  assert.equal(await signOutThisDevice({ async signOut() { throw new Error("network down"); } }), false);
  const actions = readFileSync("app/(auth)/actions.ts", "utf8");
  const body = actions.slice(actions.indexOf("export async function signOut()"));
  assert.match(body, /await signOutThisDevice\(supabase\.auth\);/);
  assert.doesNotMatch(body.slice(0, body.indexOf('redirect("/login")')), /supabase\.auth\.signOut\(/);
});
