/* The academy's Riyaz categories and their exercises, always shown in this order: practice screen, manual
   entry, reports and exports. A teacher assigns exercises (per level, or per student); students see only
   theirs. The database has the same list (public.exercise_category). */
export const CATEGORIES = ["warmup", "bandish", "alaap", "taan", "song"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = { warmup: "Warmup", bandish: "Bandish", alaap: "Alaap", taan: "Taan", song: "Song" };

type ExerciseDef = { id: string; category: Category; label: string; detailLabel: string; detailPlaceholder: string; hasRaag?: boolean };

export const EXERCISES = [
  { id: "seven_notes", category: "warmup", label: "7 Notes", detailLabel: "Scale or swara pattern", detailPlaceholder: "e.g. Aaroh and avroh, Sa to upper Sa" },
  { id: "om_riyaaz", category: "warmup", label: "Om Riyaaz", detailLabel: "Notes or pattern", detailPlaceholder: "e.g. Long Om on Sa, Pa and upper Sa" },
  { id: "hmm_riyaaz", category: "warmup", label: "Hmm Riyaaz", detailLabel: "Notes or pattern", detailPlaceholder: "e.g. Humming slides from Sa to Pa" },
  { id: "lip_trill", category: "warmup", label: "Lip Trill", detailLabel: "Range or pattern", detailPlaceholder: "e.g. Sirens across the whole range" },
  { id: "alankars", category: "warmup", label: "Alankars", detailLabel: "Alankar name, number or pattern", detailPlaceholder: "e.g. Alankar 3, Sa Re Ga, Re Ga Ma…" },
  { id: "sthayi", category: "bandish", label: "Sthayi", detailLabel: "Bandish title", detailPlaceholder: "e.g. Eri aali piya bina", hasRaag: true },
  { id: "antara", category: "bandish", label: "Antara", detailLabel: "Bandish title", detailPlaceholder: "e.g. Eri aali piya bina", hasRaag: true },
  { id: "swar_vistar", category: "alaap", label: "Swar Vistar", detailLabel: "What you explored", detailPlaceholder: "e.g. Around Ga and Ni", hasRaag: true },
  { id: "bandish_alaap", category: "alaap", label: "Bandish Alaaps", detailLabel: "Bandish title", detailPlaceholder: "e.g. Eri aali piya bina", hasRaag: true },
  { id: "taan_without_tabla", category: "taan", label: "Without Tabla", detailLabel: "Taan pattern", detailPlaceholder: "e.g. Sapaat taans, 2 avartans", hasRaag: true },
  { id: "taan_with_tabla", category: "taan", label: "With Tabla", detailLabel: "Taal and speed", detailPlaceholder: "e.g. Teentaal, madhya laya", hasRaag: true },
  { id: "dynamics", category: "song", label: "Dynamics", detailLabel: "Song title", detailPlaceholder: "e.g. Lag jaa gale" },
  { id: "feeling", category: "song", label: "Feeling", detailLabel: "Song title", detailPlaceholder: "e.g. Lag jaa gale" },
  { id: "breathing", category: "song", label: "Breathing", detailLabel: "Song title", detailPlaceholder: "e.g. Lag jaa gale" },
  { id: "karaoke", category: "song", label: "Karaoke Practice", detailLabel: "Song title", detailPlaceholder: "e.g. Lag jaa gale" },
] as const satisfies readonly ExerciseDef[];

export type ExerciseId = (typeof EXERCISES)[number]["id"];
export type Exercise = ExerciseDef & { id: ExerciseId };
export const EXERCISE_IDS = EXERCISES.map((e) => e.id) as ExerciseId[];
const BY_ID = new Map<string, Exercise>(EXERCISES.map((e) => [e.id, e as Exercise]));

export const isCategory = (v: unknown): v is Category => typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
export const isExercise = (v: unknown): v is ExerciseId => typeof v === "string" && BY_ID.has(v);
export const exercise = (id: ExerciseId): Exercise => BY_ID.get(id)!;
export const exercisesIn = (c: Category) => (EXERCISES as readonly Exercise[]).filter((e) => e.category === c);
export const categoryLabel = (c: Category) => CATEGORY_LABEL[c];

/* "Swara practice" on the leaderboards: work on the notes themselves */
export const SWARA_EXERCISES: ExerciseId[] = ["seven_notes", "alankars", "swar_vistar"];

/* An activity is one exercise, or (for practice logged before exercises existed) a whole category */
export type ActivityKey = { category: Category; exercise: ExerciseId | null };
export const slotOf = (a: ActivityKey) => a.exercise ?? `general:${a.category}`;
export function activityLabel(a: ActivityKey, withCategory = true): string {
  if (!a.exercise) return `${CATEGORY_LABEL[a.category]} (general)`;
  const e = exercise(a.exercise);
  return withCategory ? `${CATEGORY_LABEL[e.category]} · ${e.label}` : e.label;
}
export const activityHasRaag = (a: ActivityKey) => (a.exercise ? !!exercise(a.exercise).hasRaag : a.category === "bandish");
const orderOf = (a: ActivityKey) => CATEGORIES.indexOf(a.category) * 100 + (a.exercise ? EXERCISE_IDS.indexOf(a.exercise) + 1 : 0);
/* Sorts anything with a category (and exercise) into the academy's display order */
export const byActivityOrder = <T extends { category: Category; exercise?: ExerciseId | null }>(a: T, b: T) =>
  orderOf({ category: a.category, exercise: a.exercise ?? null }) - orderOf({ category: b.category, exercise: b.exercise ?? null });
export const sortExercises = (ids: Iterable<ExerciseId>) => [...new Set(ids)].sort((a, b) => EXERCISE_IDS.indexOf(a) - EXERCISE_IDS.indexOf(b));

/* ---------- Levels ---------- */
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
export const isLevel = (v: unknown): v is Level => typeof v === "string" && (LEVELS as readonly string[]).includes(v);

/* Starting practice plans per level; teachers change them on the Practice plans page. Same as the migration. */
export const DEFAULT_PLANS: Record<Level, ExerciseId[]> = {
  beginner: ["seven_notes", "om_riyaaz", "hmm_riyaaz", "lip_trill", "alankars", "sthayi", "breathing", "feeling"],
  intermediate: ["seven_notes", "om_riyaaz", "hmm_riyaaz", "lip_trill", "alankars", "sthayi", "antara", "swar_vistar", "taan_without_tabla", "dynamics", "feeling", "breathing", "karaoke"],
  advanced: [...EXERCISE_IDS],
};
