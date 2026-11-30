/**
 * Where to send a user after sign in, sign up or email confirmation.
 * Only fixed internal paths are ever returned, so no caller supplied value can
 * become an open redirect.
 */
export const PAID_SIGNUP_PLANS = ["starter", "growth"] as const;

export function cleanPlan(raw: unknown): string {
  const plan = String(raw ?? "").trim();
  return ["free", ...PAID_SIGNUP_PLANS, "enterprise"].includes(plan) ? plan : "";
}

/** Paid plan signups go to checkout; everyone else goes to the app. */
export function nextAfterAuth(planRaw: unknown): string {
  const plan = cleanPlan(planRaw);
  if ((PAID_SIGNUP_PLANS as readonly string[]).includes(plan)) return `/api/checkout?plan=${plan}`;
  return "/dashboard";
}

/** The confirmation link target, or undefined to use the Supabase Site URL. */
export function emailRedirectUrl(appUrl: string | undefined, planRaw: unknown): string | undefined {
  if (!appUrl) return undefined;
  let base: URL;
  try { base = new URL(appUrl); } catch { return undefined; }
  if (base.protocol !== "https:" && base.hostname !== "localhost") return undefined;
  const u = new URL("/auth/callback", base.origin);
  const plan = cleanPlan(planRaw);
  if (plan) u.searchParams.set("plan", plan);
  return u.toString();
}

export type CodeExchanger = (code: string) => Promise<{ error: unknown | null }>;

/**
 * Resolve the email confirmation callback to a relative redirect path.
 * exchange is null when auth is not configured.
 */
export async function resolveAuthCallback(params: URLSearchParams, exchange: CodeExchanger | null): Promise<string> {
  const code = params.get("code") ?? "";
  if (!exchange || !code || code.length > 512) return "/login?confirm=failed";
  try {
    const { error } = await exchange(code);
    if (error) return "/login?confirm=failed";
  } catch {
    return "/login?confirm=failed";
  }
  return nextAfterAuth(params.get("plan"));
}
