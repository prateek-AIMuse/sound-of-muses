import assert from "node:assert/strict";
import { test } from "node:test";
import { authErrorMessage, loginEmail, normUsername, passwordProblem, phoneProblem, signupProblem, usernameProblem } from "../../src/lib/accounts";

test("usernames: lowercase letters, numbers, dots, dashes, underscores; 3 to 30 characters", () => {
  assert.equal(normUsername("  Asha.Rao "), "asha.rao");
  for (const ok of ["asha", "asha.rao", "a_r-2", "123"]) assert.equal(usernameProblem(ok), null, ok);
  for (const bad of ["", "as", ".asha", "asha rao", "asha@rao", "a".repeat(31), "ásha"]) assert.ok(usernameProblem(bad), bad);
  assert.equal(loginEmail("asha.rao"), "asha.rao@users.riyaztracker.com");
});

test("passwords: 8 to 72 characters, and the two must match", () => {
  assert.ok(passwordProblem("short"));
  assert.equal(passwordProblem("longenough"), null);
  assert.match(passwordProblem("longenough", "longenougH")!, /match/);
  assert.ok(passwordProblem("x".repeat(73)));
});

test("phone is optional and loosely checked", () => {
  assert.equal(phoneProblem(""), null);
  for (const ok of ["+91 98765 43210", "9876543210", "(022) 2345-6789"]) assert.equal(phoneProblem(ok), null, ok);
  for (const bad of ["call me", "12", "98765x43210"]) assert.ok(phoneProblem(bad), bad);
});

test("sign-up needs names, a valid email, a username and matching passwords", () => {
  const good = { firstName: "Asha", lastName: "Rao", email: "asha@example.com", phone: "", username: "asha", password: "riyaz2026", confirm: "riyaz2026" };
  assert.equal(signupProblem(good), null);
  assert.match(signupProblem({ ...good, lastName: "" })!, /first and last name/);
  assert.match(signupProblem({ ...good, email: "asha" })!, /email/);
  assert.match(signupProblem({ ...good, phone: "abc" })!, /phone/);
  assert.match(signupProblem({ ...good, username: "a b" })!, /username/);
  assert.match(signupProblem({ ...good, confirm: "nope" })!, /match/);
});

test("Supabase errors read plainly", () => {
  assert.match(authErrorMessage("A user with this email address has already been registered"), /username is taken/);
  assert.match(authErrorMessage("Invalid login credentials"), /don't match/);
});
