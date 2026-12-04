"use server";

import { redirect } from "next/navigation";
import { authErrorMessage, loginEmail, normName, normUsername, passwordProblem, phoneProblem, signupProblem } from "@/lib/accounts";
import { getViewer } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { createLogin, deleteLogin } from "@/lib/logins";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/whatsapp";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "");

/* Username and password sign-in from the landing page. The teacher form only lets teachers in. */
export async function signIn(form: FormData) {
  const as = form.get("as") === "teacher" ? "teacher" : "student";
  const username = normUsername(form.get("username"));
  const password = String(form.get("password") ?? "");
  const next = safeNext(str(form, "next"));
  const back = (error: string): never => redirect(`/?${new URLSearchParams({ as, error, username, ...(next ? { next } : {}) })}#${as}`);

  if (!supabaseConfigured()) back("Sign-in isn't set up yet.");
  if (!username || !password) back("Enter your username and password.");
  if (username.includes("@")) back("Sign in with your username, not your email address.");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail(username), password });
  if (error || !data.user) {
    const msg = authErrorMessage(error?.message ?? "");
    back(/don't match/.test(msg) ? `${msg} Forgot your password? ${as === "teacher" ? "Another teacher can reset it." : "Ask your teacher to reset it."}` : msg);
  }
  if (as === "teacher") {
    const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", data.user!.id).maybeSingle();
    if (!admin) {
      await supabase.auth.signOut({ scope: "local" }); // only this attempt, not their other devices
      back("That's a student account. Use the student sign-in.");
    }
  }
  redirect(next || (as === "teacher" ? "/admin" : "/student"));
}

/* A new student creates their own login. If a teacher already put them on the roster (same name and
   email, no login yet), the login joins that record; otherwise a new roster entry is made. */
export async function signUp(form: FormData) {
  const input = {
    firstName: normName(form.get("first_name")), lastName: normName(form.get("last_name")),
    email: str(form, "email").toLowerCase(), phone: normName(form.get("phone")),
    username: normUsername(form.get("username")), password: String(form.get("password") ?? ""), confirm: String(form.get("confirm") ?? ""),
    whatsapp: form.get("whatsapp_ok") === "on" ? "1" : "",
  };
  const back = (error: string): never => {
    const { password: _p, confirm: _c, ...keep } = input;
    void _p; void _c;
    redirect(`/signup?${new URLSearchParams({ ...keep, error })}`);
  };
  if (!supabaseConfigured()) back("Sign-up isn't set up yet.");
  const problem = signupProblem(input);
  if (problem) back(problem);
  if (input.whatsapp && !waNumber(input.phone)) back("Enter your WhatsApp number with its country code (e.g. +91 98765 43210), or untick WhatsApp messages.");

  const login = await createLogin(input.username, input.password, false);
  if (login.error !== undefined) back(login.error);
  const userId = login.userId!;
  const full_name = `${input.firstName} ${input.lastName}`;
  const svc = createAdminClient();

  const { data: waiting } = await svc.from("students").select("id, full_name").eq("email", input.email)
    .is("user_id", null).is("archived_at", null).eq("is_demo", false);
  const match = (waiting ?? []).find((s) => s.full_name.toLowerCase() === full_name.toLowerCase());
  const fields = { user_id: userId, username: input.username, phone: input.phone || null, whatsapp_ok: !!input.whatsapp };
  const { error } = match
    ? await svc.from("students").update(fields).eq("id", match.id)
    : await svc.from("students").insert({ ...fields, full_name, email: input.email });
  if (error) {
    await deleteLogin(userId);
    back(`Couldn't create your account: ${error.message}`);
  }

  const supabase = await createClient();
  const { error: e2 } = await supabase.auth.signInWithPassword({ email: loginEmail(input.username), password: input.password });
  if (e2) redirect(`/?${new URLSearchParams({ as: "student", username: input.username, error: "Your account is ready. Sign in with your new username and password." })}#student`);
  redirect("/student?welcome=1");
}

/* Anyone signed in can change their password; after a temporary one, they must */
export async function changePassword(form: FormData) {
  const v = await getViewer();
  if (!v) redirect("/");
  const password = String(form.get("password") ?? ""), confirm = String(form.get("confirm") ?? "");
  const back = (error: string): never => redirect(`/account?${new URLSearchParams({ error, ...(v.mustChangePassword ? { first: "1" } : {}) })}`);
  const problem = passwordProblem(password, confirm);
  if (problem) back(problem);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) back(/different/i.test(error.message) ? "Choose a password different from the temporary one." : authErrorMessage(error.message));
  await supabase.auth.refreshSession(); // a fresh token without the "temporary password" flag
  redirect("/account?saved=1");
}

/* A student turns WhatsApp messages on or off, and sets the number. Applies to every student on this login
   (siblings sharing a login usually share a phone). */
export async function saveWhatsapp(form: FormData) {
  const v = await getViewer();
  if (!v) redirect("/");
  const phone = normName(form.get("phone")), on = form.get("whatsapp_ok") === "on";
  const back = (k: "wa_ok" | "wa_error", msg: string): never => redirect(`/account?${new URLSearchParams({ [k]: msg })}#whatsapp`);
  const bad = phoneProblem(phone);
  if (bad) back("wa_error", bad);
  if (on && !waNumber(phone)) back("wa_error", "Enter your WhatsApp number with its country code (e.g. +91 98765 43210).");
  const ids = v.students.map((s) => s.id);
  if (!ids.length) back("wa_error", "Only students get WhatsApp messages.");
  const { error } = await createAdminClient().from("students").update({ phone: phone || null, whatsapp_ok: on }).in("id", ids).eq("user_id", v.userId);
  if (error) back("wa_error", `Couldn't save: ${error.message}`);
  back("wa_ok", on ? "WhatsApp messages are on." : "WhatsApp messages are off.");
}
