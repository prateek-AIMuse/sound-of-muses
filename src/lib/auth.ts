import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/env";

export type Role = "student" | "teacher" | "admin";
export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  teacher_status: "pending" | "approved" | "rejected" | null;
  country: string | null;
  region: "IN" | "INTL" | null;
  region_source: string | null;
  created_at: string;
};

export async function getCurrentProfile(): Promise<Profile | null> {
  /* Always per request: these pages depend on who is signed in */
  await connection();
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return (data as Profile) ?? null;
}

/* Sends the visitor to log in, or to their own dashboard if they lack the role */
export async function requireRole(role: Role, path: string): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (profile.role !== role) redirect(dashboardFor(profile.role));
  return profile;
}

export const dashboardFor = (role: Role) => (role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/student");
