// Server action authorization.
//
// Server actions are public POST endpoints, so each one that writes data,
// spends credentials or reaches an external system must check the caller.
// Without a database (demo mode) everything runs as a sandbox. With a
// database, the caller must be a signed in member whose role grants the
// permission; some actions also allow a signed out visitor to run the
// non-persisting sandbox demo.
import { can, type Permission } from "@/lib/rbac";
import type { OrgContext } from "@/lib/auth";

export type AuthzDecision =
  | { allowed: true; mode: "demo" }
  | { allowed: true; mode: "member"; org: OrgContext }
  | { allowed: false; reason: string };

export const DENY_SIGNED_OUT = "Please sign in to do this.";
export const DENY_ROLE = "Your role does not allow this action. Ask an owner or admin.";

export function decide(
  configured: boolean,
  org: OrgContext | null,
  perm: Permission,
  opts: { allowSignedOutDemo?: boolean } = {},
): AuthzDecision {
  if (!configured) return { allowed: true, mode: "demo" };
  if (!org) return opts.allowSignedOutDemo ? { allowed: true, mode: "demo" } : { allowed: false, reason: DENY_SIGNED_OUT };
  if (!can(org.role, perm)) return { allowed: false, reason: DENY_ROLE };
  return { allowed: true, mode: "member", org };
}

type OrgResolver = () => Promise<OrgContext | null>;
let orgResolverOverride: OrgResolver | null = null;

/** Tests only: replace the session lookup (no cookies or network). Call with no argument to restore. */
export function setOrgResolverForTests(r?: OrgResolver): void {
  orgResolverOverride = r ?? null;
}

export async function authorize(perm: Permission, opts: { allowSignedOutDemo?: boolean } = {}): Promise<AuthzDecision> {
  const { isSupabaseConfigured } = await import("@/lib/supabase/config");
  if (!isSupabaseConfigured()) return { allowed: true, mode: "demo" };
  const resolve = orgResolverOverride ?? (await import("@/lib/auth")).getOrgContext;
  return decide(true, await resolve(), perm, opts);
}
