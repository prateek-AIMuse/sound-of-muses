import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TARGET, type Target } from "./stars";
import { SESSION_SELECT, type Session } from "./types";

/* Supabase returns at most 1,000 rows per request, so reports page through everything */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

export async function getTargets(db: SupabaseClient): Promise<Target[]> {
  const { data } = await db.from("star_targets").select("week_start, practice_days, weekly_minutes").order("week_start");
  return data?.length ? (data as Target[]) : [DEFAULT_TARGET];
}

export function getSessions(db: SupabaseClient, opts: { from?: string; to?: string; studentIds?: string[] }) {
  return fetchAll<Session>((a, b) => {
    let q = db.from("practice_sessions").select(SESSION_SELECT);
    if (opts.from) q = q.gte("practice_date", opts.from);
    if (opts.to) q = q.lte("practice_date", opts.to);
    if (opts.studentIds) q = q.in("student_id", opts.studentIds);
    return q.order("practice_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b);
  });
}
