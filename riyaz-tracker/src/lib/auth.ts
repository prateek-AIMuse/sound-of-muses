import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LOGIN_DOMAIN } from "@/lib/accounts";
import { supabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";

export const ACTIVE_STUDENT_COOKIE = "riyaz-student";

export type Viewer = {
  userId: string;
  username: string;
  name: string;
  isAdmin: boolean;            // a teacher: a row in public.admins
  mustChangePassword: boolean; // signed in with a temporary password a teacher set
  students: Student[];         // roster entries linked to this login
};

/* Who is signed in, and whether they are a teacher, a student, or both. Worked out once per request (the
   layout and the page share it). The sign-in token is checked locally against the project's public signing
   key, so this costs no call to the sign-in server; teacher status and roster entries come from the database. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  await connection();
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const user = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
  const meta = (claims.user_metadata ?? {}) as { username?: string; must_change_password?: boolean };
  const username = meta.username ?? user.email.replace(`@${LOGIN_DOMAIN}`, "");

  const [{ data: admin }, { data: students }] = await Promise.all([
    supabase.from("admins").select("full_name").eq("user_id", user.id).maybeSingle(),
    supabase.from("students").select("*").eq("user_id", user.id).order("archived_at", { nullsFirst: true }).order("full_name"),
  ]);
  const list = (students ?? []) as Student[];
  return {
    userId: user.id, username, isAdmin: !!admin, mustChangePassword: !!meta.must_change_password, students: list,
    name: admin?.full_name || list[0]?.full_name || username,
  };
});

/* Someone signed in with a temporary password chooses their own before going anywhere else */
function needsNewPassword(v: Viewer) {
  if (v.mustChangePassword) redirect("/account?first=1");
}

export async function requireAdmin(path = "/admin"): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect(`/?next=${encodeURIComponent(path)}`);
  needsNewPassword(v);
  if (!v.isAdmin) redirect("/student");
  return v;
}

/* The student whose practice is on screen. With several students on one login, the last one picked. */
export async function requireStudent(path = "/student"): Promise<{ viewer: Viewer; student: Student }> {
  const v = await getViewer();
  if (!v) redirect(`/?next=${encodeURIComponent(path)}`);
  needsNewPassword(v);
  const active = v.students.filter((s) => !s.archived_at);
  if (!active.length) redirect(v.isAdmin ? "/admin" : "/no-access");
  const picked = (await cookies()).get(ACTIVE_STUDENT_COOKIE)?.value;
  return { viewer: v, student: active.find((s) => s.id === picked) ?? active[0] };
}
