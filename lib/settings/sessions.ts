// lib/settings/sessions.ts
// Ends a user's other sessions (other browsers and devices) while keeping the
// current one signed in.
//
// Used after a password change or reset, so a stolen session or a device left
// signed in elsewhere stops working once the password is replaced, and from the
// "Sign out other devices" button in Settings.

import { rateLimit } from "@/lib/security/ratelimit";

type AuthErr = { code?: string | null; status?: number | null; message?: string | null } | null;

/** The Supabase Auth call this needs (the server client fits). */
export interface SessionAuth {
  signOut(o: { scope: "others" }): Promise<{ error: AuthErr }>;
}

/** Revokes every other session; false when Supabase refused or failed. Never throws. */
export async function signOutOtherSessions(auth: SessionAuth): Promise<boolean> {
  try {
    const { error } = await auth.signOut({ scope: "others" });
    return !error;
  } catch {
    return false;
  }
}

export const SIGN_OUT_OTHERS_PER_USER = 5;
export const SIGN_OUT_OTHERS_WINDOW_MS = 15 * 60 * 1000;

export type SignOutOthersState = { ok?: boolean; code?: "signedOut" | "rateLimited" | "failed" } | undefined;

/** The Settings button: signed in users only, a few times per window. */
export async function signOutOthersWith(
  auth: SessionAuth & { getUser(): Promise<{ data: { user: { id: string } | null } | null }> },
): Promise<SignOutOthersState> {
  const { data } = await auth.getUser();
  const user = data?.user;
  if (!user) return { code: "signedOut" };
  if (!rateLimit(`auth:others:user:${user.id}`, SIGN_OUT_OTHERS_PER_USER, SIGN_OUT_OTHERS_WINDOW_MS).allowed) return { code: "rateLimited" };
  return (await signOutOtherSessions(auth)) ? { ok: true } : { code: "failed" };
}
