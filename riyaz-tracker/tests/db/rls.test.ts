/* Runs against a local Supabase (`npx supabase start` in riyaz-tracker/), never a live project.
   Checks the database rules: students reach only their own records, saves are idempotent,
   no future dates, and star targets change only for future weeks. */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays, todayIst, weekStart } from "../../src/lib/week";

const URL = process.env.SUPABASE_TEST_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_TEST_ANON_KEY ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
const SERVICE = process.env.SUPABASE_TEST_SERVICE_KEY ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";
if (!/127\.0\.0\.1|localhost/.test(URL)) throw new Error("Database tests only run against a local Supabase");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const svc = createClient(URL, SERVICE, opts);
const run = Date.now().toString(36);
const today = todayIst();

async function login(email: string): Promise<{ db: SupabaseClient; uid: string }> {
  const password = "test-password-123";
  const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const db = createClient(URL, ANON, opts);
  const { error: e2 } = await db.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { db, uid: data.user.id };
}
async function addStudent(name: string, email: string, user_id: string | null, extra: object = {}) {
  const { data, error } = await svc.from("students").insert({ full_name: name, email, user_id, ...extra }).select().single();
  if (error) throw error;
  return data as { id: string; code: string };
}
const session = (student_id: string, extra: object = {}) => ({
  student_id, source: "manual", practice_date: today,
  activities: [{ category: "warmup", seconds: 300 }, { category: "seven_notes", seconds: 600, detail: "Sa Re Ga Ma Pa Dha Ni" }, { category: "alankars", seconds: 900 }],
  ...extra,
});

let asha: { db: SupabaseClient; uid: string }, ravi: { db: SupabaseClient; uid: string }, admin: { db: SupabaseClient; uid: string };
let ashaStu: { id: string }, ashaSibling: { id: string }, raviStu: { id: string }, archived: { id: string };

before(async () => {
  asha = await login(`asha-${run}@example.com`);
  ravi = await login(`ravi-${run}@example.com`);
  admin = await login(`admin-${run}@example.com`);
  await svc.from("admins").insert({ user_id: admin.uid, email: `admin-${run}@example.com` });
  ashaStu = await addStudent("Asha Rao", `asha-${run}@example.com`, asha.uid);
  ashaSibling = await addStudent("Asha Rao", `asha-${run}@example.com`, asha.uid); // same name and email, separate student
  raviStu = await addStudent("Ravi", `ravi-${run}@example.com`, ravi.uid);
  archived = await addStudent("Ravi (old)", `ravi-${run}@example.com`, ravi.uid, { archived_at: new Date().toISOString() });
});

test("students with the same name get separate ids and codes", async () => {
  const { data } = await asha.db.from("students").select("id, code, full_name");
  assert.equal(data!.length, 2);
  assert.notEqual(data![0].code, data![1].code);
});

test("a session saves with its activities and a derived total", async () => {
  const { data: id, error } = await asha.db.rpc("save_practice_session", { p: session(ashaStu.id, { notes: "Felt good", tanpura_scale: "Csharp" }) });
  assert.ifError(error);
  const { data } = await asha.db.from("practice_sessions").select("id, notes, tanpura_scale, practice_activities(category, seconds, detail, position)").eq("id", id).single();
  assert.equal(data!.practice_activities.length, 3);
  assert.equal(data!.practice_activities.reduce((a: number, x: { seconds: number }) => a + x.seconds, 0), 1800);
  assert.equal(data!.tanpura_scale, "Csharp");
});

test("a retried Finish saves the session only once", async () => {
  const client_id = crypto.randomUUID();
  const p = session(ashaStu.id, { source: "live", client_id, started_at: new Date().toISOString(), ended_at: new Date().toISOString() });
  const results = await Promise.all([1, 2, 3].map(() => asha.db.rpc("save_practice_session", { p })));
  results.forEach((r) => assert.ifError(r.error));
  assert.equal(new Set(results.map((r) => r.data)).size, 1);
  const { count } = await svc.from("practice_sessions").select("id", { count: "exact", head: true }).eq("client_id", client_id);
  assert.equal(count, 1);
});

test("students see only their own records", async () => {
  await ravi.db.rpc("save_practice_session", { p: session(raviStu.id) });
  const { data: stu } = await ravi.db.from("students").select("id");
  assert.deepEqual(new Set(stu!.map((s) => s.id)), new Set([raviStu.id, archived.id]));
  const { data: ses } = await ravi.db.from("practice_sessions").select("student_id");
  assert.ok(ses!.length > 0 && ses!.every((s) => s.student_id === raviStu.id));
  const { data: acts } = await ravi.db.from("practice_activities").select("session_id, practice_sessions(student_id)");
  assert.ok(acts!.every((a) => (a.practice_sessions as unknown as { student_id: string }).student_id === raviStu.id));
  const { data: other } = await ravi.db.from("practice_sessions").select("id").eq("student_id", ashaStu.id);
  assert.equal(other!.length, 0);
});

test("students cannot write to another student's record", async () => {
  const { error } = await ravi.db.rpc("save_practice_session", { p: session(ashaStu.id) });
  assert.ok(error, "insert for someone else must fail");
  const { data: ashaSession } = await svc.from("practice_sessions").select("id").eq("student_id", ashaStu.id).limit(1).single();
  const { error: e2 } = await ravi.db.rpc("save_practice_session", { p: { ...session(raviStu.id), id: ashaSession!.id } });
  assert.ok(e2, "editing someone else's session must fail");
  const { data: del } = await ravi.db.from("practice_sessions").delete().eq("id", ashaSession!.id).select();
  assert.equal(del!.length, 0);
  const { error: e3 } = await ravi.db.from("practice_sessions").update({ student_id: raviStu.id }).eq("id", ashaSession!.id);
  const { data: still } = await svc.from("practice_sessions").select("student_id").eq("id", ashaSession!.id).single();
  assert.equal(still!.student_id, ashaStu.id, String(e3));
});

