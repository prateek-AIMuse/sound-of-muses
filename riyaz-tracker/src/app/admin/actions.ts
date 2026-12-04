"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { parseRosterCsv } from "@/lib/csv";
import { DEMO_STUDENTS, demoSessions } from "@/lib/demo";
import { emailOk, normName, normUsername, passwordProblem, phoneProblem, usernameProblem } from "@/lib/accounts";
import { createLogin, deleteLogin, updateLogin } from "@/lib/logins";
import { planFor } from "@/lib/plans";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL, LEVEL_LABEL, exercise, isCategory, isExercise, isLevel, sortExercises, type Level } from "@/lib/categories";
import { describeGoal, goalDates, isGoalKind, type Goal } from "@/lib/goals";
import { flushOutbox, queueAssignment, queueWeeklyReminders, type FlushResult } from "@/lib/messaging";
import { firstName, listSome, sendTemplate, waConfig, waConfigured, waNumber, weekSoFar } from "@/lib/whatsapp";
import type { Student } from "@/lib/types";
import { addDays, isIsoDate, todayIst, weekStart } from "@/lib/week";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function done(to: string, msg: string, kind: "ok" | "error" = "ok"): never {
  revalidatePath("/admin", "layout");
  const [path, hash] = to.split("#");
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}${hash ? "#" + hash : ""}`);
}
const ROSTER = "/admin/students";
/* " 12 students will get a WhatsApp message." when messages were queued */
const told = (n: number | null) => (n ? ` ${n} student${n === 1 ? "" : "s"} will get a WhatsApp message.` : "");
const planText = (list: string[]) => `your practice plan, ${list.length} exercise${list.length === 1 ? "" : "s"}: ${listSome(list.map((e) => isExercise(e) ? exercise(e).label : e))}`;
const sameList = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const levelOf = (f: FormData): Level => { const l = str(f, "level"); return isLevel(l) ? l : "beginner"; };
/* Where to go after a form: an admin page the form named, or a default */
const backTo = (f: FormData, fallback: string) => { const b = str(f, "back"); return /^\/admin(\/[\w\-/]*)?(\?[\w=&%-]*)?(#[\w-]+)?$/.test(b) ? b : fallback; };

export async function addStudent(form: FormData) {
  await requireAdmin();
  const full_name = str(form, "full_name").replace(/\s+/g, " "), email = str(form, "email").toLowerCase();
  const enrolled = str(form, "enrolled_on");
  if (!full_name) done(ROSTER, "Enter the student's name.", "error");
  if (!emailOk(email)) done(ROSTER, "Enter a valid email address.", "error");
  const db = await createClient();
  const { data, error } = await db.from("students").insert({ full_name, email, level: levelOf(form), ...(isIsoDate(enrolled) ? { enrolled_on: enrolled } : {}) }).select().single();
  if (error) done(ROSTER, `Couldn't add the student: ${error.message}`, "error");
  const sameName = await db.from("students").select("id", { count: "exact", head: true }).eq("full_name", full_name).is("archived_at", null);
  let msg = `Added ${full_name} (${data.code}).`;
  if ((sameName.count ?? 0) > 1) msg += ` Another student is also called ${full_name}; their ids keep them separate.`;
  done(ROSTER, msg);
}

