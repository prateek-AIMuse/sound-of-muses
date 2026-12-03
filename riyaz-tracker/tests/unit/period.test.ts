import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePeriod } from "../../src/lib/period";

test("defaults to this week; any date picks its week", () => {
  assert.deepEqual([parsePeriod({}, "2026-12-03").from, parsePeriod({}, "2026-12-03").to], ["2026-11-30", "2026-12-06"]);
  assert.equal(parsePeriod({ week: "2026-12-10" }).week, "2026-12-07");
});
test("date ranges are ordered; a full week range is a week", () => {
  const r = parsePeriod({ from: "2026-12-20", to: "2026-12-01" });
  assert.deepEqual([r.from, r.to, r.week], ["2026-12-01", "2026-12-20", null]);
  assert.equal(parsePeriod({ from: "2026-11-30", to: "2026-12-06" }).week, "2026-11-30");
});
