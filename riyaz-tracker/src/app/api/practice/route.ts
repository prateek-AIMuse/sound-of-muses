import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { activityLabel, isCategory, isExercise, slotOf } from "@/lib/categories";
import { planFor } from "@/lib/plans";
import { validatePractice } from "@/lib/practice";
import { createClient } from "@/lib/supabase/server";
import { todayIst } from "@/lib/week";
import type { SaveResult } from "@/lib/save-practice";

/* Saves a live or manual session, or a correction to one. Runs as the signed-in student, so row-level
   security only lets them write their own practice. Retrying with the same client_id is safe.
   A plain address rather than a server action, so a page left open while the site is updated can still
   save: server actions are renamed on every deploy, and an old page's Save would fail. */
export async function POST(request: Request) {
  const reply = (r: SaveResult, status = 200) => NextResponse.json(r, { status, headers: { "cache-control": "no-store" } });
  let raw: unknown;
  try { raw = await request.json(); } catch { return reply({ ok: false, error: "Something went wrong with this session. Try again." }, 400); }

  const v = await getViewer();
  if (!v) return reply({ ok: false, error: "You've been signed out. Sign in again in another tab, then press Save here: nothing is lost.", signedOut: true }, 401);
  const checked = validatePractice(raw, todayIst());
  if ("error" in checked) return reply({ ok: false, error: checked.error }, 422);
  const p = checked.value;
  const student = v.students.find((s) => s.id === p.student_id && !s.archived_at);
  if (!v.isAdmin && !student) return reply({ ok: false, error: "You can only log your own practice." }, 403);

  /* Only exercises in the student's plan. A correction may keep what the entry already had, even if the
     teacher has since changed the plan. */
  const supabase = await createClient();
  if (student) {
    const [allowedList, before] = await Promise.all([
      planFor(supabase, student),
      p.id ? supabase.from("practice_activities").select("category, exercise").eq("session_id", p.id).then((r) => r.data ?? []) : Promise.resolve([]),
    ]);
    const allowed = new Set<string>(allowedList);
    for (const a of before) if (isCategory(a.category)) allowed.add(slotOf({ category: a.category, exercise: isExercise(a.exercise) ? a.exercise : null }));
    const outside = p.activities.find((a) => !allowed.has(slotOf(a)));
    if (outside) return reply({ ok: false, error: `${activityLabel(outside)} isn't in your practice plan. Ask your teacher to add it.` }, 422);
  }

  const { data, error } = await supabase.rpc("save_practice_session", { p });
  if (error) {
    console.error("save_practice_session failed", { code: error.code, message: error.message, details: error.details, student: p.student_id, source: p.source, date: p.practice_date });
    return reply({ ok: false, error: explain(error) }, 500);
  }
  revalidatePath("/student", "layout");
  revalidatePath("/admin", "layout");
  return reply({ ok: true, id: data as string });
}

/* What the student can do about a database refusal */
function explain(e: { code?: string; message: string }): string {
  if (/future/i.test(e.message)) return "Practice can't be logged for a future date.";
  if (e.code === "42501" || /row-level security/i.test(e.message)) return "This practice can't be saved to your account. If your teacher has archived you, ask them to restore you.";
  if (e.code === "P0002" || /wasn't found/i.test(e.message)) return "That practice entry wasn't found. It may have been deleted.";
  if (e.code === "PGRST301" || /jwt/i.test(e.message)) return "You've been signed out. Sign in again in another tab, then press Save here: nothing is lost.";
  if (e.code === "23514" || e.code === "23505") return "Some of this practice didn't pass the academy's checks. Check the times and try again.";
  return "The academy's server couldn't save this just now. Your practice is still here: press Save again in a moment.";
}