test("students cannot change the roster or make themselves admin", async () => {
  await ravi.db.from("students").update({ full_name: "Hacked" }).eq("id", raviStu.id);
  const { data } = await svc.from("students").select("full_name").eq("id", raviStu.id).single();
  assert.equal(data!.full_name, "Ravi");
  const { error } = await ravi.db.from("students").insert({ full_name: "New", email: "x@example.com", user_id: ravi.uid });
  assert.ok(error);
  const { error: e2 } = await ravi.db.from("admins").insert({ user_id: ravi.uid, email: "x" });
  assert.ok(e2);
  const { error: e3 } = await ravi.db.from("star_targets").insert({ week_start: addDays(weekStart(today), 14), practice_days: 1, weekly_minutes: 1 });
  assert.ok(e3);
});

test("an archived student keeps history but can't add practice", async () => {
  const { error } = await ravi.db.rpc("save_practice_session", { p: session(archived.id) });
  assert.ok(error);
});

test("a signed-out visitor sees nothing", async () => {
  const anon = createClient(URL, ANON, opts);
  const { data } = await anon.from("practice_sessions").select("id");
  assert.equal(data!.length, 0);
  const { data: s } = await anon.from("students").select("id");
  assert.equal(s!.length, 0);
});

test("future dates are refused, today is fine", async () => {
  const { error } = await asha.db.rpc("save_practice_session", { p: session(ashaStu.id, { practice_date: addDays(today, 1) }) });
  assert.ok(error);
  assert.match(error!.message, /future/);
});

test("a correction replaces the activities", async () => {
  const { data: id } = await asha.db.rpc("save_practice_session", { p: session(ashaSibling.id) });
  const { error } = await asha.db.rpc("save_practice_session", { p: { id, student_id: ashaSibling.id, practice_date: addDays(today, -1), activities: [{ category: "song", seconds: 120, detail: "Lag jaa gale" }] } });
  assert.ifError(error);
  const { data } = await asha.db.from("practice_sessions").select("practice_date, edited_at, practice_activities(category, seconds)").eq("id", id).single();
  assert.equal(data!.practice_date, addDays(today, -1));
  assert.ok(data!.edited_at);
  assert.deepEqual(data!.practice_activities, [{ category: "song", seconds: 120 }]);
  const { error: e2 } = await asha.db.rpc("save_practice_session", { p: { id, student_id: ashaSibling.id, practice_date: today, activities: [] } });
  assert.ok(e2, "a session needs at least one activity");
});

test("admins read everything and set targets only for future weeks", async () => {
  const { data } = await admin.db.from("practice_sessions").select("student_id");
  const ids = new Set(data!.map((s) => s.student_id));
  assert.ok(ids.has(ashaStu.id) && ids.has(raviStu.id));
  const thisWeek = weekStart(today);
  const { error } = await admin.db.from("star_targets").insert({ week_start: thisWeek, practice_days: 4, weekly_minutes: 60 });
  assert.ok(error, "this week's target is fixed");
  const future = addDays(thisWeek, 7 * 40 + 7 * (Number(run.slice(-2).replace(/\D/g, "") || 0) % 50));
  const { error: e2 } = await admin.db.from("star_targets").upsert({ week_start: future, practice_days: 4, weekly_minutes: 60 });
  assert.ifError(e2);
  const { error: e3 } = await admin.db.from("star_targets").delete().eq("week_start", "2020-01-06");
  const { count } = await svc.from("star_targets").select("week_start", { count: "exact", head: true }).eq("week_start", "2020-01-06");
  assert.equal(count, 1, String(e3));
  await svc.from("star_targets").delete().eq("week_start", future);
});

test("nobody can create a login through the public API: only the server can", async () => {
  const anon = createClient(URL, ANON, opts);
  const { data, error } = await anon.auth.signUp({ email: `intruder-${run}@users.riyaztracker.com`, password: "intruder-pass-1" });
  assert.ok(error, "public sign-up must be refused");
  assert.equal(data.user, null);
});

test("a student can't make themselves a teacher or change their own login details", async () => {
  const { error } = await asha.db.from("admins").insert({ user_id: asha.uid, username: `asha${run}`, full_name: "Asha" });
  assert.ok(error);
  await asha.db.from("students").update({ username: "hijack", user_id: ravi.uid }).eq("id", ashaStu.id);
  const { data } = await svc.from("students").select("username, user_id").eq("id", ashaStu.id).single();
  assert.equal(data!.user_id, asha.uid);
  assert.notEqual(data!.username, "hijack");
});

test("usernames are unique and well formed", async () => {
  const u = `user.${run}`;
  await svc.from("students").update({ username: u }).eq("id", raviStu.id);
  const dup = await svc.from("students").update({ username: u }).eq("id", ashaStu.id);
  assert.ok(dup.error, "duplicate username refused");
  const bad = await svc.from("students").update({ username: "Not Valid" }).eq("id", ashaStu.id);
  assert.ok(bad.error, "badly formed username refused");
});
