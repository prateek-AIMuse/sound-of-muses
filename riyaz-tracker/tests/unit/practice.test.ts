import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePractice } from "../../src/lib/practice";

const SID = "6f1c1a8e-2b7d-4e5f-9a0b-1c2d3e4f5a6b";
const base = { student_id: SID, source: "manual", practice_date: "2026-12-03", activities: [{ category: "song", seconds: 600, raag: "x" }, { category: "warmup", seconds: 300 }] };

test("valid entry is normalised into category order; raag kept only for Bandish", () => {
  const r = validatePractice(base, "2026-12-03");
  assert.ok("value" in r);
  assert.deepEqual(r.value.activities, [{ category: "warmup", seconds: 300, detail: undefined, raag: undefined }, { category: "song", seconds: 600, detail: undefined, raag: undefined }]);
});
test("future dates are refused", () => {
  assert.deepEqual(validatePractice({ ...base, practice_date: "2026-12-04" }, "2026-12-03"), { error: "Practice can't be logged for a future date." });
});
test("zero-minute categories are dropped; all-zero is refused", () => {
  const r = validatePractice({ ...base, activities: [{ category: "warmup", seconds: 0 }, { category: "bandish", seconds: 60, detail: "Eri aali", raag: "Yaman" }] }, "2026-12-03");
  assert.ok("value" in r && r.value.activities.length === 1 && r.value.activities[0].raag === "Yaman");
  assert.ok("error" in validatePractice({ ...base, activities: [{ category: "warmup", seconds: 0 }] }, "2026-12-03"));
});
test("unknown categories, duplicates and bad scales are refused", () => {
  assert.ok("error" in validatePractice({ ...base, activities: [{ category: "dance", seconds: 60 }] }, "2026-12-03"));
  assert.ok("error" in validatePractice({ ...base, activities: [{ category: "song", seconds: 60 }, { category: "song", seconds: 60 }] }, "2026-12-03"));
  assert.ok("error" in validatePractice({ ...base, tanpura_scale: "H" }, "2026-12-03"));
  assert.ok("value" in validatePractice({ ...base, tanpura_scale: "Csharp" }, "2026-12-03"));
});
