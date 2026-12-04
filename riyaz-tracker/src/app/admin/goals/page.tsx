import type { Metadata } from "next";
import Link from "@/components/link";
import { GoalCard } from "@/components/gamify";
import { GoalForm } from "@/components/goal-form";
import { LEVELS, LEVEL_LABEL } from "@/lib/categories";
import { GOAL_SELECT, goalProgress, type Goal, type GoalProgress, type GoalStatus } from "@/lib/goals";
import { fetchAll, getSessions } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";
import { todayIst } from "@/lib/week";
import { deleteGoal } from "../actions";

export const metadata: Metadata = { title: "Goals | Riyaz Tracker" };

export default async function Goals({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; show?: string }> }) {
  const { ok, error, show } = await searchParams;
  const past = show === "past";
  const db = await createClient();
  const today = todayIst();
  const [{ data }, students] = await Promise.all([
    db.from("goals").select(GOAL_SELECT).order("starts_on", { ascending: false }),
    fetchAll<Student>((a, b) => db.from("students").select("*").is("archived_at", null).order("full_name").range(a, b)),
  ]);
  const goals = ((data ?? []) as Goal[]).filter((g) => (past ? g.ends_on < today : g.ends_on >= today));
  const from = goals.reduce((m, g) => (g.starts_on < m ? g.starts_on : m), today);
  const sessions = goals.length ? await getSessions(db, { from }) : [];
  const byStudent = new Map<string, typeof sessions>();
  for (const s of sessions) byStudent.set(s.student_id, [...(byStudent.get(s.student_id) ?? []), s]);
  const name = new Map(students.map((s) => [s.id, s.full_name]));
  const advanced = students.filter((s) => s.level === "advanced" && !s.is_demo);

  const audiences = [
    ...LEVELS.map((l) => ({ value: `level:${l}`, label: `${LEVEL_LABEL[l]} batch (everyone)`, group: "A whole batch" })),
    ...students.filter((s) => s.level === "advanced").map((s) => ({ value: `student:${s.id}`, label: `${s.full_name} (${s.code})`, group: "One Advanced student" })),
  ];

  return (
    <main className="wrap stack-lg">
      <div className="stack-sm">
        <p className="eyebrow">Teaching</p>
        <h1>Goals</h1>
        <p className="muted">Batch goals apply to everyone at a level, for example <i>15 minutes of practice every day for the next month</i>. Students in the Advanced batch can also have personal goals. Students see their goals, and celebrate the ones they achieve, on their home page.</p>
      </div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="grid-2">
        <section className="card stack" aria-labelledby="new-goal">
          <h2 id="new-goal">Set a goal</h2>
          <GoalForm audiences={audiences} back="/admin/goals" today={today} />
          {!advanced.length && <p className="small muted">No students are in the Advanced batch yet, so only batch goals can be set. Change a student&apos;s level on the Students page.</p>}
        </section>

        <section className="stack" aria-labelledby="list-goals">
          <div className="spread">
            <h2 id="list-goals">{past ? "Finished goals" : "Current and upcoming goals"}</h2>
            <nav className="tabs" aria-label="Which goals">
              <Link className="tab" href="/admin/goals" aria-current={!past ? "page" : undefined}>Current</Link>
              <Link className="tab" href="/admin/goals?show=past" aria-current={past ? "page" : undefined}>Finished</Link>
            </nav>
          </div>
          {!goals.length && <p className="muted card">No {past ? "finished" : "current"} goals.</p>}
          {goals.map((g) => {
            const members = g.level ? students.filter((s) => s.level === g.level) : students.filter((s) => s.id === g.student_id);
            const tally: Record<GoalStatus, number> = { upcoming: 0, active: 0, achieved: 0, missed: 0 };
            const rows = members.map((s) => { const p = goalProgress(g, byStudent.get(s.id) ?? [], today); tally[p.status]++; return { s, p }; });
            const single = rows[0]?.p ?? goalProgress(g, [], today);
            const batch: GoalProgress = {
              status: today < g.starts_on ? "upcoming" : today <= g.ends_on ? "active" : members.length && tally.achieved === members.length ? "achieved" : "missed",
              done: tally.achieved, of: members.length, pct: members.length ? Math.round((tally.achieved / members.length) * 100) : 0,
              summary: `${tally.achieved} of ${members.length} student${members.length === 1 ? "" : "s"} achieved${tally.active ? ` · ${tally.active} on track` : ""}`,
            };
            return (
              <GoalCard key={g.id} goal={g} progress={g.level ? batch : single}
                who={g.level ? `${LEVEL_LABEL[g.level]} batch` : name.get(g.student_id ?? "") ?? "Student no longer on the roster"}>
                {g.level && rows.length > 0 && (
                  <details>
                    <summary className="small">Each student</summary>
                    <ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                      {rows.map(({ s, p }) => <li key={s.id}><Link href={`/admin/students/${s.id}#goals`}>{s.full_name}</Link>: {p.summary}{p.status === "achieved" ? " 🏅" : ""}</li>)}
                    </ul>
                  </details>
                )}
                <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="back" value={past ? "/admin/goals?show=past" : "/admin/goals"} /><button className="link-btn danger" type="submit">Remove goal</button></form>
              </GoalCard>
            );
          })}
        </section>
      </div>
    </main>
  );
}
