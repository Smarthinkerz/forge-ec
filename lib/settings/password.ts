// lib/settings/password.ts
// Change password for a signed in user, from Settings.
//
// The current password is checked first, so a session left open on a shared
// computer cannot be used to lock the owner out. Attempts are limited per user
// and per client address before Supabase is called, and every failure reaches
// the screen as a fixed code the form translates (en, ar, ja). Once the new
// password is saved, every other session is signed out.

import { authFail, authErrorCode, type AuthState } from "@/lib/auth-errors";
import { allowPasswordChange } from "@/lib/security/auth-limits";
import { signOutOtherSessions, type SessionAuth } from "@/lib/settings/sessions";

type AuthErr = { code?: string | null; status?: number | null; message?: string | null } | null;

/** The few Supabase Auth calls this flow needs (the server client fits). */
export interface PasswordAuth extends SessionAuth {
  getUser(): Promise<{ data: { user: { id: string; email?: string | null } | null } | null }>;
  signInWithPassword(c: { email: string; password: string }): Promise<{ error: AuthErr }>;
  updateUser(a: { password: string }): Promise<{ error: AuthErr }>;
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 256;

export async function changePasswordWith(auth: PasswordAuth, ip: string, fd: FormData): Promise<AuthState> {
  const current = String(fd.get("current") ?? "");
  const password = String(fd.get("password") ?? "");
  if (!current) return authFail("currentPasswordWrong");
  if (password.length < PASSWORD_MIN) return authFail("passwordShort");
  if (password.length > PASSWORD_MAX || current.length > PASSWORD_MAX) return authFail("weakPassword");
  if (password !== String(fd.get("confirm") ?? "")) return authFail("passwordMismatch");
  if (password === current) return authFail("samePassword");

  const { data } = await auth.getUser();
  const user = data?.user;
  if (!user) return authFail("sessionExpired");
  if (!user.email) return authFail("unknown"); // no password sign in for this account
  if (!allowPasswordChange(ip, user.id)) return authFail("rateLimited");

  const check = await auth.signInWithPassword({ email: user.email, password: current });
  if (check.error) {
    const code = authErrorCode(check.error, "change");
    return authFail(code === "invalidCredentials" ? "currentPasswordWrong" : code);
  }
  const { error } = await auth.updateUser({ password });
  if (error) return authFail(authErrorCode(error, "change"));
  // The password is changed either way; a failed revoke is reported so the
  // form can suggest the Sign out other devices button.
  return (await signOutOtherSessions(auth)) ? { saved: true } : { saved: true, othersKept: true };
}
