"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/env";
import { detectRegion } from "@/lib/region";
import { dashboardFor, type Role } from "@/lib/auth";
import { TEACHER_EMAIL_DOMAIN, isTeacherEmail } from "@/lib/accounts";

export type FormState = { error?: string; message?: string } | null;

const NOT_CONFIGURED: FormState = { error: "Sign-in isn't set up on this site yet. Please email info@soundofmusesacademy.com." };
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

async function siteOrigin() {
  const h = await headers();
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/* Only allow redirects to our own pages */
const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "");

async function saveRegion(userId: string, timeZone: string) {
  const r = await detectRegion(await headers(), timeZone);
  await createAdminClient().from("profiles")
    .update({ country: r.country, region: r.region, region_source: r.source })
    .eq("id", userId);
}

function checkPassword(pw: string) {
  if (pw.length < 8) return "Use at least 8 characters for your password.";
  return null;
}

export async function registerStudent(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return NOT_CONFIGURED;
  const fullName = str(form, "full_name"), email = str(form, "email").toLowerCase(), password = String(form.get("password") ?? "");
  if (!fullName) return { error: "Enter your name." };
  if (!validEmail(email)) return { error: "Enter a valid email address, for example name@gmail.com." };
  const pwError = checkPassword(password); if (pwError) return { error: pwError };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, account_type: "student" }, emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/student` },
  });
  if (error) return { error: error.message };
  /* Supabase returns a user with no identities when the email is already registered */
  if (data.user && data.user.identities?.length === 0) return { error: "An account with this email already exists. Log in instead, or reset your password." };
  if (data.user) await saveRegion(data.user.id, str(form, "tz"));
  if (data.session) redirect("/student");
  return { message: `We've sent a confirmation link to ${email}. Open it to activate your student account.` };
}

export async function registerTeacher(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return NOT_CONFIGURED;
  const fullName = str(form, "full_name"), email = str(form, "email").toLowerCase(), password = String(form.get("password") ?? "");
  const specialisation = str(form, "specialisation"), years = parseInt(str(form, "experience_years"), 10);
  if (!fullName) return { error: "Enter your name." };
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  if (!isTeacherEmail(email)) return { error: `Teachers sign up with the @${TEACHER_EMAIL_DOMAIN} email the academy created for them. If you don't have one yet, email info@soundofmusesacademy.com.` };
  const pwError = checkPassword(password); if (pwError) return { error: pwError };
  if (!specialisation) return { error: "Tell us what you teach, for example Hindustani vocals or tabla." };
  const sample = str(form, "sample_url");
  if (sample && !/^https?:\/\//i.test(sample)) return { error: "The sample link should start with https://" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, account_type: "teacher" }, emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/teacher` },
  });
  if (error) return { error: error.message };
  if (!data.user || data.user.identities?.length === 0) return { error: "An account with this email already exists. Log in instead, or contact the academy." };

  const { error: appError } = await createAdminClient().from("teacher_applications").insert({
    user_id: data.user.id,
    phone: str(form, "phone") || null,
    specialisation,
    experience_years: Number.isFinite(years) ? years : null,
    about: str(form, "about") || null,
    sample_url: sample || null,
  });
  if (appError) return { error: "Your account was created but the application didn't save. Please email info@soundofmusesacademy.com." };
  await saveRegion(data.user.id, str(form, "tz"));
  if (data.session) redirect("/teacher");
  return { message: `Thanks for applying. Confirm your email from the link we sent to ${email}. An admin will review your application, and you can log in to check its status.` };
}

export async function logIn(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return NOT_CONFIGURED;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: str(form, "email").toLowerCase(), password: String(form.get("password") ?? "") });
  if (error) {
    if (/confirm/i.test(error.message)) return { error: "Confirm your email first. Check your inbox for the link we sent." };
    return { error: "That email and password don't match. Try again or reset your password." };
  }
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
  redirect(safeNext(str(form, "next")) || dashboardFor((profile?.role as Role) ?? "student"));
}

export async function logOut() {
  if (supabaseConfigured()) await (await createClient()).auth.signOut();
  redirect("/login");
}

export async function sendReset(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return NOT_CONFIGURED;
  const email = str(form, "email").toLowerCase();
  if (!validEmail(email)) return { error: "Enter the email you registered with." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await siteOrigin()}/auth/callback?next=/auth/update-password` });
  /* Same reply whether or not the account exists, so the form can't be used to find out who is registered */
  return { message: `If ${email} has an account, a reset link is on its way.` };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured()) return NOT_CONFIGURED;
  const password = String(form.get("password") ?? "");
  const pwError = checkPassword(password); if (pwError) return { error: pwError };
  if (password !== String(form.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Your reset link has expired. Request a new one." };
  redirect("/dashboard");
}

/* "Continue with Google / Microsoft". Supabase sends the person to the provider and back to
   /auth/callback; a first sign-in creates a student account (teachers are invited or apply). */
const PROVIDERS = { google: "google", microsoft: "azure" } as const;

export async function continueWithProvider(form: FormData) {
  const which = String(form.get("provider") ?? "") as keyof typeof PROVIDERS;
  const provider = PROVIDERS[which];
  if (!provider || !supabaseConfigured()) redirect(`/login?error=sso${provider ? `&provider=${which}` : ""}`);
  const next = safeNext(str(form, "next")) || "/dashboard";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      /* Microsoft only shares the email address when asked for it */
      scopes: provider === "azure" ? "openid email profile" : undefined,
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error || !data.url) redirect(`/login?error=sso&provider=${which}`);
  redirect(data.url);
}
