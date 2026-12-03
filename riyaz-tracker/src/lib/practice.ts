import { activityHasRaag, byActivityOrder, exercise, isCategory, isExercise, slotOf, type Category, type ExerciseId } from "./categories";
import { scaleById } from "./scales";
import { isIsoDate } from "./week";

/* Checks a practice entry before it is saved (the database checks again). */
export type ActivityInput = { category: Category; exercise: ExerciseId | null; seconds: number; detail?: string; raag?: string };
export type PracticeInput = {
  id?: string;
  client_id?: string;
  student_id: string;
  source: "live" | "manual";
  practice_date: string;
  started_at?: string;
  ended_at?: string;
  notes?: string;
  tanpura_scale?: string;
  activities: ActivityInput[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function validatePractice(raw: unknown, today: string): { value: PracticeInput } | { error: string } {
  const p = (raw ?? {}) as Record<string, unknown>;
  if (typeof p.student_id !== "string" || !UUID.test(p.student_id)) return { error: "Choose whose practice this is." };
  if (p.id !== undefined && (typeof p.id !== "string" || !UUID.test(p.id))) return { error: "That practice entry wasn't found." };
  if (p.client_id !== undefined && (typeof p.client_id !== "string" || !UUID.test(p.client_id))) return { error: "Something went wrong with this session. Try again." };
  const source = p.source === "live" ? "live" : "manual";
  if (!isIsoDate(p.practice_date)) return { error: "Choose the practice date." };
  if (p.practice_date > today) return { error: "Practice can't be logged for a future date." };
  const scale = text(p.tanpura_scale, 10);
  if (scale && !scaleById(scale)) return { error: "Choose a tanpura scale from the list." };
  if (!Array.isArray(p.activities)) return { error: "Add time to at least one exercise." };

  const seen = new Set<string>();
  const activities: ActivityInput[] = [];
  for (const a of p.activities as Record<string, unknown>[]) {
    /* An exercise sets its own category; an activity without one is a whole category (older entries) */
    const ex = a?.exercise == null || a.exercise === "" ? null : a.exercise;
    if (ex !== null && !isExercise(ex)) return { error: "Unknown Riyaz exercise." };
    const category = ex ? exercise(ex).category : a?.category;
    if (!isCategory(category)) return { error: "Unknown Riyaz category." };
    const seconds = Math.round(Number(a.seconds));
    if (!Number.isFinite(seconds) || seconds <= 0) continue;
    if (seconds > 86400) return { error: "One activity can't be longer than 24 hours." };
    const key = { category, exercise: ex };
    if (seen.has(slotOf(key))) return { error: "Each exercise can appear once per session." };
    seen.add(slotOf(key));
    activities.push({ ...key, seconds, detail: text(a.detail, 200) || undefined, raag: activityHasRaag(key) ? text(a.raag, 80) || undefined : undefined });
  }
  if (!activities.length) return { error: "Add time to at least one exercise." };
  activities.sort(byActivityOrder);
  if (activities.reduce((s, a) => s + a.seconds, 0) > 86400) return { error: "A session can't be longer than 24 hours." };

  return {
    value: {
      ...(p.id ? { id: p.id as string } : {}),
      ...(p.client_id ? { client_id: p.client_id as string } : {}),
      student_id: p.student_id,
      source,
      practice_date: p.practice_date,
      started_at: typeof p.started_at === "string" && !Number.isNaN(Date.parse(p.started_at)) ? p.started_at : undefined,
      ended_at: typeof p.ended_at === "string" && !Number.isNaN(Date.parse(p.ended_at)) ? p.ended_at : undefined,
      notes: text(p.notes, 2000) || undefined,
      tanpura_scale: scale || undefined,
      activities,
    },
  };
}
