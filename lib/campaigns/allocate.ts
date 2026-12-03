// Smart budget allocation. Distributes a total daily budget across campaigns in
// proportion to a marginal-efficiency score (ROAS with diminishing returns),
// nudged toward winners but never starving others below a floor. Pure + testable.
export interface AllocItem { id: string; name: string; roas: number; currentDaily: number; }
export interface Allocation { id: string; name: string; recommendedDaily: number; delta: number; }

export function allocateBudget(total: number, items: AllocItem[], floorPct = 0.05): Allocation[] {
  if (items.length === 0 || total <= 0) return [];
  // Diminishing-returns score: sqrt(roas) dampens runaway concentration.
  const scores = items.map((i) => Math.max(0.01, Math.sqrt(Math.max(0, i.roas))));
  const sum = scores.reduce((a, b) => a + b, 0);
  const floor = total * floorPct;
  const distributable = Math.max(0, total - floor * items.length);
  return items.map((i, idx) => {
    const recommendedDaily = Math.round(floor + distributable * (scores[idx] / sum));
    return { id: i.id, name: i.name, recommendedDaily, delta: recommendedDaily - i.currentDaily };
  });
}

export interface PoolCampaign {
  externalId: string;
  status: "active" | "paused" | "draft" | "ended";
  paused: boolean;
  draft: { name: string; budgetDaily: number; currency: string };
  result: { roas: number };
}

export interface AllocationPool {
  /** Currency of every campaign in the pool; null when nothing is active. */
  currency: string | null;
  items: AllocItem[];
  /** Active campaigns left out because they spend in another currency. */
  otherCurrencyCount: number;
}

/**
 * Picks the campaigns the budget split covers: only active ones (paused,
 * draft and ended campaigns do not spend), and only in one currency, since
 * daily budgets in different currencies cannot be added. The currency with
 * the most active campaigns wins; ties go to the newest campaign's currency.
 */
export function allocationPool(campaigns: PoolCampaign[]): AllocationPool {
  const active = campaigns.filter((c) => c.status === "active" && !c.paused);
  if (active.length === 0) return { currency: null, items: [], otherCurrencyCount: 0 };
  const counts = new Map<string, number>();
  for (const c of active) counts.set(c.draft.currency, (counts.get(c.draft.currency) ?? 0) + 1);
  let currency = active[0].draft.currency;
  for (const [cur, n] of counts) if (n > (counts.get(currency) ?? 0)) currency = cur;
  const inPool = active.filter((c) => c.draft.currency === currency);
  return {
    currency,
    items: inPool.map((c) => ({ id: c.externalId, name: c.draft.name, roas: c.result.roas, currentDaily: c.draft.budgetDaily })),
    otherCurrencyCount: active.length - inPool.length,
  };
}
