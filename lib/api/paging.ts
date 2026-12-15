// Limit and offset paging for public list endpoints.
export const MAX_LIMIT = 100;
export const MAX_OFFSET = 1_000_000;

export interface PageRequest { limit: number; offset: number; }
export interface Paging extends PageRequest { /** Offset of the next page, or null on the last one. */ next_offset: number | null; }

function whole(raw: string | null, fallback: number, min: number, max: number): number | null {
  if (raw === null) return fallback;
  if (!/^\d{1,9}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= min && n <= max ? n : null;
}

/** Reads ?limit and ?offset. A bad value is an error, never silently changed. */
export function readPage(params: URLSearchParams): PageRequest | { error: string } {
  const limit = whole(params.get("limit"), MAX_LIMIT, 1, MAX_LIMIT);
  if (limit === null) return { error: `limit must be a whole number from 1 to ${MAX_LIMIT}.` };
  const offset = whole(params.get("offset"), 0, 0, MAX_OFFSET);
  if (offset === null) return { error: `offset must be a whole number from 0 to ${MAX_OFFSET}.` };
  return { limit, offset };
}

/** Takes up to limit + 1 rows; the extra row only signals that more exist. */
export function toPage<T>(rows: T[], page: PageRequest): { items: T[]; paging: Paging } {
  const next = page.offset + page.limit;
  const more = rows.length > page.limit && next <= MAX_OFFSET;
  return { items: rows.slice(0, page.limit), paging: { ...page, next_offset: more ? next : null } };
}