/* Imports name + email rows. A row matching an existing active student (same name and email) is skipped. */
export async function importRoster(form: FormData) {
  await requireAdmin();
  const file = form.get("file");
  let text = str(form, "pasted");
  if (file instanceof File && file.size) {
    if (file.size > 2_000_000) done(ROSTER, "That file is too big. Use a CSV under 2 MB.", "error");
    text = await file.text();
  }
  if (!text) done(ROSTER, "Choose a CSV file, or paste the roster.", "error");
  const { rows, errors } = parseRosterCsv(text);
  if (!rows.length) done(ROSTER, `Nothing imported. ${errors.slice(0, 3).join(" ")}`, "error");

  const db = await createClient();
  const { data: existing } = await db.from("students").select("full_name, email").is("archived_at", null).eq("is_demo", false);
  const key = (n: string, e: string) => `${n.toLowerCase()}|${e}`;
  const seen = new Set((existing ?? []).map((s) => key(s.full_name, s.email)));
  const fresh = rows.filter((r) => { const k = key(r.full_name, r.email); if (seen.has(k)) return false; seen.add(k); return true; });
  const enrolled = str(form, "enrolled_on"), level = levelOf(form);

  let added: Student[] = [];
  if (fresh.length) {
    const { data, error } = await db.from("students").insert(fresh.map((r) => ({ full_name: r.full_name, email: r.email, level, ...(isIsoDate(enrolled) ? { enrolled_on: enrolled } : {}) }))).select();
    if (error) done(ROSTER, `Import failed, nothing was added: ${error.message}`, "error");
    added = data as Student[];
  }
  let msg = `Imported ${added.length} student${added.length === 1 ? "" : "s"}.`;
  if (rows.length - fresh.length) msg += ` Skipped ${rows.length - fresh.length} already on the roster.`;
  if (errors.length) msg += ` ${errors.length} row${errors.length === 1 ? "" : "s"} couldn't be read: ${errors.slice(0, 3).join(" ")}${errors.length > 3 ? " …" : ""}`;
  done(ROSTER, msg, added.length ? "ok" : "error");
}

/* Name, email and phone corrections. The login (username and password) is managed separately. */
export async function updateStudent(form: FormData) {
  await requireAdmin();
  const id = str(form, "id"), full_name = normName(form.get("full_name")), email = str(form, "email").toLowerCase(), phone = normName(form.get("phone"));
  if (!full_name || !emailOk(email)) done(ROSTER, "Enter a name and a valid email.", "error");
  const bad = phoneProblem(phone);
  if (bad) done(ROSTER, bad, "error");
  const whatsapp_ok = form.get("whatsapp_ok") === "on" && !!phone;
  const { error } = await (await createClient()).from("students").update({ full_name, email, phone: phone || null, whatsapp_ok, ...(form.has("level") ? { level: levelOf(form) } : {}) }).eq("id", id);
  done(ROSTER, error ? `Couldn't save: ${error.message}` : `Saved ${full_name}.`, error ? "error" : "ok");
}

/* Creates a student's login, or changes its username or password. A password set here is temporary:
   the student chooses their own the next time they sign in. This is also how forgotten passwords are reset. */
export async function saveStudentLogin(form: FormData) {
  await requireAdmin();
  const id = str(form, "id"), username = normUsername(form.get("username")), password = String(form.get("password") ?? "");
  const bad = usernameProblem(username) ?? (password ? passwordProblem(password) : null);
  if (bad) done(ROSTER, bad, "error");
  const svc = createAdminClient();
  const { data: s } = await svc.from("students").select("id, full_name, user_id, username, is_demo").eq("id", id).single();
  if (!s) done(ROSTER, "That student wasn't found.", "error");
  if (s.is_demo) done(ROSTER, "Demo students can't sign in.", "error");

  if (s.user_id) {
    if (username === s.username && !password) done(ROSTER, "Nothing to change: enter a new username or a new password.", "error");
    const e = await updateLogin(s.user_id, { username, ...(password ? { password, mustChange: true } : {}) });
    if (e) done(ROSTER, `Couldn't update the login: ${e}`, "error");
    await svc.from("students").update({ username }).eq("user_id", s.user_id);
    const parts = [username !== s.username ? `username is now ${username}` : "", password ? "a temporary password is set; they'll choose their own when they next sign in" : ""].filter(Boolean);
    done(ROSTER, `${s.full_name}: ${parts.join(", and ")}.`);
  }
  if (!password) done(ROSTER, "Set a temporary password to create the login.", "error");
  const login = await createLogin(username, password, true);
  if (login.error !== undefined) done(ROSTER, `Couldn't create the login: ${login.error}`, "error");
  const { error } = await svc.from("students").update({ user_id: login.userId, username }).eq("id", id);
  if (error) { await deleteLogin(login.userId!); done(ROSTER, `Couldn't create the login: ${error.message}`, "error"); }
  done(ROSTER, `Login created for ${s.full_name}: username ${username}. Give them the temporary password; they'll choose their own when they first sign in.`);
}

