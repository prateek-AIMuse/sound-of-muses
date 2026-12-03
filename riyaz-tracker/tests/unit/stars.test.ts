import { test } from "node:test";
import assert from "node:assert/strict";
import { targetForWeek, weekProgress, type Target } from "../../src/lib/stars";
import { istDate, weekStart, weeksInRange, addDays } from "../../src/lib/week";

const T: Target = { week_start: "2020-01-06", practice_days: 3, weekly_minutes: 45 };
const MON = "2026-11-30";

test("weeks run Monday to Sunday", () => {
  assert.equal(weekStart("2026-11-30"), MON);
  assert.equal(weekStart("2026-12-06"), MON); // Sunday
  assert.equal(weekStart("2026-12-07"), "2026-12-07");
  assert.deepEqual(weeksInRange("2026-12-02", "2026-12-08"), [MON, "2026-12-07"]);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("the week boundary follows India time", () => {
  // Sunday 18:29 UTC = Sunday 23:59 IST; 18:30 UTC = Monday 00:00 IST
  assert.equal(istDate(Date.UTC(2026, 11, 6, 18, 29)), "2026-12-06");
  assert.equal(istDate(Date.UTC(2026, 11, 6, 18, 30)), "2026-12-07");
});

test("several sessions on one day count as one practice day", () => {
  const p = weekProgress([
    { practice_date: "2026-12-01", seconds: 600 },
    { practice_date: "2026-12-01", seconds: 600 },
    { practice_date: "2026-12-01", seconds: 600 },
  ], MON, T);
  assert.equal(p.practiceDays, 1);
  assert.equal(p.seconds, 1800);
  assert.equal(p.stars, 1);
  assert.deepEqual(p.earned, { firstDay: true, days: false, minutes: false });
  assert.equal(p.daysToGo, 2);
  assert.equal(p.minutesToGo, 15);
});

test("three stars for the first day, the day target and the minutes target", () => {
  const p = weekProgress([
    { practice_date: "2026-11-30", seconds: 900 },
    { practice_date: "2026-12-02", seconds: 900 },
    { practice_date: "2026-12-06", seconds: 900 },
    { practice_date: "2026-12-07", seconds: 9000 }, // next week: ignored
  ], MON, T);
  assert.equal(p.stars, 3);
  assert.equal(p.minutesToGo, 0);
});

test("minutes star needs the full target; 44:59 is not 45", () => {
  assert.equal(weekProgress([{ practice_date: MON, seconds: 45 * 60 - 1 }], MON, T).earned.minutes, false);
  assert.equal(weekProgress([{ practice_date: MON, seconds: 45 * 60 }], MON, T).earned.minutes, true);
});

test("zero practice earns no stars", () => {
  const p = weekProgress([], MON, T);
  assert.equal(p.stars, 0);
  assert.equal(p.practiceDays, 0);
});

test("a corrected log changes the stars", () => {
  const before = [{ practice_date: "2026-12-01", seconds: 1800 }, { practice_date: "2026-12-02", seconds: 600 }, { practice_date: "2026-12-03", seconds: 600 }];
  assert.equal(weekProgress(before, MON, T).stars, 3);
  // The student moves one entry onto a day already logged and shortens it
  const after = [{ practice_date: "2026-12-01", seconds: 1800 }, { practice_date: "2026-12-01", seconds: 240 }, { practice_date: "2026-12-03", seconds: 600 }];
  const p = weekProgress(after, MON, T);
  assert.equal(p.practiceDays, 2);
  assert.equal(p.stars, 1);
});

test("targets apply from their week on; earlier weeks keep the old targets", () => {
  const targets: Target[] = [T, { week_start: "2026-12-07", practice_days: 5, weekly_minutes: 100 }];
  assert.equal(targetForWeek(targets, MON).practice_days, 3);
  assert.equal(targetForWeek(targets, "2026-12-07").practice_days, 5);
  assert.equal(targetForWeek(targets, "2027-01-04").weekly_minutes, 100);
  assert.equal(targetForWeek([], MON).weekly_minutes, 45);
});
