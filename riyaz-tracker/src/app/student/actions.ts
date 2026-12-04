"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_STUDENT_COOKIE, getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function deletePractice(form: FormData) {
  const v = await getViewer();
  if (!v) redirect("/");
  const supabase = await createClient();
  const { data } = await supabase.from("practice_sessions").delete().eq("id", String(form.get("id"))).select("id");
  redirect(data?.length ? "/student/history?ok=deleted" : "/student/history?error=notfound");
}

/* With several students on one login (siblings), choose whose practice is on screen */
export async function switchStudent(form: FormData) {
  const v = await getViewer();
  const id = String(form.get("student_id"));
  if (v?.students.some((s) => s.id === id && !s.archived_at)) {
    (await cookies()).set(ACTIVE_STUDENT_COOKIE, id, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  }
  redirect("/student");
}
