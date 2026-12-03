import { CATEGORIES, type Category } from "./categories";
import { addDays, weekStart } from "./week";

/* Clearly labelled sample students and practice, so the dashboard can be tried before the real roster
   is imported. Every demo student is flagged is_demo, has "(demo)" in the name and an example.invalid
   email that can't receive mail, and is removed in one click. */
export const DEMO_STUDENTS = [
  { name: "Ananya Sharma", habit: 0.85, mins: [20, 35] },
  { name: "Ananya Sharma", habit: 0.35, mins: [10, 25] },     // same name, tracked separately
  { name: "Kabir Mehta", habit: 0.6, mins: [15, 30] },
  { name: "Ishita Rao", habit: 0.95, mins: [25, 50] },
  { name: "Rohan Iyer", habit: 0.2, mins: [5, 15] },
  { name: "Meera Kapoor", habit: 0.7, mins: [10, 20] },
  { name: "Arjun Nair", habit: 0, mins: [0, 0] },              // never practises
  { name: "Tara Desai", habit: 0.45, mins: [15, 40] },
];

const DETAILS: Record<Category, string[]> = {
  warmup: ["Omkar", "Breathing", "Lip trills"],
  seven_notes: ["Ascending Sa Re Ga Ma Pa Dha Ni", "Descending Sa Ni Dha Pa Ma Ga Re", "Aaroh and avroh"],
  alankars: ["Alankar 1", "Alankar 3", "Sa Re Ga, Re Ga Ma"],
  bandish: ["Eri aali piya bina", "Payaliya jhankar"],
  song: ["Lag jaa gale", "Abhi na jao chhod kar", "Tum hi ho"],
};
const RAAGS = ["Yaman", "Bhoopali", "Bhairav"];

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

export type DemoSession = { studentIndex: number; practice_date: string; source: "live" | "manual"; activities: { category: Category; seconds: number; detail: string | null; raag: string | null }[] };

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
        const cats = CATEGORIES.filter((c, j) => j === 0 || r() < 0.55);
        const total = (st.mins[0] + r() * (st.mins[1] - st.mins[0])) * 60;
        out.push({
          studentIndex: i, practice_date: d, source: r() < 0.6 ? "live" : "manual",
          activities: cats.map((c) => ({
            category: c,
            seconds: Math.max(60, Math.round((total / cats.length) * (0.6 + r() * 0.8))),
            detail: r() < 0.6 ? DETAILS[c][Math.floor(r() * DETAILS[c].length)] : null,
            raag: c === "bandish" ? RAAGS[Math.floor(r() * RAAGS.length)] : null,
          })),
        });
      }
    }
  });
  return out;
}
