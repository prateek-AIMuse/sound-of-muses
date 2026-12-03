"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminEmails, env, supabaseConfigured } from "@/lib/env";
import { createAdminClient, createClient, createMailerClient } from "@/lib/supabase/server";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const safeNext = (n: FormDataEntryValue | null) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/");
const back = (params: Record<string, string>) => redirect(`/login?${new URLSearchParams(params)}`);

export async function siteOrigin() {
  if (env.siteUrl) return env.siteUrl.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

/* Only people on the academy roster (or admins) can sign in. Sends a sign-in link and 6-digit code. */
export async function sendCode(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(form.get("next"));
  if (!supabaseConfigured()) back({ error: "Sign-in isn't set up yet.", next });
  if (!EMAIL.test(email)) back({ error: "Enter the email address you gave the academy.", email, next });

  const isAdmin = adminEmails().includes(email);
  if (!isAdmin) {
    const { data } = await createAdminClient().from("students").select("id").eq("email", email).is("archived_at", null).limit(1);
    if (!data?.length) back({ error: "That email isn't on the academy's roster. Use the email you gave the academy, or ask your teacher to add you.", email, next });
  }
  const { error } = await createMailerClient().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${await siteOrigin()}/auth/confirm` },
  });
  if (error) back({ error: /rate|seconds|security/i.test(error.message) ? "A code was sent a moment ago. Wait a minute, then try again." : `Couldn't send the email: ${error.message}`, email, next });
  back({ sent: "1", email, next });
}

export async function verifyCode(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  const next = safeNext(form.get("next"));
  if (token.length < 6) back({ sent: "1", email, next, error: "Enter the 6-digit code from the email." });
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) back({ sent: "1", email, next, error: "That code didn't work. Check it, or send a new one." });
  redirect(next);
}
