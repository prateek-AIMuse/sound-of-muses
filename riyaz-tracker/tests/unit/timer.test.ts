import { test } from "node:test";
import assert from "node:assert/strict";
import { finish, pause, reopen, restore, resume, sessionDate, startSession, switchCategory, toActivities, totalMs, totals } from "../../src/lib/timer";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 1, 4, 0, 0); // 09:30 IST

test("switching categories gives time only to the active category", () => {
  let s = startSession("stu", "warmup", T0, "c1");
  s = switchCategory(s, "seven_notes", T0 + 5 * MIN);
  s = switchCategory(s, "alankars", T0 + 15 * MIN);
  s = finish(s, T0 + 30 * MIN);
  const t = totals(s, T0 + 99 * MIN); // time after Finish is never counted
  assert.equal(t.warmup, 5 * MIN);
  assert.equal(t.seven_notes, 10 * MIN);
  assert.equal(t.alankars, 15 * MIN);
  assert.equal(t.bandish + t.song, 0);
  assert.deepEqual(toActivities(s, T0 + 99 * MIN).map((a) => [a.category, a.seconds]), [["warmup", 300], ["seven_notes", 600], ["alankars", 900]]);
  assert.equal(totalMs(s, T0 + 99 * MIN), 30 * MIN);
});

test("paused time is excluded", () => {
  let s = startSession("stu", "warmup", T0, "c1");
  s = pause(s, T0 + 4 * MIN);
  s = resume(s, T0 + 20 * MIN);           // 16 min paused
  s = switchCategory(s, "song", T0 + 26 * MIN);
  s = pause(s, T0 + 30 * MIN);
  assert.equal(totals(s, T0 + 60 * MIN).warmup, 10 * MIN);
  assert.equal(totals(s, T0 + 60 * MIN).song, 4 * MIN);
  s = finish(s, T0 + 90 * MIN);           // finishing while paused adds nothing
  assert.equal(totalMs(s, T0 + 90 * MIN), 14 * MIN);
});

test("switching while paused changes the category that resumes", () => {
  let s = startSession("stu", "warmup", T0, "c1");
  s = pause(s, T0 + 2 * MIN);
  s = switchCategory(s, "bandish", T0 + 3 * MIN);
  s = resume(s, T0 + 10 * MIN);
  s = finish(s, T0 + 13 * MIN);
  const t = totals(s, 0);
  assert.equal(t.warmup, 2 * MIN);
  assert.equal(t.bandish, 3 * MIN);
});

test("returning to a category adds up into one activity, in academy order", () => {
  let s = startSession("stu", "song", T0, "c1");
  s = switchCategory(s, "warmup", T0 + 1 * MIN);
  s = switchCategory(s, "song", T0 + 3 * MIN);
  s = finish(s, T0 + 6 * MIN);
  assert.deepEqual(toActivities(s, 0).map((a) => [a.category, a.seconds]), [["warmup", 120], ["song", 240]]);
});

test("the running timer is restored from storage after a refresh", () => {
  let s = startSession("stu", "warmup", T0, "c1");
  s = switchCategory(s, "seven_notes", T0 + 5 * MIN);
  const back = restore(JSON.stringify(s));
  assert.ok(back);
  assert.equal(totals(back, T0 + 8 * MIN).seven_notes, 3 * MIN);
  assert.equal(back.clientId, "c1");
  assert.equal(restore("{oops"), null);
  assert.equal(restore(JSON.stringify({ v: 2 })), null);
});

test("reopening after Finish resumes from a pause without counting the gap", () => {
  let s = finish(startSession("stu", "warmup", T0, "c1"), T0 + 5 * MIN);
  s = resume(reopen(s), T0 + 9 * MIN);
  s = finish(s, T0 + 10 * MIN);
  assert.equal(totals(s, 0).warmup, 6 * MIN);
});

test("details are saved with their category; raag only for Bandish", () => {
  let s = startSession("stu", "bandish", T0, "c1");
  s = { ...s, details: { bandish: { detail: " Eri aali ", raag: "Yaman" }, song: { detail: "x", raag: "ignored" } } };
  s = switchCategory(s, "song", T0 + MIN);
  s = finish(s, T0 + 2 * MIN);
  assert.deepEqual(toActivities(s, 0), [
    { category: "bandish", seconds: 60, detail: "Eri aali", raag: "Yaman" },
    { category: "song", seconds: 60, detail: "x", raag: undefined },
  ]);
});

test("a live session is dated by India time", () => {
  // 20:00 UTC on 1 Dec is 01:30 on 2 Dec in India
  assert.equal(sessionDate(startSession("stu", "warmup", Date.UTC(2026, 11, 1, 20, 0), "c")), "2026-12-02");
});
