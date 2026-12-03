import { test } from "node:test";
import assert from "node:assert/strict";
import { finish, pause, reopen, restore, resume, sessionDate, startSession, switchExercise, toActivities, totalMs, totals } from "../../src/lib/timer";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 1, 4, 0, 0); // 09:30 IST

test("switching exercises gives time only to the active exercise", () => {
  let s = startSession("stu", "om_riyaaz", T0, "c1");
  s = switchExercise(s, "seven_notes", T0 + 5 * MIN);
  s = switchExercise(s, "alankars", T0 + 15 * MIN);
  s = finish(s, T0 + 30 * MIN);
  const t = totals(s, T0 + 99 * MIN); // time after Finish is never counted
  assert.equal(t.om_riyaaz, 5 * MIN);
  assert.equal(t.seven_notes, 10 * MIN);
  assert.equal(t.alankars, 15 * MIN);
  assert.equal(t.sthayi, undefined);
  assert.deepEqual(toActivities(s, T0 + 99 * MIN).map((a) => [a.category, a.exercise, a.seconds]),
    [["warmup", "seven_notes", 600], ["warmup", "om_riyaaz", 300], ["warmup", "alankars", 900]]);
  assert.equal(totalMs(s, T0 + 99 * MIN), 30 * MIN);
});

test("paused time is excluded", () => {
  let s = startSession("stu", "lip_trill", T0, "c1");
  s = pause(s, T0 + 4 * MIN);
  s = resume(s, T0 + 20 * MIN);           // 16 min paused
  s = switchExercise(s, "karaoke", T0 + 26 * MIN);
  s = pause(s, T0 + 30 * MIN);
  assert.equal(totals(s, T0 + 60 * MIN).lip_trill, 10 * MIN);
  assert.equal(totals(s, T0 + 60 * MIN).karaoke, 4 * MIN);
  s = finish(s, T0 + 90 * MIN);           // finishing while paused adds nothing
  assert.equal(totalMs(s, T0 + 90 * MIN), 14 * MIN);
});

test("switching while paused changes the exercise that resumes", () => {
  let s = startSession("stu", "om_riyaaz", T0, "c1");
  s = pause(s, T0 + 2 * MIN);
  s = switchExercise(s, "sthayi", T0 + 3 * MIN);
  s = resume(s, T0 + 10 * MIN);
  s = finish(s, T0 + 13 * MIN);
  const t = totals(s, 0);
  assert.equal(t.om_riyaaz, 2 * MIN);
  assert.equal(t.sthayi, 3 * MIN);
});

test("returning to an exercise adds up into one activity, in academy order", () => {
  let s = startSession("stu", "feeling", T0, "c1");
  s = switchExercise(s, "hmm_riyaaz", T0 + 1 * MIN);
  s = switchExercise(s, "feeling", T0 + 3 * MIN);
  s = finish(s, T0 + 6 * MIN);
  assert.deepEqual(toActivities(s, 0).map((a) => [a.exercise, a.seconds]), [["hmm_riyaaz", 120], ["feeling", 240]]);
});

test("the running timer is restored from storage after a refresh", () => {
  let s = startSession("stu", "om_riyaaz", T0, "c1");
  s = switchExercise(s, "seven_notes", T0 + 5 * MIN);
  const back = restore(JSON.stringify(s));
  assert.ok(back);
  assert.equal(totals(back, T0 + 8 * MIN).seven_notes, 3 * MIN);
  assert.equal(back.clientId, "c1");
  assert.equal(restore("{oops"), null);
  assert.equal(restore(JSON.stringify({ v: 2 })), null);
  // a timer saved before exercises existed is not restored
  assert.equal(restore(JSON.stringify({ ...s, v: 1, active: "warmup", stretches: [{ category: "warmup", from: T0, to: T0 + MIN }] })), null);
});

test("reopening after Finish resumes from a pause without counting the gap", () => {
  let s = finish(startSession("stu", "om_riyaaz", T0, "c1"), T0 + 5 * MIN);
  s = resume(reopen(s), T0 + 9 * MIN);
  s = finish(s, T0 + 10 * MIN);
  assert.equal(totals(s, 0).om_riyaaz, 6 * MIN);
});

test("details are saved with their exercise; raag only where it applies", () => {
  let s = startSession("stu", "antara", T0, "c1");
  s = { ...s, details: { antara: { detail: " Eri aali ", raag: "Yaman" }, karaoke: { detail: "x", raag: "ignored" } } };
  s = switchExercise(s, "karaoke", T0 + MIN);
  s = finish(s, T0 + 2 * MIN);
  assert.deepEqual(toActivities(s, 0), [
    { category: "bandish", exercise: "antara", seconds: 60, detail: "Eri aali", raag: "Yaman" },
    { category: "song", exercise: "karaoke", seconds: 60, detail: "x", raag: undefined },
  ]);
});

test("a live session is dated by India time", () => {
  // 20:00 UTC on 1 Dec is 01:30 on 2 Dec in India
  assert.equal(sessionDate(startSession("stu", "om_riyaaz", Date.UTC(2026, 11, 1, 20, 0), "c")), "2026-12-02");
});
