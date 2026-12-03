import { DEFAULT_PLANS, exercise, type Category, type ExerciseId, type Level } from "./categories";
import { addDays, weekStart } from "./week";

/* Clearly labelled sample students and practice, so the dashboard can be tried before the real roster
   is imported. Every demo student is flagged is_demo, has "(demo)" in the name and an example.invalid
   email that can't receive mail, and is removed in one click. */
export const DEMO_STUDENTS = [
  { name: "Ananya Sharma", level: "advanced", habit: 0.85, mins: [20, 35] },
  { name: "Ananya Sharma", level: "beginner", habit: 0.35, mins: [10, 25] },     // same name, tracked separately
  { name: "Kabir Mehta", level: "intermediate", habit: 0.6, mins: [15, 30] },
  { name: "Ishita Rao", level: "advanced", habit: 0.95, mins: [25, 50] },
  { name: "Rohan Iyer", level: "beginner", habit: 0.2, mins: [5, 15] },
  { name: "Meera Kapoor", level: "intermediate", habit: 0.7, mins: [10, 20] },
  { name: "Arjun Nair", level: "beginner", habit: 0, mins: [0, 0] },              // never practises
  { name: "Tara Desai", level: "intermediate", habit: 0.45, mins: [15, 40] },
] as const satisfies readonly { name: string; level: Level; habit: number; mins: readonly [number, number] }[];

const DETAILS: Record<Category, string[]> = {
  warmup: ["Sa to upper Sa", "Long Om on Sa", "Alankar 3"],
  bandish: ["Eri aali piya bina", "Payaliya jhankar"],
  alaap: ["Around Ga and Ni", "Mandra saptak", "Eri aali piya bina"],
  taan: ["Sapaat taans", "Teentaal, madhya laya", "Alankaric taans"],
  song: ["Lag jaa gale", "Abhi na jao chhod kar", "Tum hi ho"],
};
const RAAGS = ["Yaman", "Bhoopali", "Bhairav"];

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

export type DemoSession = { studentIndex: number; practice_date: string; source: "live" | "manual"; activities: { category: Category; exercise: ExerciseId; seconds: number; detail: string | null; raag: string | null }[] };

/* About six weeks of practice up to today */
export function demoSessions(today: string, weeks = 6): DemoSession[] {
  const r = rng(42);
  const out: DemoSession[] = [];
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  DEMO_STUDENTS.forEach((st, i) => {
    for (let d = start; d <= today; d = addDays(d, 1)) {
      if (r() > st.habit * 0.75) continue;
      const sessions = r() < 0.15 ? 2 : 1;
      for (let k = 0; k < sessions; k++) {
        const plan = DEFAULT_PLANS[st.level];
        const cats = plan.filter((e, j) => j === 0 || r() < 0.3);
        const total = (st.mins[0] + r() * (st.mins[1] - st.mins[0])) * 60;
        out.push({
          studentIndex: i, practice_date: d, source: r() < 0.6 ? "live" : "manual",
          activities: cats.map((e) => ({
            category: exercise(e).category,
            exercise: e,
            seconds: Math.max(60, Math.round((total / cats.length) * (0.6 + r() * 0.8))),
            detail: r() < 0.6 ? DETAILS[exercise(e).category][Math.floor(r() * DETAILS[exercise(e).category].length)] : null,
            raag: exercise(e).hasRaag ? RAAGS[Math.floor(r() * RAAGS.length)] : null,
          })),
        });
      }
    }
  });
  return out;
}
