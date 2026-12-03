import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { adminEmails, supabaseConfigured } from "@/lib/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";

export const ACTIVE_STUDENT_COOKIE = "riyaz-student";

export type Viewer = {
  userId: string;
  email: string;
  isAdmin: boolean;
  students: Student[];   // roster entries linked to this login (siblings may share a parent's email)
};

/* Who is signed in. On the way, links roster entries with this email to the login and keeps the admins
   table in step with ADMIN_EMAILS, so row-level security knows who is who. */
export async function getViewer(): Promise<Viewer | null> {
  await connection();
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return null;
  const email = user.email.toLowerCase();
  const wantsAdmin = adminEmails().includes(email);

  try {
    const svc = createAdminClient();
    await svc.from("students").update({ user_id: user.id }).eq("email", email).is("user_id", null);
    if (wantsAdmin) await svc.from("admins").upsert({ user_id: user.id, email });
    else await svc.from("admins").delete().eq("user_id", user.id);
  } catch {
    /* Service key missing: nothing can be linked yet */
  }

  const { data } = await supabase.from("students").select("*").eq("user_id", user.id).order("archived_at", { nullsFirst: true }).order("full_name");
  return { userId: user.id, email, isAdmin: wantsAdmin, students: (data ?? []) as Student[] };
}

export async function requireAdmin(path = "/admin"): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!v.isAdmin) redirect("/student");
  return v;
}

/* The student whose practice is on screen. With several students on one login, the last one picked. */
export async function requireStudent(path = "/student"): Promise<{ viewer: Viewer; student: Student }> {
  const v = await getViewer();
  if (!v) redirect(`/login?next=${encodeURIComponent(path)}`);
  const active = v.students.filter((s) => !s.archived_at);
  if (!active.length) redirect(v.isAdmin ? "/admin" : "/no-access");
  const picked = (await cookies()).get(ACTIVE_STUDENT_COOKIE)?.value;
  return { viewer: v, student: active.find((s) => s.id === picked) ?? active[0] };
}
