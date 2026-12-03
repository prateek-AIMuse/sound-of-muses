import { sortExercises, type ExerciseId } from "./categories";
import { currentStreak, isEarly, longestStreak } from "./leaderboard";
import { targetForWeek, weekProgress, type Target } from "./stars";
import { sessionSeconds, type Session } from "./types";
import { weekStart } from "./week";

/* Milestones a student keeps for good, worked out from all their practice */
export type Badge = { id: string; icon: string; title: string; how: string; earned: boolean; progress?: string };

export function badgesFor(sessions: Session[], plan: ExerciseId[], targets: Target[], today: string): Badge[] {
  const dates = sessions.filter((s) => sessionSeconds(s) > 0).map((s) => s.practice_date);
  const longest = longestStreak(dates);
  const minutes = Math.floor(sessions.reduce((t, s) => t + sessionSeconds(s), 0) / 60);
  const entries = sessions.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
  const threeStar = [...new Set(dates.map(weekStart))].some((w) => weekProgress(entries, w, targetForWeek(targets, w)).stars === 3);
  const done = new Set(sessions.flatMap((s) => s.practice_activities.map((a) => a.exercise)).filter((e): e is ExerciseId => !!e));
  const todo = sortExercises(plan).filter((e) => !done.has(e));
  const early = sessions.filter(isEarly).length;
  const streak = (n: number, title: string): Badge => ({ id: `streak${n}`, icon: n >= 30 ? "🏔️" : n >= 7 ? "🔥" : "✨", title, how: `Practise ${n} days in a row`, earned: longest >= n, progress: longest < n ? `Best so far: ${longest} · now ${currentStreak(dates, today)}` : undefined });
  const time = (n: number, icon: string, title: string): Badge => ({ id: `min${n}`, icon, title, how: `${n >= 60 ? `${n / 60} hour${n === 60 ? "" : "s"}` : `${n} min`} of riyaz in all`, earned: minutes >= n, progress: minutes < n ? `${minutes} of ${n} min` : undefined });
  return [
    { id: "first", icon: "🎵", title: "First Riyaz", how: "Log your first practice", earned: dates.length > 0 },
    streak(3, "Hat-trick"),
    streak(7, "Saptak Week"),
    streak(30, "Tapasya"),
    time(60, "⏱️", "First Hour"),
    time(600, "🎶", "Ten Hours"),
    time(3000, "🏆", "Fifty Hours"),
    { id: "threestar", icon: "⭐", title: "Three-Star Week", how: "Earn all three stars in one week", earned: threeStar },
    { id: "explorer", icon: "🧭", title: "Explorer", how: "Practise every exercise in your plan", earned: plan.length > 0 && todo.length === 0, progress: plan.length && todo.length ? `${plan.length - todo.length} of ${plan.length} exercises` : undefined },
    { id: "early", icon: "🌅", title: "Brahma Muhurta", how: "5 live sessions started before 7 am", earned: early >= 5, progress: early < 5 ? `${early} of 5` : undefined },
  ];
}
