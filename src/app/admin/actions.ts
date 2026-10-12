"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile, type Role } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { TEACHER_EMAIL_DOMAIN, isTeacherEmail } from "@/lib/accounts";

/* Every action re-checks on the server that the caller is an admin. */
async function requireAdmin() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") throw new Error("Only admins can do this.");
  return profile;
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/* Back to the admin page with a one-line result, shown as a notice */
function done(message: string, kind: "ok" | "error" = "ok"): never {
  revalidatePath("/admin");
  redirect(`/admin?${kind}=${encodeURIComponent(message)}#accounts`);
}

async function origin() {
  const h = await headers();
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

async function emailOf(userId: string) {
  const { data } = await createAdminClient().from("profiles").select("email, role").eq("id", userId).single();
  return data as { email: string; role: Role } | null;
}

export async function reviewTeacher(form: FormData) {
  const admin = await requireAdmin();
  const userId = str(form, "user_id");
  const decision = form.get("decision") === "approve" ? "approved" : "rejected";
  const note = str(form, "note") || null;
  const db = createAdminClient();
  await db.from("profiles").update({ teacher_status: decision }).eq("id", userId).eq("role", "teacher");
  await db.from("teacher_applications")
    .update({ reviewed_by: admin.id, reviewed_at: new Date().toISOString(), review_note: note })
    .eq("user_id", userId);
  revalidatePath("/admin");
}

export async function setStudentRegion(form: FormData) {
  await requireAdmin();
  const userId = str(form, "user_id");
  const region = form.get("region") === "IN" ? "IN" : "INTL";
  await createAdminClient().from("profiles").update({ region, region_source: "admin" }).eq("id", userId).eq("role", "student");
  revalidatePath("/admin");
}

/* Invite a teacher by their academy email. Supabase emails them a link to choose a password;
   the account is approved straight away because an admin created it. */
export async function inviteTeacher(form: FormData) {
  await requireAdmin();
  const email = str(form, "email").toLowerCase(), fullName = str(form, "full_name");
  if (!fullName) done("Enter the teacher's name.", "error");
  if (!isTeacherEmail(email)) done(`Teachers need an @${TEACHER_EMAIL_DOMAIN} address. Create it first, then invite them.`, "error");
  const db = createAdminClient();
  const { data, error } = await db.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, account_type: "teacher" },
    redirectTo: `${await origin()}/auth/update-password`,
  });
  if (error || !data.user) done(error?.message.includes("already") ? `${email} already has an account. Change its role below instead.` : `Couldn't invite ${email}: ${error?.message ?? "unknown error"}`, "error");
  await db.from("profiles").update({ role: "teacher", teacher_status: "approved", full_name: fullName }).eq("id", data.user.id);
  done(`Invitation sent to ${email}. They'll choose a password from the email.`);
}

export async function setRole(form: FormData) {
  const me = await requireAdmin();
  const userId = str(form, "user_id");
  const role = str(form, "role") as Role;
  if (!["student", "teacher", "admin"].includes(role)) done("Pick student, teacher or admin.", "error");
  if (userId === me.id) done("You can't change your own role. Ask another admin.", "error");
  const target = await emailOf(userId);
  if (!target) done("That account no longer exists.", "error");
  if (role === "teacher" && !isTeacherEmail(target.email)) done(`Only @${TEACHER_EMAIL_DOMAIN} accounts can be teachers.`, "error");
  await createAdminClient().from("profiles")
    .update({ role, teacher_status: role === "teacher" ? "approved" : null })
    .eq("id", userId);
  done(`${target.email} is now ${role === "admin" ? "an admin" : `a ${role}`}.`);
}

export async function setSuspended(form: FormData) {
  const me = await requireAdmin();
  const userId = str(form, "user_id");
  const suspend = form.get("suspend") === "1";
  if (userId === me.id) done("You can't suspend your own account.", "error");
  const target = await emailOf(userId);
  /* A ban stops new logins straight away; an open session ends within the hour when its token expires */
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: suspend ? "876000h" : "none" });
  if (error) done(`Couldn't update ${target?.email ?? "the account"}: ${error.message}`, "error");
  done(suspend ? `${target?.email} is suspended and can't log in.` : `${target?.email} can log in again.`);
}

export async function sendPasswordReset(form: FormData) {
  await requireAdmin();
  const target = await emailOf(str(form, "user_id"));
  if (!target) done("That account no longer exists.", "error");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(target.email, { redirectTo: `${await origin()}/auth/callback?next=/auth/update-password` });
  if (error) done(`Couldn't send the reset email: ${error.message}`, "error");
  done(`Password reset email sent to ${target.email}.`);
}

/* Deleting removes the login and profile. Accounts with paid fees are kept for the records; suspend them instead. */
export async function deleteAccount(form: FormData) {
  const me = await requireAdmin();
  const userId = str(form, "user_id");
  if (userId === me.id) done("You can't delete your own account.", "error");
  if (form.get("confirm") !== "yes") done("Tick the confirmation box to delete an account.", "error");
  const db = createAdminClient();
  const target = await emailOf(userId);
  const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "paid");
  if (count) done(`${target?.email} has paid fees on record, so the account can't be deleted. Suspend it instead.`, "error");
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) done(`Couldn't delete the account: ${error.message}`, "error");
  done(`${target?.email ?? "The account"} was deleted.`);
}
