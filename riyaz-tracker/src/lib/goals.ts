import { CATEGORY_LABEL, LEVEL_LABEL, activityLabel, exercise, type Category, type ExerciseId, type Level } from "./categories";
import type { Activity, Session } from "./types";
import { addDays, daysBetween, formatDate } from "./week";

/* Goals a teacher sets: for a whole level (batch goals) or, for Advanced students, for one student
   (personal goals). Progress is always worked out from the practice log, never stored.
     daily_minutes  at least `target` minutes on every day from starts_on to ends_on
     total_minutes  `target` minutes in total over the dates
     practice_days  practise on `target` different days within the dates
   A goal can count only one category or one exercise. */

export const GOAL_KINDS = ["daily_minutes", "total_minutes", "practice_days"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];
export const isGoalKind = (v: unknown): v is GoalKind => typeof v === "string" && (GOAL_KINDS as readonly string[]).includes(v);
export const GOAL_KIND_LABEL: Record<GoalKind, string> = {
  daily_minutes: "Minutes every day",
  total_minutes: "Total minutes",
  practice_days: "Practice days",
};

export type Goal = {
  id: string;
  level: Level | null;
  student_id: string | null;
  kind: GoalKind;
  target: number;
  category: Category | null;
  exercise: ExerciseId | null;
  starts_on: string;
  ends_on: string;
  title: string | null;
  note: string | null;
  created_at: string;
};
export const GOAL_SELECT = "id, level, student_id, kind, target, category, exercise, starts_on, ends_on, title, note, created_at";

export type GoalStatus = "upcoming" | "active" | "achieved" | "missed";
export type GoalProgress = { status: GoalStatus; done: number; of: number; pct: number; summary: string };

const scopeOf = (g: Pick<Goal, "category" | "exercise">) =>
  g.exercise ? activityLabel({ category: exercise(g.exercise).category, exercise: g.exercise }) : g.category ? CATEGORY_LABEL[g.category] : null;

/* "15 min every day", "600 min of Warmup in total", "20 practice days" */
export function describeGoal(g: Goal): string {
  const scope = scopeOf(g);
  const of = scope ? ` of ${scope}` : "";
  if (g.kind === "daily_minutes") return `${g.target} min${of} every day`;
  if (g.kind === "total_minutes") return `${g.target} min${of} in total`;
  return `Practise${scope ? ` ${scope}` : ""} on ${g.target} day${g.target === 1 ? "" : "s"}`;
}
export const goalTitle = (g: Goal) => g.title?.trim() || describeGoal(g);
export const goalDates = (g: Pick<Goal, "starts_on" | "ends_on">) => `${formatDate(g.starts_on, { day: "numeric", month: "short" })} – ${formatDate(g.ends_on)}`;
export const goalAudience = (g: Goal, studentName?: string) => (g.level ? `${LEVEL_LABEL[g.level]} batch` : studentName ?? "Personal goal");

const counts = (g: Pick<Goal, "category" | "exercise">, a: Pick<Activity, "category" | "exercise">) =>
  g.exercise ? a.exercise === g.exercise : g.category ? a.category === g.category : true;

/* Seconds per date that count towards the goal, within its dates */
export function goalSecondsByDate(g: Goal, sessions: Pick<Session, "practice_date" | "practice_activities">[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sessions) {
    if (s.practice_date < g.starts_on || s.practice_date > g.ends_on) continue;
    const sec = s.practice_activities.reduce((t, a) => t + (counts(g, a) ? a.seconds : 0), 0);
    if (sec > 0) out.set(s.practice_date, (out.get(s.practice_date) ?? 0) + sec);
  }
  return out;
}

/* sessions: the student's practice (any range; only the goal's dates count) */
export function goalProgress(g: Goal, sessions: Pick<Session, "practice_date" | "practice_activities">[], today: string): GoalProgress {
  const byDate = goalSecondsByDate(g, sessions);
  const totalDays = daysBetween(g.starts_on, g.ends_on) + 1;
  const daysLeft = today > g.ends_on ? 0 : daysBetween(today < g.starts_on ? g.starts_on : today, g.ends_on) + 1; // including today
  const ended = today > g.ends_on;
  const upcoming = today < g.starts_on;
  const fin = (achieved: boolean, impossible: boolean): GoalStatus => (achieved ? "achieved" : impossible || ended ? "missed" : upcoming ? "upcoming" : "active");

  if (g.kind === "daily_minutes") {
    let met = 0, missedDay = false;
    for (let d = g.starts_on; d <= g.ends_on; d = addDays(d, 1)) {
      if ((byDate.get(d) ?? 0) >= g.target * 60) met++;
      else if (d < today) missedDay = true;
    }
    return { status: fin(met === totalDays, missedDay), done: met, of: totalDays, pct: Math.round((met / totalDays) * 100), summary: `${met} of ${totalDays} days at ${g.target}+ min` };
  }
  if (g.kind === "total_minutes") {
    const mins = Math.floor([...byDate.values()].reduce((a, b) => a + b, 0) / 60);
    return { status: fin(mins >= g.target, false), done: Math.min(mins, g.target), of: g.target, pct: Math.min(100, Math.round((mins / g.target) * 100)), summary: `${mins} of ${g.target} min` };
  }
  const days = byDate.size;
  return { status: fin(days >= g.target, days + daysLeft < g.target), done: Math.min(days, g.target), of: g.target, pct: Math.min(100, Math.round((days / g.target) * 100)), summary: `${days} of ${g.target} days` };
}

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = { upcoming: "Starts soon", active: "In progress", achieved: "Achieved", missed: "Not reached" };
