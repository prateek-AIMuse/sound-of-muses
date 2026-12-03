"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { parseRosterCsv } from "@/lib/csv";
import { DEMO_STUDENTS, demoSessions } from "@/lib/demo";
import { emailOk, normName, normUsername, passwordProblem, phoneProblem, usernameProblem } from "@/lib/accounts";
import { createLogin, deleteLogin, updateLogin } from "@/lib/logins";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";
import { addDays, isIsoDate, todayIst, weekStart } from "@/lib/week";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function done(to: string, msg: string, kind: "ok" | "error" = "ok"): never {
  revalidatePath("/admin", "layout");
  const [path, hash] = to.split("#");
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}${hash ? "#" + hash : ""}`);
}
const ROSTER = "/admin/students";

export async function addStudent(form: FormData) {
  await requireAdmin();
  const full_name = str(form, "full_name").replace(/\s+/g, " "), email = str(form, "email").toLowerCase();
  const enrolled = str(form, "enrolled_on");
  if (!full_name) done(ROSTER, "Enter the student's name.", "error");
  if (!emailOk(email)) done(ROSTER, "Enter a valid email address.", "error");
  const db = await createClient();
  const { data, error } = await db.from("students").insert({ full_name, email, ...(isIsoDate(enrolled) ? { enrolled_on: enrolled } : {}) }).select().single();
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
  const enrolled = str(form, "enrolled_on");

  let added: Student[] = [];
  if (fresh.length) {
    const { data, error } = await db.from("students").insert(fresh.map((r) => ({ full_name: r.full_name, email: r.email, ...(isIsoDate(enrolled) ? { enrolled_on: enrolled } : {}) }))).select();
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
  const { error } = await (await createClient()).from("students").update({ full_name, email, phone: phone || null }).eq("id", id);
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
    full_name: `${s.name} (demo)`, email: `demo-${i + 1}@example.invalid`, is_demo: true, enrolled_on: addDays(weekStart(today), -7 * 8),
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
