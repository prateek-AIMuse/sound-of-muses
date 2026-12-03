import type { Metadata } from "next";
import { ExerciseChecklist, LevelPill } from "@/components/gamify";
import { LEVELS, LEVEL_LABEL } from "@/lib/categories";
import { levelPlans } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { saveLevelPlan } from "../actions";

export const metadata: Metadata = { title: "Practice plans | Riyaz Tracker" };

export default async function Plans({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const db = await createClient();
  const [plans, { data: custom }] = await Promise.all([levelPlans(db), db.from("students").select("level").eq("custom_plan", true).is("archived_at", null)]);
  const customCount = (l: string) => (custom ?? []).filter((s) => s.level === l).length;
  return (
    <main className="wrap stack-lg">
      <div className="stack-sm">
        <p className="eyebrow">Teaching</p>
        <h1>Practice plans</h1>
        <p className="muted">Choose the riyaz exercises each batch practises. Students only see the exercises in their plan, on the practice screen and when logging past practice. To give one student something different, open their record and choose a custom plan.</p>
      </div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {LEVELS.map((l) => (
        <section key={l} id={l} className="card stack" aria-labelledby={`plan-${l}`}>
          <div className="spread">
            <h2 id={`plan-${l}`}>{LEVEL_LABEL[l]} plan</h2>
            <span className="row"><LevelPill level={l} /><span className="muted small">{plans[l].length} exercises{customCount(l) ? ` · ${customCount(l)} student${customCount(l) === 1 ? " has" : "s have"} a custom plan` : ""}</span></span>
          </div>
          <form action={saveLevelPlan} className="stack" data-testid={`plan-form-${l}`}>
            <input type="hidden" name="level" value={l} />
            <ExerciseChecklist checked={plans[l]} idPrefix={`pl-${l}`} />
            <div><button className="btn btn-small" type="submit">Save {LEVEL_LABEL[l]} plan</button></div>
          </form>
        </section>
      ))}
    </main>
  );
}
