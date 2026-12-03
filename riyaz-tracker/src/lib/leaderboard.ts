import { SWARA_EXERCISES } from "./categories";
import { targetForWeek, weekProgress, type Target } from "./stars";
import { sessionSeconds, type Session, type Student } from "./types";
import { addDays, daysBetween, formatDate, formatWeek, weekStart, weeksInRange } from "./week";

/* Recognition boards. Students compete only with others at their own level, over this week or this month
   (India time). Every board is worked out from the practice log. */

export type BoardPeriod = "week" | "month";
export const isBoardPeriod = (v: unknown): v is BoardPeriod => v === "week" || v === "month";

export type PeriodRange = { kind: BoardPeriod; from: string; to: string; label: string; prevFrom: string; prevTo: string; elapsed: number };

/* The current week or month up to today, and the same number of days at the start of the one before */
export function boardRange(kind: BoardPeriod, today: string): PeriodRange {
  const from = kind === "week" ? weekStart(today) : `${today.slice(0, 8)}01`;
  const elapsed = daysBetween(from, today) + 1;
  const prevFrom = kind === "week" ? addDays(from, -7) : `${addDays(from, -1).slice(0, 8)}01`;
  const prevEnd = addDays(from, -1);
  const prevTo = addDays(prevFrom, elapsed - 1) > prevEnd ? prevEnd : addDays(prevFrom, elapsed - 1);
  const label = kind === "week" ? `Week of ${formatWeek(from)}` : formatDate(from, { month: "long", year: "numeric" });
  return { kind, from, to: today, label, prevFrom, prevTo, elapsed };
}

/* Consecutive practice days */
export function longestStreak(dates: Iterable<string>): number {
  const sorted = [...new Set(dates)].sort();
  let best = 0, run = 0, prev = "";
  for (const d of sorted) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
/* The run that is still going: it includes today, or ends yesterday (today isn't over yet) */
export function currentStreak(dates: Iterable<string>, today: string): number {
  const set = new Set(dates);
  let d = set.has(today) ? today : addDays(today, -1), n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* A live session that started before 7 am, India time */
export const isEarly = (s: Pick<Session, "source" | "started_at">) => {
  if (s.source !== "live" || !s.started_at) return false;
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date(s.started_at)));
  return h >= 3 && h < 7;
};

type Ctx = { mine: Session[]; prev: Session[]; range: PeriodRange; targets: Target[] };
const secondsWhere = (ss: Session[], keep: (a: Session["practice_activities"][number]) => boolean) =>
  ss.reduce((t, s) => t + s.practice_activities.reduce((u, a) => u + (keep(a) ? a.seconds : 0), 0), 0);
const mins = (sec: number) => Math.floor(sec / 60);

export type BoardDef = { id: string; title: string; what: string; unit: string; icon: string; value: (c: Ctx) => number };

export const BOARDS: BoardDef[] = [
  { id: "total", title: "Riyaz Ratna", what: "Most minutes of riyaz", unit: "min", icon: "💎", value: (c) => mins(c.mine.reduce((t, s) => t + sessionSeconds(s), 0)) },
  { id: "warmup", title: "Warm-up Champion", what: "Most minutes of warm-up", unit: "min", icon: "🔥", value: (c) => mins(secondsWhere(c.mine, (a) => a.category === "warmup")) },
  { id: "swara", title: "Swara Sadhak", what: "Most minutes of swara practice (7 Notes, Alankars, Swar Vistar)", unit: "min", icon: "🎼", value: (c) => mins(secondsWhere(c.mine, (a) => !!a.exercise && SWARA_EXERCISES.includes(a.exercise))) },
  { id: "consistency", title: "Nitya Riyazi", what: "Most consistent: longest run of practice days in a row", unit: "days in a row", icon: "📅", value: (c) => longestStreak(c.mine.map((s) => s.practice_date)) },
  { id: "variety", title: "Sarvagun", what: "Widest variety: most different exercises practised", unit: "exercises", icon: "🌈", value: (c) => new Set(c.mine.flatMap((s) => s.practice_activities.map((a) => a.exercise ?? `general:${a.category}`))).size },
  { id: "taan", title: "Taan Tez", what: "Most minutes of taan", unit: "min", icon: "⚡", value: (c) => mins(secondsWhere(c.mine, (a) => a.category === "taan")) },
  { id: "early", title: "Early Riser", what: "Most live sessions started before 7 am", unit: "sessions", icon: "🌅", value: (c) => c.mine.filter(isEarly).length },
  {
    id: "improved", title: "Rising Star", what: "Biggest jump in minutes over the same days last period", unit: "min more", icon: "🚀",
    value: (c) => mins(c.mine.reduce((t, s) => t + sessionSeconds(s), 0)) - mins(c.prev.reduce((t, s) => t + sessionSeconds(s), 0)),
  },
  {
    id: "stars", title: "Star Collector", what: "Most weekly stars", unit: "stars", icon: "⭐",
    value: (c) => {
      const entries = c.mine.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
      return weeksInRange(c.range.from, c.range.to).reduce((t, w) => t + weekProgress(entries, w, targetForWeek(c.targets, w)).stars, 0);
    },
  },
];
export const boardById = (id: string) => BOARDS.find((b) => b.id === id);

export type BoardRow = { student: Pick<Student, "id" | "full_name" | "level">; value: number; rank: number };
export type Board = BoardDef & { rows: BoardRow[] };

/* sessions: everything from range.prevFrom (or the Monday before range.from, for stars) to range.to */
export function buildBoards(students: Pick<Student, "id" | "full_name" | "level">[], sessions: Session[], range: PeriodRange, targets: Target[]): Board[] {
  const byStudent = new Map<string, Session[]>();
  for (const s of sessions) { const l = byStudent.get(s.student_id); if (l) l.push(s); else byStudent.set(s.student_id, [s]); }
  return BOARDS.map((b) => {
    const scored = students.map((student) => {
      const all = byStudent.get(student.id) ?? [];
      const ctx: Ctx = {
        mine: all.filter((s) => s.practice_date >= range.from && s.practice_date <= range.to),
        prev: all.filter((s) => s.practice_date >= range.prevFrom && s.practice_date <= range.prevTo),
        range, targets,
      };
      return { student, value: b.value(ctx) };
    }).filter((r) => r.value > 0).sort((x, y) => y.value - x.value || x.student.full_name.localeCompare(y.student.full_name));
    // Ties share a rank (1, 2, 2, 4)
    const rows = scored.map((r, i) => ({ ...r, rank: i > 0 && scored[i - 1].value === r.value ? 0 : i + 1 }));
    for (let i = 1; i < rows.length; i++) if (!rows[i].rank) rows[i].rank = rows[i - 1].rank;
    return { ...b, rows };
  });
}

/* What other students see: first name and initial, e.g. "Ananya S." */
export function shortName(full: string): string {
  const parts = full.replace(/\s*\(demo\)\s*$/i, "").trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

export const MEDAL = ["🥇", "🥈", "🥉"];
