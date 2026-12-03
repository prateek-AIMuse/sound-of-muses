import { test } from "node:test";
import assert from "node:assert/strict";
import { badgesFor } from "../../src/lib/badges";
import { exercise, type ExerciseId } from "../../src/lib/categories";
import { describeGoal, goalProgress, type Goal } from "../../src/lib/goals";
import { boardRange, buildBoards, currentStreak, isEarly, longestStreak, shortName } from "../../src/lib/leaderboard";
import { DEFAULT_TARGET } from "../../src/lib/stars";
import type { Session } from "../../src/lib/types";

let n = 0;
const ses = (student_id: string, practice_date: string, acts: [ExerciseId, number][], extra: Partial<Session> = {}): Session => ({
  id: `s${++n}`, student_id, source: "manual", practice_date, started_at: null, ended_at: null, notes: null, tanpura_scale: null, edited_at: null, created_at: "",
  practice_activities: acts.map(([ex, min], position) => ({ position, category: exercise(ex).category, exercise: ex, seconds: min * 60, detail: null, raag: null })),
  ...extra,
});
const goal = (g: Partial<Goal>): Goal => ({
  id: "g", level: "beginner", student_id: null, kind: "daily_minutes", target: 15, category: null, exercise: null,
  starts_on: "2026-12-01", ends_on: "2026-12-05", title: null, note: null, created_at: "", ...g,
});

test("daily-minutes goals need the target on every day", () => {
  const g = goal({});
  const s = ["01", "02", "03"].map((d) => ses("a", `2026-12-${d}`, [["om_riyaaz", 15]]));
  assert.deepEqual(goalProgress(g, s, "2026-12-03"), { status: "active", done: 3, of: 5, pct: 60, summary: "3 of 5 days at 15+ min" });
  // a short day already passed: the goal can't be reached
  assert.equal(goalProgress(g, [...s, ses("a", "2026-12-04", [["om_riyaaz", 10]])], "2026-12-05").status, "missed");
  const all = ["01", "02", "03", "04", "05"].map((d) => ses("a", `2026-12-${d}`, [["om_riyaaz", 8], ["karaoke", 8]]));
  assert.equal(goalProgress(g, all, "2026-12-05").status, "achieved");
  assert.equal(goalProgress(g, [], "2026-11-20").status, "upcoming");
});

test("goals can count one category or one exercise", () => {
  const s = [ses("a", "2026-12-01", [["om_riyaaz", 20], ["alankars", 10], ["sthayi", 30]])];
  assert.equal(goalProgress(goal({ kind: "total_minutes", target: 30, category: "warmup" }), s, "2026-12-02").status, "achieved");
  assert.equal(goalProgress(goal({ kind: "total_minutes", target: 30, exercise: "alankars" }), s, "2026-12-02").summary, "10 of 30 min");
  assert.equal(describeGoal(goal({ kind: "total_minutes", target: 30, exercise: "alankars" })), "30 min of Warmup · Alankars in total");
  assert.equal(describeGoal(goal({})), "15 min every day");
});

test("practice-days goals: missed once there aren't enough days left", () => {
  const g = goal({ kind: "practice_days", target: 4 });
  assert.equal(goalProgress(g, [ses("a", "2026-12-01", [["lip_trill", 1]])], "2026-12-03").status, "active"); // 1 + 3 days left
  assert.equal(goalProgress(g, [ses("a", "2026-12-01", [["lip_trill", 1]])], "2026-12-04").status, "missed"); // 1 + 2 days left
  assert.equal(goalProgress(g, ["01", "02", "04", "04"].map((d) => ses("a", `2026-12-${d}`, [["lip_trill", 1]])), "2026-12-04").summary, "3 of 4 days");
});

test("streaks", () => {
  const d = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-05", "2026-12-06"];
  assert.equal(longestStreak(d), 3);
  assert.equal(currentStreak(d, "2026-12-06"), 2);
  assert.equal(currentStreak(d, "2026-12-07"), 2); // today isn't over yet
  assert.equal(currentStreak(d, "2026-12-08"), 0);
});

test("week and month ranges compare with the same days before", () => {
  const w = boardRange("week", "2026-12-03"); // Thursday
  assert.deepEqual([w.from, w.to, w.prevFrom, w.prevTo], ["2026-11-30", "2026-12-03", "2026-11-23", "2026-11-26"]);
  const m = boardRange("month", "2026-03-31");
  assert.deepEqual([m.from, m.prevFrom, m.prevTo], ["2026-03-01", "2026-02-01", "2026-02-28"]);
});

test("boards rank students, share ties and skip zero", () => {
  const students = [{ id: "a", full_name: "Asha Rao", level: "beginner" as const }, { id: "b", full_name: "Bela", level: "beginner" as const }, { id: "c", full_name: "Chitra", level: "beginner" as const }];
  const sessions = [
    ses("a", "2026-12-01", [["om_riyaaz", 10], ["seven_notes", 5]]),
    ses("a", "2026-12-02", [["sthayi", 20]]),
    ses("b", "2026-12-01", [["lip_trill", 15], ["karaoke", 5]], { source: "live", started_at: "2026-12-01T00:30:00Z" }), // 6:00 IST
    ses("b", "2026-11-24", [["karaoke", 60]]),  // last week: Bela practised less this week
  ];
  const boards = buildBoards(students, sessions, boardRange("week", "2026-12-03"), [DEFAULT_TARGET]);
  const get = (id: string) => boards.find((b) => b.id === id)!.rows.map((r) => [r.student.id, r.value, r.rank]);
  assert.deepEqual(get("warmup"), [["a", 15, 1], ["b", 15, 1]]);
  assert.deepEqual(get("swara"), [["a", 5, 1]]);
  assert.deepEqual(get("consistency"), [["a", 2, 1], ["b", 1, 2]]);
  assert.deepEqual(get("variety"), [["a", 3, 1], ["b", 2, 2]]);
  assert.deepEqual(get("early"), [["b", 1, 1]]);
  assert.deepEqual(get("improved"), [["a", 35, 1]]);
  assert.equal(get("total").length, 2);
  assert.ok(isEarly({ source: "live", started_at: "2026-12-01T00:30:00Z" }));
  assert.ok(!isEarly({ source: "manual", started_at: "2026-12-01T00:30:00Z" }));
  assert.equal(shortName("Ananya Sharma (demo)"), "Ananya S.");
  assert.equal(shortName("Chitra"), "Chitra");
});

test("badges", () => {
  const s = ["01", "02", "03"].map((d) => ses("a", `2026-12-${d}`, [["om_riyaaz", 25]]));
  const b = Object.fromEntries(badgesFor(s, ["om_riyaaz", "lip_trill"], [DEFAULT_TARGET], "2026-12-03").map((x) => [x.id, x]));
  assert.ok(b.first.earned && b.streak3.earned && b.min60.earned && b.threestar.earned);
  assert.ok(!b.streak7.earned && !b.explorer.earned);
  assert.equal(b.explorer.progress, "1 of 2 exercises");
});
