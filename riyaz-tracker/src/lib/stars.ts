import { weekStart } from "./week";

/* Weekly stars (Monday–Sunday, India time), up to three a week:
     1. the first practice day of the week
     2. reaching the practice-day target
     3. reaching the weekly minutes target
   Practice days are distinct dates, so several sessions on one day count once. */

export type Target = { week_start: string; practice_days: number; weekly_minutes: number };
export type PracticeEntry = { practice_date: string; seconds: number };

export const DEFAULT_TARGET: Target = { week_start: "2020-01-06", practice_days: 3, weekly_minutes: 45 };

/* The target in force for a week: the latest change made on or before that week */
export function targetForWeek(targets: Target[], monday: string): Target {
  let best: Target | null = null;
  for (const t of targets) if (t.week_start <= monday && (!best || t.week_start > best.week_start)) best = t;
  return best ?? DEFAULT_TARGET;
}

export type WeekProgress = {
  week_start: string;
  target: Target;
  practiceDays: number;
  dates: string[];
  seconds: number;
  stars: number;
  earned: { firstDay: boolean; days: boolean; minutes: boolean };
  daysToGo: number;       // practice days still needed for the day star
  minutesToGo: number;    // whole minutes still needed for the minutes star
};

export function weekProgress(entries: PracticeEntry[], monday: string, target: Target): WeekProgress {
  const dates = new Set<string>();
  let seconds = 0;
  for (const e of entries) {
    if (weekStart(e.practice_date) !== monday || e.seconds <= 0) continue;
    dates.add(e.practice_date);
    seconds += e.seconds;
  }
  const practiceDays = dates.size;
  const earned = {
    firstDay: practiceDays >= 1,
    days: practiceDays >= target.practice_days,
    minutes: seconds >= target.weekly_minutes * 60,
  };
  return {
    week_start: monday,
    target,
    practiceDays,
    dates: [...dates].sort(),
    seconds,
    stars: Number(earned.firstDay) + Number(earned.days) + Number(earned.minutes),
    earned,
    daysToGo: Math.max(0, target.practice_days - practiceDays),
    minutesToGo: Math.max(0, Math.ceil((target.weekly_minutes * 60 - seconds) / 60)),
  };
}
