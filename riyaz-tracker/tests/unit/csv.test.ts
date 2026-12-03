import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, parseRosterCsv, toCsv } from "../../src/lib/csv";

test("parses quoted fields, BOM and CRLF", () => {
  assert.deepEqual(parseCsv('﻿name,email\r\n"Sharma, Asha",asha@example.com\r\n"Say ""hi""",b@x.io\r\n'), [
    ["name", "email"], ["Sharma, Asha", "asha@example.com"], ['Say "hi"', "b@x.io"],
  ]);
});

test("roster with a header in any order, first/last names, and duplicates by name kept", () => {
  const r = parseRosterCsv("Email,First Name,Last Name\nASHA@Example.com,Asha,Rao\nmeera@example.com,Asha,Rao\n,,\nbad,Nobody,\n");
  assert.deepEqual(r.rows, [
    { line: 2, full_name: "Asha Rao", email: "asha@example.com" },
    { line: 3, full_name: "Asha Rao", email: "meera@example.com" },
  ]);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /Line 5/);
});

test("roster without a header finds the email column", () => {
  const r = parseRosterCsv("Kabir Singh;kabir@example.com\nTara;tara@example.com");
  assert.deepEqual(r.rows.map((x) => x.full_name), ["Kabir Singh", "Tara"]);
});

test("roster that has no emails is refused", () => {
  assert.equal(parseRosterCsv("a,b\nc,d").rows.length, 0);
  assert.equal(parseRosterCsv("a,b\nc,d").errors.length, 1);
});

test("CSV export escapes and neutralises formulas", () => {
  const out = toCsv(["a", "b"], [["=SUM(A1)", 'x "y", z'], [-5, null]]);
  assert.equal(out, '﻿a,b\r\n\'=SUM(A1),"x ""y"", z"\r\n-5,\r\n');
});
