import { CATEGORIES, type Category } from "./categories";
import { targetForWeek, weekProgress, type Target, type WeekProgress } from "./stars";
import { sessionSeconds, type Session, type Student } from "./types";
import { addDays, istDate, weekStart, weeksInRange } from "./week";

/* Reports for the academy. Every figure for a period is measured against the same roster: the students
   enrolled during that period (enrolled on or before its last day and not archived before its first day),
   plus anyone who logged practice in it. Students with no practice are always listed, with zeros. */

export function inRoster(s: Student, from: string, to: string, practised = false): boolean {
  if (practised) return true;
  if (s.enrolled_on > to) return false;
  return !s.archived_at || istDate(new Date(s.archived_at)) >= from;
}

export const emptyCategories = () => Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;

export type StudentSummary = {
  student: Student;
  practiceDays: number;
  sessions: number;
  seconds: number;
  stars: number;              // stars from every week that overlaps the period
  maxStars: number;
  lastPractice: string | null;
  byCategory: Record<Category, number>;
  week: WeekProgress | null;  // set when the period is exactly one week
};

/* sessions must cover every full week overlapping [from, to] so the stars are right */
export function summarize(students: Student[], sessions: Session[], from: string, to: string, targets: Target[], lastPractice: Map<string, string> = new Map()): StudentSummary[] {
  const byStudent = new Map<string, Session[]>();
  for (const s of sessions) { const l = byStudent.get(s.student_id); if (l) l.push(s); else byStudent.set(s.student_id, [s]); }
  const weeks = weeksInRange(from, to);
  const singleWeek = weeks.length === 1 && from === weeks[0] && to === addDays(weeks[0], 6);

  const out: StudentSummary[] = [];
  for (const student of students) {
    const mine = byStudent.get(student.id) ?? [];
    const inPeriod = mine.filter((s) => s.practice_date >= from && s.practice_date <= to);
    if (!inRoster(student, from, to, inPeriod.length > 0)) continue;
    const byCategory = emptyCategories();
    let seconds = 0;
    for (const s of inPeriod) for (const a of s.practice_activities) { byCategory[a.category] += a.seconds; seconds += a.seconds; }
    const entries = mine.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
    const progress = weeks.map((w) => weekProgress(entries, w, targetForWeek(targets, w)));
    const latestLoaded = mine.reduce<string | null>((m, s) => (!m || s.practice_date > m ? s.practice_date : m), null);
    const known = lastPractice.get(student.id) ?? null;
    out.push({
      student,
      practiceDays: new Set(inPeriod.map((s) => s.practice_date)).size,
      sessions: inPeriod.length,
      seconds,
      stars: progress.reduce((a, p) => a + p.stars, 0),
      maxStars: weeks.length * 3,
      lastPractice: known && (!latestLoaded || known > latestLoaded) ? known : latestLoaded,
      byCategory,
      week: singleWeek ? progress[0] : null,
    });
  }
  return out.sort((a, b) => a.student.full_name.localeCompare(b.student.full_name) || a.student.code.localeCompare(b.student.code));
}

export type WeekKpis = { roster: number; practised: number; metDays: number; metBoth: number; zero: number };

export function weekKpis(rows: StudentSummary[]): WeekKpis {
  const k = { roster: rows.length, practised: 0, metDays: 0, metBoth: 0, zero: 0 };
  for (const r of rows) {
    const w = r.week;
    if (!w) continue;
    if (w.practiceDays > 0) k.practised++; else k.zero++;
    if (w.earned.days) k.metDays++;
    if (w.earned.days && w.earned.minutes) k.metBoth++;
  }
  return k;
}

export function academyCategories(rows: StudentSummary[]): Record<Category, number> {
  const t = emptyCategories();
  for (const r of rows) for (const c of CATEGORIES) t[c] += r.byCategory[c];
  return t;
}

/* Week-by-week figures for one student, oldest first */
export function weeklyTrend(sessions: Session[], lastMonday: string, weeks: number, targets: Target[]): WeekProgress[] {
  const entries = sessions.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
  const out: WeekProgress[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const w = addDays(weekStart(lastMonday), -7 * i);
    out.push(weekProgress(entries, w, targetForWeek(targets, w)));
  }
  return out;
}
