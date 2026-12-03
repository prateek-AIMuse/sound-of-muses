"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ACTIVE_STUDENT_COOKIE, getViewer } from "@/lib/auth";
import { activityLabel, isCategory, isExercise, slotOf } from "@/lib/categories";
import { planFor } from "@/lib/plans";
import { validatePractice } from "@/lib/practice";
import { createClient } from "@/lib/supabase/server";
import { todayIst } from "@/lib/week";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

/* Saves a live or manual session, or a correction to one. Runs as the signed-in student, so
   row-level security only lets them write their own practice. Retrying with the same client_id is safe. */
export async function savePractice(raw: unknown): Promise<SaveResult> {
  const v = await getViewer();
  if (!v) return { ok: false, error: "You've been signed out. Sign in again, then press Save." };
  const checked = validatePractice(raw, todayIst());
  if ("error" in checked) return { ok: false, error: checked.error };
  const p = checked.value;
  const student = v.students.find((s) => s.id === p.student_id && !s.archived_at);
  if (!v.isAdmin && !student) return { ok: false, error: "You can only log your own practice." };

  /* Only exercises in the student's plan. A correction may keep what the entry already had, even if the
     teacher has since changed the plan. */
  const supabase = await createClient();
  if (student) {
    const allowed = new Set<string>(await planFor(supabase, student));
    if (p.id) {
      const { data: before } = await supabase.from("practice_activities").select("category, exercise").eq("session_id", p.id);
      for (const a of before ?? []) if (isCategory(a.category)) allowed.add(slotOf({ category: a.category, exercise: isExercise(a.exercise) ? a.exercise : null }));
    }
    const outside = p.activities.find((a) => !allowed.has(slotOf(a)));
    if (outside) return { ok: false, error: `${activityLabel(outside)} isn't in your practice plan. Ask your teacher to add it.` };
  }

  const { data, error } = await supabase.rpc("save_practice_session", { p });
  if (error) return { ok: false, error: /future/.test(error.message) ? "Practice can't be logged for a future date." : "Couldn't save just now. Check your connection and try again." };
  revalidatePath("/student", "layout");
  return { ok: true, id: data as string };
}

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
