import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { log } from "@/lib/observability/logger";
import type { Role } from "@/lib/rbac";

export interface SessionUser { id: string; email: string | null; }
export interface OrgContext { orgId: string; orgName: string; role: Role; }

/** The session could not be checked (an outage), which is not the same as being signed out. */
export class SessionUnavailableError extends Error {
  constructor(step: "user" | "membership") {
    super(`Session unavailable: ${step} read failed`);
    this.name = "SessionUnavailableError";
  }
}

type AuthReader = { getUser(): Promise<{ data: { user: { id: string; email?: string | null } | null }; error: unknown }> };

/** No answer, a server error or a rate limit: says nothing about whether the visitor is signed in. */
function isOutage(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) return true;
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && (status >= 500 || status === 429);
}

/** Null when signed out (no, expired or rejected session). Throws when the auth server cannot answer. */
export async function readUser(auth: AuthReader): Promise<SessionUser | null> {
  const { data, error } = await auth.getUser();
  if (isOutage(error)) {
    log("error", "auth.user_read_failed", { error: error instanceof Error ? error.message : "unknown" });
    throw new SessionUnavailableError("user");
  }
  if (!data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

/** The signed in user, or null. Throws SessionUnavailableError during an auth outage. */
export async function getUser(): Promise<SessionUser | null> {
  if (!isSupabaseConfigured()) return null;
  return readUser((await createClient()).auth);
}

type OrgResolver = () => Promise<OrgContext | null>;
let orgResolverForTests: OrgResolver | null = null;

/** Tests only: replace the session lookup (no cookies or network). Call with no argument to restore. */
export function setOrgContextForTests(r?: OrgResolver): void {
  orgResolverForTests = r ?? null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

/**
 * The user's first joined org and role, or null when they belong to none.
 * Throws on a database error, so an outage never looks like "no org" (which
 * shows sample data). The order is fixed, so every request picks the same org.
 */
export async function readMembership(db: Db, userId: string): Promise<OrgContext | null> {
  const { data, error } = await db
    .from("memberships")
    .select("role, org_id, organizations(name)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .order("org_id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) {
    log("error", "auth.membership_read_failed", { error: error.message ?? "unknown" });
    throw new SessionUnavailableError("membership");
  }
  if (!data) return null;
  const org = data as { role: Role; org_id: string; organizations: { name: string } | null };
  return { orgId: org.org_id, orgName: org.organizations?.name ?? "Organization", role: org.role };
}

/** The user's primary org + role. Null in demo mode or when not signed in. Throws during an outage. */
export async function getOrgContext(): Promise<OrgContext | null> {
  if (!isSupabaseConfigured()) return null;
  if (orgResolverForTests) return orgResolverForTests();
  const user = await getUser();
  if (!user) return null;
  return readMembership(await createClient(), user.id);
}