/* Archiving keeps all practice history; archived students stop appearing in weeks after they left */
export async function setArchived(form: FormData) {
  await requireAdmin();
  const archive = form.get("archive") === "1";
  const { data, error } = await (await createClient()).from("students").update({ archived_at: archive ? new Date().toISOString() : null }).eq("id", str(form, "id")).select("full_name").single();
  done(ROSTER, error ? `Couldn't update: ${error.message}` : `${data.full_name} ${archive ? "archived. Their practice history is kept." : "restored to the roster."}`, error ? "error" : "ok");
}

export async function addDemoData() {
  await requireAdmin();
  const svc = createAdminClient();
  const { count } = await svc.from("students").select("id", { count: "exact", head: true }).eq("is_demo", true);
  if (count) done(ROSTER, "Demo data is already loaded.");
  const today = todayIst();
  const { data: studs, error } = await svc.from("students").insert(DEMO_STUDENTS.map((s, i) => ({
    full_name: `${s.name} (demo)`, email: `demo-${i + 1}@example.invalid`, level: s.level, is_demo: true, enrolled_on: addDays(weekStart(today), -7 * 8),
  }))).select("id");
  if (error || !studs) done(ROSTER, `Couldn't add demo data: ${error?.message}`, "error");
  const sessions = demoSessions(today);
  const { data: rows, error: e2 } = await svc.from("practice_sessions").insert(sessions.map((s) => ({ student_id: studs[s.studentIndex].id, practice_date: s.practice_date, source: s.source }))).select("id");
  if (e2 || !rows) done(ROSTER, `Couldn't add demo practice: ${e2?.message}`, "error");
  const acts = sessions.flatMap((s, i) => s.activities.map((a, position) => ({ ...a, position, session_id: rows[i].id })));
  const { error: e3 } = await svc.from("practice_activities").insert(acts);
  done(ROSTER, e3 ? `Demo activities failed: ${e3.message}` : `Added ${studs.length} demo students and ${rows.length} demo sessions.`, e3 ? "error" : "ok");
}

export async function removeDemoData() {
  await requireAdmin();
  const { error } = await createAdminClient().from("students").delete().eq("is_demo", true);
  done(ROSTER, error ? `Couldn't remove demo data: ${error.message}` : "Demo students and their practice were removed.", error ? "error" : "ok");
}

/* Targets apply from a future Monday; past and current weeks keep the targets they had */
export async function setTargets(form: FormData) {
  const me = await requireAdmin();
  const week = str(form, "week_start"), days = Number(str(form, "practice_days")), mins = Number(str(form, "weekly_minutes"));
  const firstAllowed = addDays(weekStart(todayIst()), 7);
  if (!isIsoDate(week) || weekStart(week) !== week || week < firstAllowed) done("/admin/settings", "Choose a future week.", "error");
  if (!Number.isInteger(days) || days < 1 || days > 7) done("/admin/settings", "Practice days must be between 1 and 7.", "error");
  if (!Number.isInteger(mins) || mins < 1 || mins > 10080) done("/admin/settings", "Weekly minutes must be a whole number above 0.", "error");
  const { error } = await (await createClient()).from("star_targets").upsert({ week_start: week, practice_days: days, weekly_minutes: mins, set_by: me.userId, set_at: new Date().toISOString() });
  done("/admin/settings", error ? `Couldn't save: ${error.message}` : "Targets saved.", error ? "error" : "ok");
}

export async function removeTarget(form: FormData) {
  await requireAdmin();
  const { error } = await (await createClient()).from("star_targets").delete().eq("week_start", str(form, "week_start"));
  done("/admin/settings", error ? `Couldn't remove: ${error.message}` : "Scheduled change removed.", error ? "error" : "ok");
}

/* ---------- Teachers ---------- */
const TEACHERS = "/admin/teachers";

