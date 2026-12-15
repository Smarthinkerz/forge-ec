// lib/supabase/paging.ts
// Supabase returns at most 1000 rows per request (its default "max rows"),
// with no error when more exist. Reads that add up an org's history must ask
// page by page, or a busy org silently gets totals from part of its data.

export const PAGE_SIZE = 1000;
/** Upper bound per read, so one very large org cannot exhaust the server. */
export const MAX_ROWS = 20_000;

type Page = PromiseLike<{ data: unknown; error: { message?: string } | null }>;

/**
 * Reads pages until a short page or MAX_ROWS. page(from, to) must use a total
 * order (a unique last sort column), otherwise rows can repeat or go missing
 * between pages. Throws on a database error; never returns a partial result.
 */
export async function fetchAllPages<T>(label: string, page: (from: number, to: number) => Page): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`${label}: ${error.message ?? "query failed"}`);
    const rows = (data as T[] | null) ?? [];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return out;
}
