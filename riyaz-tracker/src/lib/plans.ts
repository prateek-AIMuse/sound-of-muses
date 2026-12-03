import type { SupabaseClient } from "@supabase/supabase-js";
import { isExercise, sortExercises, type ExerciseId, type Level } from "./categories";
import type { Student } from "./types";

/* A student's practice plan: the exercises their teacher assigned. Normally their level's plan; a teacher can
   give one student a custom plan instead. Students only see and log these exercises. */
export async function planFor(db: SupabaseClient, student: Pick<Student, "id" | "level" | "custom_plan">): Promise<ExerciseId[]> {
  const { data } = student.custom_plan
    ? await db.from("student_exercises").select("exercise").eq("student_id", student.id)
    : await db.from("level_exercises").select("exercise").eq("level", student.level);
  return sortExercises((data ?? []).map((r) => r.exercise).filter(isExercise));
}

export async function levelPlans(db: SupabaseClient): Promise<Record<Level, ExerciseId[]>> {
  const { data } = await db.from("level_exercises").select("level, exercise");
  const out: Record<Level, ExerciseId[]> = { beginner: [], intermediate: [], advanced: [] };
  for (const r of data ?? []) if (isExercise(r.exercise) && r.level in out) out[r.level as Level].push(r.exercise);
  for (const l of Object.keys(out) as Level[]) out[l] = sortExercises(out[l]);
  return out;
}