export async function addTeacher(form: FormData) {
  await requireAdmin();
  const full_name = normName(form.get("full_name")), username = normUsername(form.get("username"));
  const email = str(form, "email").toLowerCase(), password = String(form.get("password") ?? "");
  if (!full_name) done(TEACHERS, "Enter the teacher's name.", "error");
  if (email && !emailOk(email)) done(TEACHERS, "Enter a valid email, or leave it blank.", "error");
  const bad = usernameProblem(username) ?? passwordProblem(password);
  if (bad) done(TEACHERS, bad, "error");
  const login = await createLogin(username, password, true);
  if (login.error !== undefined) done(TEACHERS, `Couldn't add the teacher: ${login.error}`, "error");
  const { error } = await createAdminClient().from("admins").insert({ user_id: login.userId, username, full_name, email: email || null });
  if (error) { await deleteLogin(login.userId!); done(TEACHERS, `Couldn't add the teacher: ${error.message}`, "error"); }
  done(TEACHERS, `${full_name} can now sign in as a teacher with username ${username} and the temporary password you chose. They'll pick their own password at first sign-in.`);
}

export async function resetTeacherPassword(form: FormData) {
  await requireAdmin();
  const userId = str(form, "user_id"), password = String(form.get("password") ?? "");
  const bad = passwordProblem(password);
  if (bad) done(TEACHERS, bad, "error");
  const { data: t } = await createAdminClient().from("admins").select("full_name, username").eq("user_id", userId).single();
  if (!t?.username) done(TEACHERS, "That teacher wasn't found.", "error");
  const e = await updateLogin(userId, { username: t.username, password, mustChange: true });
  done(TEACHERS, e ? `Couldn't reset the password: ${e}` : `Temporary password set for ${t.full_name}. They'll choose their own when they next sign in.`, e ? "error" : "ok");
}

export async function removeTeacher(form: FormData) {
  const me = await requireAdmin();
  const userId = str(form, "user_id");
  if (userId === me.userId) done(TEACHERS, "You can't remove yourself. Ask another teacher to do it.", "error");
  const svc = createAdminClient();
  const { data: t } = await svc.from("admins").select("full_name").eq("user_id", userId).single();
  if (!t) done(TEACHERS, "That teacher wasn't found.", "error");
  await svc.from("admins").delete().eq("user_id", userId);
  const { count } = await svc.from("students").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (!count) await deleteLogin(userId);
  done(TEACHERS, `${t.full_name} is no longer a teacher${count ? "; their student login still works" : " and their login was removed"}.`);
}

/* ---------- Levels, practice plans and goals ---------- */

export async function setStudentLevel(form: FormData) {
  await requireAdmin();
  const id = str(form, "id"), level = levelOf(form);
  const back = backTo(form, `/admin/students/${id}`);
  const db = await createClient();
  const { data: before } = await db.from("students").select("level, custom_plan").eq("id", id).maybeSingle();
  const { error } = await db.from("students").update({ level }).eq("id", id);
  const n = !error && before && before.level !== level ? await queueAssignment({ studentIds: [id] }, `you're now in the ${LEVEL_LABEL[level]} batch${before.custom_plan ? ", with its goals" : ", with its practice plan and goals"}`) : null;
  done(back, error ? `Couldn't change the level: ${error.message}` : `Moved to the ${LEVEL_LABEL[level]} batch.${told(n)}`, error ? "error" : "ok");
}

const chosenExercises = (f: FormData) => sortExercises(f.getAll("exercise").map(String).filter(isExercise));

