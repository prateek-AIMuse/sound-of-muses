import type { Level } from "./categories";
import { boardRange, buildBoards, type Board, type BoardPeriod, type PeriodRange } from "./leaderboard";
import { fetchAll, getSessions, getTargets } from "./queries";
import { createAdminClient } from "./supabase/server";
import type { Student } from "./types";
import { weekStart } from "./week";

/* Boards need everyone's practice at a level, which students can't read directly, so this runs with the
   service key. It returns only names and the board figures. Archived students never appear; demo students
   only appear for teachers. */
export async function loadBoards(level: Level, period: BoardPeriod, today: string, opts: { includeDemo: boolean }): Promise<{ range: PeriodRange; boards: Board[]; count: number }> {
  const db = createAdminClient();
  const range = boardRange(period, today);
  const targetsP = getTargets(db);
  const students = await fetchAll<Pick<Student, "id" | "full_name" | "level" | "is_demo">>((a, b) => {
    let q = db.from("students").select("id, full_name, level, is_demo").eq("level", level).is("archived_at", null);
    if (!opts.includeDemo) q = q.eq("is_demo", false);
    return q.order("id").range(a, b);
  });
  const from = [range.prevFrom, weekStart(range.from)].sort()[0];
  const [targets, sessions] = await Promise.all([
    targetsP,
    students.length ? getSessions(db, { from, to: range.to, studentIds: students.map((s) => s.id) }) : Promise.resolve([]),
  ]);
  return { range, boards: buildBoards(students, sessions, range, targets), count: students.length };
}
