// lib/security/auth-limits.ts
// Attempt limits for the sign in, sign up and password server actions.
//
// These actions call Supabase Auth from our server, so Supabase's own per
// address limits only ever see the server's address: one attacker could
// guess passwords without limit, or trip the shared limit for every visitor.
// We count attempts here, per client address and (for sign in) per account.

import { createHash } from "node:crypto";
import { rateLimit } from "@/lib/security/ratelimit";

const MINUTE = 60 * 1000;
export const SIGN_IN_PER_IP = 10;
export const SIGN_IN_PER_EMAIL = 10;
export const SIGN_IN_WINDOW_MS = 15 * MINUTE;
export const SIGN_UP_PER_IP = 5;
export const SIGN_UP_WINDOW_MS = 60 * MINUTE;
export const RESET_PER_IP = 5;
export const RESET_PER_EMAIL = 3;
export const RESET_WINDOW_MS = 60 * MINUTE;
export const PASSWORD_UPDATE_PER_IP = 10;
export const PASSWORD_UPDATE_WINDOW_MS = 15 * MINUTE;

export const CHANGE_PER_USER = 5;
export const CHANGE_PER_IP = 10;
export const CHANGE_WINDOW_MS = 15 * MINUTE;

export const AUTH_RATE_LIMITED = "Too many attempts. Please wait a few minutes and try again.";

/** Email key without keeping the address itself in memory. */
function emailKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}

/** Counts one sign in attempt; false when the address or the account is over its limit. */
export function allowSignIn(ip: string, email: string): boolean {
  const byIp = rateLimit(`auth:in:ip:${ip || "anon"}`, SIGN_IN_PER_IP, SIGN_IN_WINDOW_MS).allowed;
  const byEmail = rateLimit(`auth:in:email:${emailKey(email)}`, SIGN_IN_PER_EMAIL, SIGN_IN_WINDOW_MS).allowed;
  return byIp && byEmail;
}

/** Counts one sign up attempt per client address. */
export function allowSignUp(ip: string): boolean {
  return rateLimit(`auth:up:ip:${ip || "anon"}`, SIGN_UP_PER_IP, SIGN_UP_WINDOW_MS).allowed;
}

/** Counts one reset email request; false when the address or the account is over its limit. */
export function allowPasswordReset(ip: string, email: string): boolean {
  const byIp = rateLimit(`auth:reset:ip:${ip || "anon"}`, RESET_PER_IP, RESET_WINDOW_MS).allowed;
  const byEmail = rateLimit(`auth:reset:email:${emailKey(email)}`, RESET_PER_EMAIL, RESET_WINDOW_MS).allowed;
  return byIp && byEmail;
}

/** Counts one new password submission per client address. */
export function allowPasswordUpdate(ip: string): boolean {
  return rateLimit(`auth:pw:ip:${ip || "anon"}`, PASSWORD_UPDATE_PER_IP, PASSWORD_UPDATE_WINDOW_MS).allowed;
}

/**
 * Counts one change password attempt from Settings. The current password is
 * checked against Supabase, so this is also a password guessing surface for a
 * stolen session: limited per signed in user and per client address.
 */
export function allowPasswordChange(ip: string, userId: string): boolean {
  const byUser = rateLimit(`auth:change:user:${userId || "anon"}`, CHANGE_PER_USER, CHANGE_WINDOW_MS).allowed;
  const byIp = rateLimit(`auth:change:ip:${ip || "anon"}`, CHANGE_PER_IP, CHANGE_WINDOW_MS).allowed;
  return byUser && byIp;
}

/** Client address of the current request (proxy trusted entry). */
export async function requestIp(): Promise<string> {
  const { headers } = await import("next/headers");
  const { clientIpFromHeaders } = await import("@/lib/security/client-ip");
  try {
    return clientIpFromHeaders(await headers());
  } catch {
    return ""; // outside a request (scripts, tests): one shared bucket
  }
}
