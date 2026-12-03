import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePractice } from "../../src/lib/practice";

const SID = "6f1c1a8e-2b7d-4e5f-9a0b-1c2d3e4f5a6b";
const base = { student_id: SID, source: "manual", practice_date: "2026-12-03", activities: [{ exercise: "karaoke", seconds: 600, raag: "x" }, { exercise: "om_riyaaz", seconds: 300 }] };

test("valid entry is normalised into academy order; the category follows the exercise; raag only where it applies", () => {
  const r = validatePractice(base, "2026-12-03");
  assert.ok("value" in r);
  assert.deepEqual(r.value.activities, [
    { category: "warmup", exercise: "om_riyaaz", seconds: 300, detail: undefined, raag: undefined },
    { category: "song", exercise: "karaoke", seconds: 600, detail: undefined, raag: undefined },
  ]);
  // a wrong category sent with an exercise is corrected
  const w = validatePractice({ ...base, activities: [{ category: "song", exercise: "alankars", seconds: 60 }] }, "2026-12-03");
  assert.ok("value" in w && w.value.activities[0].category === "warmup");
});
test("older entries without an exercise keep their category", () => {
  const r = validatePractice({ ...base, activities: [{ category: "bandish", seconds: 60, raag: "Yaman" }, { exercise: "sthayi", seconds: 60, raag: "Bhoop" }] }, "2026-12-03");
  assert.ok("value" in r);
  assert.deepEqual(r.value.activities.map((a) => [a.category, a.exercise, a.raag]), [["bandish", null, "Yaman"], ["bandish", "sthayi", "Bhoop"]]);
});
test("future dates are refused", () => {
  assert.deepEqual(validatePractice({ ...base, practice_date: "2026-12-04" }, "2026-12-03"), { error: "Practice can't be logged for a future date." });
});
test("zero-minute exercises are dropped; all-zero is refused", () => {
  const r = validatePractice({ ...base, activities: [{ exercise: "lip_trill", seconds: 0 }, { exercise: "swar_vistar", seconds: 60, detail: "Around Ga", raag: "Yaman" }] }, "2026-12-03");
  assert.ok("value" in r && r.value.activities.length === 1 && r.value.activities[0].raag === "Yaman");
  assert.ok("error" in validatePractice({ ...base, activities: [{ exercise: "lip_trill", seconds: 0 }] }, "2026-12-03"));
});
test("unknown exercises, duplicates and bad scales are refused", () => {
  assert.ok("error" in validatePractice({ ...base, activities: [{ category: "dance", seconds: 60 }] }, "2026-12-03"));
  assert.ok("error" in validatePractice({ ...base, activities: [{ exercise: "tap_dance", seconds: 60 }] }, "2026-12-03"));
  assert.ok("error" in validatePractice({ ...base, activities: [{ exercise: "feeling", seconds: 60 }, { exercise: "feeling", seconds: 60 }] }, "2026-12-03"));
  assert.ok("error" in validatePractice({ ...base, tanpura_scale: "H" }, "2026-12-03"));
  assert.ok("value" in validatePractice({ ...base, tanpura_scale: "Csharp" }, "2026-12-03"));
});
