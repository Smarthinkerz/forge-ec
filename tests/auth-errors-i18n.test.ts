import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { AUTH_ERROR_CODES, authErrorCode, authFail, isAuthErrorCode } from "../lib/auth-errors";

// Sign in and sign up failures used to reach the login form as raw Supabase
// text: English only, and "User already registered" told anyone which
// addresses have an account. They now carry a stable code the form translates.

test("every auth error code has a translation in every locale, no dashes in English", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const code of AUTH_ERROR_CODES) {
      const key = `auth.err.${code}`;
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(v, t("en", key), `${locale} ${key} is untranslated`);
      if (locale === "en") assert.doesNotMatch(v, /[-–—]/, key);
    }
  }
});

test("authFail keeps the English fallback in step with the en dictionary", () => {
  for (const code of AUTH_ERROR_CODES) assert.deepEqual(authFail(code), { error: t("en", `auth.err.${code}`), code });
});

test("Supabase error codes map to the right auth codes", () => {
  const cases: Array<[string, "in" | "up", string]> = [
    ["invalid_credentials", "in", "invalidCredentials"],
    ["email_not_confirmed", "in", "emailNotConfirmed"],
    ["weak_password", "up", "weakPassword"],
    ["email_address_invalid", "up", "invalidEmail"],
    ["signup_disabled", "up", "signUpDisabled"],
    ["over_request_rate_limit", "in", "rateLimited"],
    ["over_email_send_rate_limit", "up", "rateLimited"],
  ];
  for (const [code, mode, want] of cases) assert.equal(authErrorCode({ code, status: 400, message: "x" }, mode), want, code);
});

test("an existing account is never revealed on sign up", () => {
  for (const code of ["user_already_exists", "email_exists", "identity_already_exists"]) {
    assert.equal(authErrorCode({ code, status: 422, message: "User already registered" }, "up"), "signUpFailed");
  }
  // Older servers send only a message.
  assert.equal(authErrorCode({ message: "User already registered", status: 400 }, "up"), "signUpFailed");
  // The generic sign up failure text must not confirm that an account exists.
  assert.doesNotMatch(t("en", "auth.err.signUpFailed"), /already (registered|exists)/i);
});

test("message only and unknown errors fall back safely", () => {
  assert.equal(authErrorCode({ message: "Invalid login credentials", status: 400 }, "in"), "invalidCredentials");
  assert.equal(authErrorCode({ message: "Email not confirmed", status: 400 }, "in"), "emailNotConfirmed");
  assert.equal(authErrorCode({ status: 429, message: "slow down" }, "in"), "rateLimited");
  assert.equal(authErrorCode({ message: "database exploded at host db-01" }, "in"), "unknown");
  assert.equal(authErrorCode({ message: "database exploded at host db-01" }, "up"), "signUpFailed");
  assert.equal(authErrorCode({}, "in"), "unknown");
});

test("isAuthErrorCode accepts only known codes", () => {
  assert.equal(isAuthErrorCode("invalidCredentials"), true);
  assert.equal(isAuthErrorCode("constructor"), false);
  assert.equal(isAuthErrorCode(undefined), false);
});

test("the auth actions never return raw Supabase text and the form translates by code", () => {
  const actions = readFileSync(new URL("../app/(auth)/actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(actions, /error\.message/);
  assert.doesNotMatch(actions, /return \{ error:/);
  assert.equal((actions.match(/authFail\(authErrorCode\(error, "(in|up)"\)\)/g) ?? []).length, 2);
  const form = readFileSync(new URL("../app/(auth)/login/AuthForm.tsx", import.meta.url), "utf8");
  assert.match(form, /isAuthErrorCode\(state\.code\) \? t\(locale, `auth\.err\.\$\{state\.code\}`\)/);
});