/* A level's practice plan: the exercises every student at that level sees (unless they have their own plan) */
export async function saveLevelPlan(form: FormData) {
  await requireAdmin();
  const level = levelOf(form), list = chosenExercises(form);
  const back = `/admin/plans#${level}`;
  if (!list.length) done(back, "Choose at least one exercise for the plan.", "error");
  const db = await createClient();
  const { data: was } = await db.from("level_exercises").select("exercise").eq("level", level);
  const del = await db.from("level_exercises").delete().eq("level", level);
  if (del.error) done(back, `Couldn't save the plan: ${del.error.message}`, "error");
  const { error } = await db.from("level_exercises").insert(list.map((exercise) => ({ level, exercise })));
  const changed = !error && !sameList((was ?? []).map((r) => r.exercise), list);
  const n = changed ? await queueAssignment({ level, levelPlanOnly: true }, planText(list)) : null;
  done(back, error ? `Couldn't save the plan: ${error.message}` : `Saved the ${LEVEL_LABEL[level]} plan: ${list.length} exercises.${told(n)}`, error ? "error" : "ok");
}

/* One student's plan: their level's plan, or a custom list of exercises */
export async function saveStudentPlan(form: FormData) {
  await requireAdmin();
  const id = str(form, "id"), custom = str(form, "mode") === "custom", list = chosenExercises(form);
  const back = `/admin/students/${id}#plan`;
  if (custom && !list.length) done(back, "Choose at least one exercise, or use the level's plan.", "error");
  const db = await createClient();
  const { data: stu } = await db.from("students").select("level, custom_plan").eq("id", id).maybeSingle();
  const was = stu ? await planFor(db, { id, level: stu.level, custom_plan: stu.custom_plan }) : [];
  const del = await db.from("student_exercises").delete().eq("student_id", id);
  if (del.error) done(back, `Couldn't save the plan: ${del.error.message}`, "error");
  if (custom) {
    const ins = await db.from("student_exercises").insert(list.map((exercise) => ({ student_id: id, exercise })));
    if (ins.error) done(back, `Couldn't save the plan: ${ins.error.message}`, "error");
  }
  const { error } = await db.from("students").update({ custom_plan: custom }).eq("id", id);
  const now = error || !stu ? [] : await planFor(db, { id, level: stu.level, custom_plan: custom });
  const n = now.length && !sameList(was, now) ? await queueAssignment({ studentIds: [id] }, planText(now)) : null;
  done(back, error ? `Couldn't save the plan: ${error.message}` : `${custom ? `Saved a custom plan with ${list.length} exercises.` : "Now following the level's plan."}${told(n)}`, error ? "error" : "ok");
}

export async function addGoal(form: FormData) {
  const me = await requireAdmin();
  const back = backTo(form, "/admin/goals");
  const fail: (m: string) => never = (m) => done(back, m, "error");
  const who = str(form, "audience"), kind = str(form, "kind"), target = Number(str(form, "target")), scope = str(form, "scope");
  const starts_on = str(form, "starts_on"), ends_on = str(form, "ends_on");
  const [type, value] = who.split(":");
  const level = type === "level" && isLevel(value) ? value : null;
  const student_id = type === "student" && /^[0-9a-f-]{36}$/i.test(value ?? "") ? value : null;
  if (!level && !student_id) fail("Choose a batch or a student for the goal.");
  if (!isGoalKind(kind)) fail("Choose what kind of goal it is.");
  if (!Number.isInteger(target) || target < 1 || target > 100000) fail("Enter a whole number for the target.");
  if (!isIsoDate(starts_on) || !isIsoDate(ends_on) || ends_on < starts_on) fail("Choose a start date and an end date on or after it.");
  if (Date.parse(ends_on) - Date.parse(starts_on) > 366 * 86400000) fail("A goal can run for a year at most.");
  if (kind === "practice_days" && target > Math.round((Date.parse(ends_on) - Date.parse(starts_on)) / 86400000) + 1) fail("There aren't that many days between the dates.");
  if (kind === "daily_minutes" && target > 600) fail("Daily minutes can be 600 at most.");
  const [sType, sVal] = scope.split(":");
  const category = sType === "cat" && isCategory(sVal) ? sVal : null;
  const ex = sType === "ex" && isExercise(sVal) ? sVal : null;
  const db = await createClient();
  if (student_id) {
    const { data: st } = await db.from("students").select("level, full_name").eq("id", student_id).maybeSingle();
    if (!st) fail("That student wasn't found.");
    if (st.level !== "advanced") fail(`Personal goals are for the Advanced batch. ${st.full_name} is ${LEVEL_LABEL[st.level as Level]}; set a batch goal instead, or move them up.`);
  }
  const { error } = await db.from("goals").insert({
    level, student_id, kind, target, category, exercise: ex, starts_on, ends_on,
    title: str(form, "title").slice(0, 120) || null, note: str(form, "note").slice(0, 500) || null, created_by: me.userId,
  });
  const scopeText = ex ? exercise(ex).label : category ? CATEGORY_LABEL[category] : "";
  let n: number | null = null;
  if (!error) {
    const g = { kind, target, category, exercise: ex, starts_on, ends_on } as Goal;
    const title = str(form, "title").slice(0, 120);
    n = await queueAssignment(level ? { level } : { studentIds: [student_id!] }, `a new ${level ? "batch" : "personal"} goal: ${title ? `${title} (${describeGoal(g)})` : describeGoal(g)}, ${goalDates(g)}`);
  }
  done(back, error ? `Couldn't add the goal: ${error.message}` : `Goal set${level ? ` for the ${LEVEL_LABEL[level]} batch` : ""}${scopeText ? ` (${scopeText})` : ""}.${told(n)}`, error ? "error" : "ok");
}

