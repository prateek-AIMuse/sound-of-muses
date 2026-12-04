import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanParam, explainWaError, firstName, listSome, mergeSummaries, reminderDue, waNumber, weekSoFar } from "../../src/lib/whatsapp";

test("phone numbers become WhatsApp numbers; 10 digits are Indian", () => {
  assert.equal(waNumber("98765 43210"), "919876543210");
  assert.equal(waNumber("098765-43210"), "919876543210");
  assert.equal(waNumber("+91 98765 43210"), "919876543210");
  assert.equal(waNumber("0091 9876543210"), "919876543210");
  assert.equal(waNumber("+1 (415) 555-0123"), "14155550123");
  assert.equal(waNumber("+44 7700 900123"), "447700900123");
  assert.equal(waNumber("919876543210"), "919876543210");
  assert.equal(waNumber("12345"), null);
  assert.equal(waNumber("91987654"), null);
  assert.equal(waNumber(""), null);
  assert.equal(waNumber(null), null);
});

test("several changes for a student become one sentence", () => {
  assert.equal(mergeSummaries(["a new goal"]), "a new goal");
  assert.equal(mergeSummaries(["a new goal", "your practice plan", "a new goal"]), "a new goal; and your practice plan");
  assert.equal(mergeSummaries([]), "new riyaz");
  assert.equal(listSome(["A", "B", "C"]), "A, B and C");
  assert.equal(listSome(["A", "B", "C", "D", "E", "F"]), "A, B, C, D and 2 more");
  assert.equal(listSome(["A"]), "A");
});

test("template values are single-line and bounded", () => {
  assert.equal(cleanParam("one\ntwo\t three    four"), "one two three four");
  assert.equal(cleanParam("x".repeat(700)).length, 600);
  assert.equal(firstName("Ananya Sharma (demo)"), "Ananya");
  assert.equal(weekSoFar(1, 3, 20, 45), "1 of 3 practice days and 20 of 45 minutes");
  assert.equal(weekSoFar(2, 3, 62, 45), "2 of 3 practice days and 62 minutes, target met");
  assert.equal(weekSoFar(4, 3, 30, 45), "4 practice days, target met, and 30 of 45 minutes");
});

test("the reminder is due from 6 pm Saturday, India time", () => {
  assert.equal(reminderDue(new Date("2026-12-05T12:29:00Z")), false); // Sat 5:59 pm IST
  assert.equal(reminderDue(new Date("2026-12-05T12:30:00Z")), true);  // Sat 6:00 pm IST
  assert.equal(reminderDue(new Date("2026-12-05T18:29:00Z")), true);  // Sat 11:59 pm IST
  assert.equal(reminderDue(new Date("2026-12-05T18:30:00Z")), false); // Sun midnight IST
  assert.equal(reminderDue(new Date("2026-12-04T13:00:00Z")), false); // Friday evening
});

test("WhatsApp errors are explained", () => {
  assert.match(explainWaError(190, "expired"), /token/);
  assert.match(explainWaError(131026, "x"), /isn't on WhatsApp/);
  assert.match(explainWaError(132001, "x"), /template/);
  assert.equal(explainWaError(undefined, "HTTP 500"), "HTTP 500");
});
