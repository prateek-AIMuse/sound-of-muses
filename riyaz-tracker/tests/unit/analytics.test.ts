import { test } from "node:test";
import assert from "node:assert/strict";
import { academyCategories, summarize, weekKpis, weeklyTrend } from "../../src/lib/analytics";
import type { Session, Student } from "../../src/lib/types";
import { DEFAULT_TARGET } from "../../src/lib/stars";
import { exercise, type ExerciseId } from "../../src/lib/categories";

const MON = "2026-11-30", SUN = "2026-12-06";
const stu = (id: string, name: string, extra: Partial<Student> = {}): Student => ({
  id, code: id.toUpperCase(), full_name: name, email: `${id}@example.com`, user_id: null, enrolled_on: "2026-01-01",
  archived_at: null, is_demo: false, username: null, phone: null, whatsapp_ok: false, level: "beginner", custom_plan: false, created_at: "2026-01-01T00:00:00Z", ...extra,
});
let n = 0;
const ses = (student_id: string, practice_date: string, acts: [ExerciseId, number][]): Session => ({
  id: `s${++n}`, student_id, source: "manual", practice_date, started_at: null, ended_at: null, notes: null, tanpura_scale: null, edited_at: null, created_at: "",
  practice_activities: acts.map(([ex, min], position) => ({ position, category: exercise(ex).category, exercise: ex, seconds: min * 60, detail: null, raag: null })),
});

const students = [
  stu("a", "Asha Rao"),
  stu("b", "Asha Rao"),                                      // same name, different student
  stu("c", "Chitra"),                                        // never practises
  stu("d", "Dev", { enrolled_on: "2026-12-10" }),           // joins after the week
  stu("e", "Esha", { archived_at: "2026-11-20T10:00:00Z" }), // left before the week
  stu("f", "Farah", { archived_at: "2026-12-03T10:00:00Z" }), // left during the week: still counted
];
const sessions = [
  ses("a", "2026-12-01", [["om_riyaaz", 5], ["seven_notes", 10], ["alankars", 15]]),
  ses("a", "2026-12-01", [["karaoke", 10]]),
  ses("a", "2026-12-03", [["sthayi", 10]]),
  ses("a", "2026-12-05", [["lip_trill", 5]]),
  ses("b", "2026-12-02", [["feeling", 20]]),
  ses("b", "2026-11-25", [["feeling", 60]]), // previous week
];

test("weekly report: same roster for counts, zero-practice students included", () => {
  const rows = summarize(students, sessions, MON, SUN, [DEFAULT_TARGET]);
  assert.deepEqual(rows.map((r) => r.student.id), ["a", "b", "c", "f"]);
  const a = rows.find((r) => r.student.id === "a")!;
  assert.equal(a.practiceDays, 3);
  assert.equal(a.sessions, 4);
  assert.equal(a.seconds, 55 * 60);
  assert.equal(a.stars, 3);
  const b = rows.find((r) => r.student.id === "b")!;
  assert.equal(b.stars, 1);
  assert.equal(b.lastPractice, "2026-12-02");
  const c = rows.find((r) => r.student.id === "c")!;
  assert.equal(c.seconds, 0);
  assert.equal(c.stars, 0);
  assert.equal(c.lastPractice, null);
  assert.deepEqual(weekKpis(rows), { roster: 4, practised: 2, metDays: 1, metBoth: 1, zero: 2 });
});

test("a student who practised is counted even if enrolled later", () => {
  const rows = summarize(students, [...sessions, ses("d", "2026-12-04", [["lip_trill", 5]])], MON, SUN, [DEFAULT_TARGET]);
  assert.ok(rows.some((r) => r.student.id === "d"));
});

test("category breakdown for the academy", () => {
  const t = academyCategories(summarize(students, sessions, MON, SUN, [DEFAULT_TARGET]));
  assert.deepEqual(t, { warmup: 2100, bandish: 600, alaap: 0, taan: 0, song: 1800 });
});

test("date range sums stars across the weeks it touches", () => {
  const rows = summarize(students, sessions, "2026-11-23", SUN, [DEFAULT_TARGET]);
  const b = rows.find((r) => r.student.id === "b")!;
  assert.equal(b.stars, 2 + 1);   // last week: 1 day + 60 min; this week: 1 day
  assert.equal(b.maxStars, 6);
  assert.equal(b.week, null);
});

test("weekly trend is oldest first", () => {
  const t = weeklyTrend(sessions.filter((s) => s.student_id === "b"), MON, 3, [DEFAULT_TARGET]);
  assert.deepEqual(t.map((w) => [w.week_start, w.stars]), [["2026-11-16", 0], ["2026-11-23", 2], [MON, 1]]);
});
