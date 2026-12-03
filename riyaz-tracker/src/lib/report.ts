import type { SupabaseClient } from "@supabase/supabase-js";
import { summarize, weekKpis, academyCategories } from "./analytics";
import type { Period } from "./period";
import { fetchAll, getSessions, getTargets } from "./queries";
import type { Student } from "./types";
import { addDays, weekStart } from "./week";

/* Everything the admin overview and the summary export need for a period, read as the signed-in admin */
export async function loadReport(db: SupabaseClient, period: Period) {
  const [students, targets, sessions, last] = await Promise.all([
    fetchAll<Student>((a, b) => db.from("students").select("*").order("full_name").order("id").range(a, b)),
    getTargets(db),
    /* whole weeks, so stars are right even for a range that starts or ends mid-week */
    getSessions(db, { from: weekStart(period.from), to: addDays(weekStart(period.to), 6) }),
    fetchAll<{ student_id: string; last_practice: string }>((a, b) => db.from("student_last_practice").select("student_id, last_practice").order("student_id").range(a, b)),
  ]);
  const lastPractice = new Map(last.map((l) => [l.student_id, l.last_practice]));
  const rows = summarize(students, sessions, period.from, period.to, targets, lastPractice);
  return { students, targets, sessions, rows, kpis: weekKpis(rows), categories: academyCategories(rows), hasDemo: students.some((s) => s.is_demo) };
}
