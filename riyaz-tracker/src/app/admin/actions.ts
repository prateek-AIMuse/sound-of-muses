"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { parseRosterCsv } from "@/lib/csv";
import { DEMO_STUDENTS, demoSessions } from "@/lib/demo";
import { createAdminClient, createClient, createMailerClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";
import { addDays, isIsoDate, todayIst, weekStart } from "@/lib/week";
import { siteOrigin } from "../login/actions";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function done(to: string, msg: string, kind: "ok" | "error" = "ok"): never {
  revalidatePath("/admin", "layout");
  const [path, hash] = to.split("#");
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}${hash ? "#" + hash : ""}`);
}
const ROSTER = "/admin/students";

/* Emails a sign-in link and code to a rostered student */
async function sendInvite(s: Pick<Student, "id" | "email">): Promise<string | null> {
  if (s.email.endsWith(".invalid")) return "demo students can't be emailed";
  const { error } = await createMailerClient().auth.signInWithOtp({ email: s.email, options: { shouldCreateUser: true, emailRedirectTo: `${await siteOrigin()}/auth/confirm` } });
  if (error) return error.message;
  await createAdminClient().from("students").update({ invited_at: new Date().toISOString() }).eq("id", s.id);
  return null;
}

export async function addStudent(form: FormData) {
  await requireAdmin();
  const full_name = str(form, "full_name").replace(/\s+/g, " "), email = str(form, "email").toLowerCase();
  const enrolled = str(form, "enrolled_on");
  if (!full_name) done(ROSTER, "Enter the student's name.", "error");
  if (!EMAIL.test(email)) done(ROSTER, "Enter a valid email address.", "error");
  const db = await createClient();
  const { data, error } = await db.from("students").insert({ full_name, email, ...(isIsoDate(enrolled) ? { enrolled_on: enrolled } : {}) }).select().single();
  if (error) done(ROSTER, `Couldn't add the student: ${error.message}`, "error");
  const sameName = await db.from("students").select("id", { count: "exact", head: true }).eq("full_name", full_name).is("archived_at", null);
  let msg = `Added ${full_name} (${data.code}).`;
  if ((sameName.count ?? 0) > 1) msg += ` Another student is also called ${full_name}; their ids keep them separate.`;
  if (form.get("invite")) { const e = await sendInvite(data); msg += e ? ` The invitation wasn't sent: ${e}.` : ` Invitation emailed to ${email}.`; }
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
  if (form.get("invite") && added.length) msg += " " + (await inviteMany(added));
  done(ROSTER, msg, added.length ? "ok" : "error");
}

async function inviteMany(list: Pick<Student, "id" | "email">[]): Promise<string> {
  let sent = 0;
  const emails = new Set<string>();
  for (const s of list) {
    if (emails.has(s.email)) { await createAdminClient().from("students").update({ invited_at: new Date().toISOString() }).eq("id", s.id); continue; }
    const e = await sendInvite(s);
    if (e) return `Sent ${sent} invitation${sent === 1 ? "" : "s"}, then stopped: ${e}. Supabase's built-in email is limited to a few per hour; set up custom SMTP for the full roster.`;
    emails.add(s.email); sent++;
  }
  return `Sent ${sent} invitation${sent === 1 ? "" : "s"}.`;
}

export async function inviteStudent(form: FormData) {
  await requireAdmin();
  const { data } = await (await createClient()).from("students").select("*").eq("id", str(form, "id")).single();
  if (!data) done(ROSTER, "That student wasn't found.", "error");
  const e = await sendInvite(data as Student);
  done(ROSTER, e ? `Couldn't send the invitation: ${e}` : `Invitation emailed to ${data.email}.`, e ? "error" : "ok");
}

export async function inviteAllPending() {
  await requireAdmin();
  const { data } = await (await createClient()).from("students").select("id, email").is("archived_at", null).is("user_id", null).is("invited_at", null).eq("is_demo", false);
  if (!data?.length) done(ROSTER, "Everyone on the roster has been invited or has signed in.");
  done(ROSTER, await inviteMany(data));
}

/* Name and email corrections. A new email unlinks the old login; the student signs in with the new one. */
export async function updateStudent(form: FormData) {
  await requireAdmin();
  const id = str(form, "id"), full_name = str(form, "full_name").replace(/\s+/g, " "), email = str(form, "email").toLowerCase();
  if (!full_name || !EMAIL.test(email)) done(ROSTER, "Enter a name and a valid email.", "error");
  const db = await createClient();
  const { data: before } = await db.from("students").select("email").eq("id", id).single();
  if (!before) done(ROSTER, "That student wasn't found.", "error");
  const { error } = await db.from("students").update({ full_name, email, ...(before.email !== email ? { user_id: null, invited_at: null } : {}) }).eq("id", id);
  done(ROSTER, error ? `Couldn't save: ${error.message}` : `Saved ${full_name}.`, error ? "error" : "ok");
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