export async function deleteGoal(form: FormData) {
  await requireAdmin();
  const back = backTo(form, "/admin/goals");
  const { error } = await (await createClient()).from("goals").delete().eq("id", str(form, "id"));
  done(back, error ? `Couldn't remove the goal: ${error.message}` : "Goal removed.", error ? "error" : "ok");
}

/* ---------- WhatsApp messages ---------- */
const MESSAGES = "/admin/messages";

export async function saveMessagingSettings(form: FormData) {
  await requireAdmin();
  const { error } = await (await createClient()).from("messaging_settings")
    .update({ assignments: form.get("assignments") === "on", reminders: form.get("reminders") === "on", updated_at: new Date().toISOString() }).eq("id", true);
  done(MESSAGES, error ? `Couldn't save: ${error.message}` : "Saved.", error ? "error" : "ok");
}

const flushText = (r: FlushResult) => [r.sent && `${r.sent} sent`, r.failed && `${r.failed} failed`, r.skipped && `${r.skipped} skipped`].filter(Boolean).join(", ") || "nothing was waiting";

export async function sendWaitingNow() {
  await requireAdmin();
  if (!waConfigured()) done(MESSAGES, "WhatsApp isn't set up yet.", "error");
  const r = await flushOutbox();
  done(MESSAGES, `Sent what was waiting: ${flushText(r)}.`, r.failed ? "error" : "ok");
}

export async function sendRemindersNow() {
  await requireAdmin();
  if (!waConfigured()) done(MESSAGES, "WhatsApp isn't set up yet.", "error");
  const queued = await queueWeeklyReminders();
  const r = await flushOutbox();
  done(MESSAGES, queued ? `This week's reminder went to ${queued} student${queued === 1 ? "" : "s"}: ${flushText(r)}.` : "Nobody needs a reminder: everyone reachable already has all three stars or was reminded this week.", r.failed ? "error" : "ok");
}

export async function sendTestMessage(form: FormData) {
  const me = await requireAdmin();
  const to = waNumber(str(form, "phone"));
  if (!to) done(MESSAGES, "Enter a WhatsApp number with its country code, e.g. +91 98765 43210.", "error");
  if (!waConfigured()) done(MESSAGES, "WhatsApp isn't set up yet.", "error");
  const kind = str(form, "kind") === "reminder" ? "reminder" : "assignment";
  const r = await sendTemplate(to, kind, [firstName(me.name), kind === "reminder" ? weekSoFar(2, 3, 30, 45) : "a test message from Riyaz Tracker", waConfig().siteUrl]);
  done(MESSAGES, r.ok ? `Test message sent to +${to}. It should arrive in a few seconds.` : `The test wasn't sent: ${r.error}`, r.ok ? "ok" : "error");
}
