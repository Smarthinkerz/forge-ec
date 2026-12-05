// lib/ai/budget.ts
// Spend guard for server actions that call a paid AI provider.
//
// Server actions are public endpoints, so without a guard anyone could loop
// them and burn the deployment's AI keys. Rules:
//  * no real provider configured: nothing to protect, run as is (mock);
//  * database configured and caller signed out: the sandbox demo runs on the
//    mock provider, never on paid keys;
//  * signed in member: per organization hourly quota;
//  * no database (open demo deployment): per client IP hourly quota.
// Over quota, the call runs on the mock provider (same output as a deployment
// without AI keys) instead of failing the page.

import { AsyncLocalStorage } from "node:async_hooks";
import { rateLimit } from "@/lib/security/ratelimit";
import { log } from "@/lib/observability/logger";

export const ORG_HOURLY_LIMIT = 100;
export const IP_HOURLY_LIMIT = 20;
const HOUR = 60 * 60 * 1000;

const forceMock = new AsyncLocalStorage<boolean>();

/** Runs fn with every provider lookup returning the mock provider. */
export function runWithMockAI<T>(fn: () => Promise<T>): Promise<T> {
  return forceMock.run(true, fn);
}

/** True while running inside a call that must not use a paid provider. */
export function mockForced(): boolean {
  return forceMock.getStore() === true;
}

export interface BudgetInput {
  realProviderConfigured: boolean;
  dbConfigured: boolean;
  orgId: string | null;
  ip: string;
}

export type BudgetDecision = { useReal: boolean; reason: "no_provider" | "signed_out" | "over_quota" | "ok" };

/** Pure decision (records a hit against the matching quota when it applies). */
export function decideBudget(i: BudgetInput): BudgetDecision {
  if (!i.realProviderConfigured) return { useReal: false, reason: "no_provider" };
  if (i.dbConfigured && !i.orgId) return { useReal: false, reason: "signed_out" };
  const rl = i.orgId
    ? rateLimit(`ai:org:${i.orgId}`, ORG_HOURLY_LIMIT, HOUR)
    : rateLimit(`ai:ip:${i.ip || "anon"}`, IP_HOURLY_LIMIT, HOUR);
  return rl.allowed ? { useReal: true, reason: "ok" } : { useReal: false, reason: "over_quota" };
}

/** Runs an AI backed operation under the spend guard. */
export async function withAiBudget<T>(fn: () => Promise<T>): Promise<T> {
  const { selectProvider } = await import("@/lib/ai/router");
  const realProviderConfigured = selectProvider().name !== "mock";
  if (!realProviderConfigured) return fn();

  const { isSupabaseConfigured } = await import("@/lib/supabase/config");
  const dbConfigured = isSupabaseConfigured();
  let orgId: string | null = null;
  let ip = "anon";
  if (dbConfigured) {
    const { getOrgContext } = await import("@/lib/auth");
    orgId = (await getOrgContext())?.orgId ?? null;
  } else {
    const { headers } = await import("next/headers");
    const { clientIpFromHeaders } = await import("@/lib/security/client-ip");
    ip = clientIpFromHeaders(await headers());
  }

  const d = decideBudget({ realProviderConfigured, dbConfigured, orgId, ip });
  if (d.useReal) return fn();
  if (d.reason === "over_quota") log("warn", "ai.budget.exceeded", { scope: orgId ? "org" : "ip" });
  return runWithMockAI(fn);
}

/** Trims free text sent to a provider so a single call cannot be huge. */
export function clip(s: unknown, max = 2000): string {
  return String(s ?? "").slice(0, max);
}
