import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { CategoryBreakdown, WeeklyTrend } from "@/components/charts";
import { PeriodFilter } from "@/components/period-filter";
import { WeekCard } from "@/components/practice-bits";
import { emptyCategories, weeklyTrend } from "@/lib/analytics";
import { BadgeGrid, ExerciseChecklist, GoalCard, LevelPill } from "@/components/gamify";
import { GoalForm } from "@/components/goal-form";
import { badgesFor } from "@/lib/badges";
import { LEVELS, LEVEL_LABEL, activityLabel, byActivityOrder, slotOf, type ActivityKey } from "@/lib/categories";
import { GOAL_SELECT, goalProgress, type Goal } from "@/lib/goals";
import { levelPlans, planFor } from "@/lib/plans";
import { deleteGoal, saveStudentPlan, setStudentLevel } from "../../actions";
import { formatMinutes } from "@/lib/format";
import { parsePeriod } from "@/lib/period";
import { getSessions, getTargets } from "@/lib/queries";
import { scaleName } from "@/lib/scales";
import { targetForWeek, weekProgress } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { sessionSeconds, type Student } from "@/lib/types";
import { formatDate, formatDay, istDate, todayIst, weekStart } from "@/lib/week";

export const metadata: Metadata = { title: "Student record | Riyaz Tracker" };

export default async function StudentRecord({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string; from?: string; to?: string; ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const { data } = await db.from("students").select("*").eq("id", id).maybeSingle();
  const student = data as Student | null;
  if (!student) notFound();
  const period = sp.week || sp.from ? parsePeriod(sp) : null;
  const [targets, sessions, plan, plans, goalRows] = await Promise.all([
    getTargets(db), getSessions(db, { studentIds: [id] }), planFor(db, student), levelPlans(db),
    db.from("goals").select(GOAL_SELECT).or(`student_id.eq.${id},level.eq.${student.level}`).order("ends_on", { ascending: false }),
  ]);
  const goals = (goalRows.data ?? []) as Goal[];
  const today = todayIst(), monday = weekStart(today);
  const entries = sessions.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
  const shownWeek = period?.week ?? monday;
  const week = weekProgress(entries, shownWeek, targetForWeek(targets, shownWeek));
  const trend = weeklyTrend(sessions, period ? weekStart(period.to) : monday, 12, targets);
  const inPeriod = period ? sessions.filter((s) => s.practice_date >= period.from && s.practice_date <= period.to) : sessions;
  const cats = emptyCategories();
  inPeriod.forEach((s) => s.practice_activities.forEach((a) => { cats[a.category] += a.seconds; }));
  const shown = period ?? parsePeriod({}, today);
  const byEx = new Map<string, ActivityKey & { seconds: number; sessions: number }>();
  inPeriod.forEach((s) => s.practice_activities.forEach((a) => {
    const row = byEx.get(slotOf(a)) ?? { category: a.category, exercise: a.exercise, seconds: 0, sessions: 0 };
    row.seconds += a.seconds; row.sessions += 1; byEx.set(slotOf(a), row);
  }));
  const exRows = [...byEx.values()].sort(byActivityOrder);
  const badges = badgesFor(sessions, plan, targets, today);
  const back = `/admin/students/${id}`;

  return (
    <main className="wrap stack-lg">
      <section className="spread">
        <div className="stack-sm">
          <p className="eyebrow"><Link href={`/admin${period ? `?${period.query}` : ""}`}>Overview</Link> · Student record</p>
          <h1>{student.full_name}</h1>
          <p className="muted">
            <LevelPill level={student.level} /> {student.code} · {student.email} · on the roster from {formatDate(student.enrolled_on)}{" "}
            {student.is_demo && <span className="pill pill-demo">Demo</span>}{" "}
            {student.archived_at && <span className="pill pill-archived">Archived {formatDate(istDate(new Date(student.archived_at)))}</span>}
          </p>
        </div>
        <a className="btn btn-small btn-ghost" href={`/admin/export/activities?student=${id}${period ? `&${period.query}` : ""}`} download>Export {period ? "this period" : "all activity"} (CSV)</a>
      </section>

      {sp.ok && <p className="notice notice-ok" role="status">{sp.ok}</p>}
      {sp.error && <p className="notice notice-error" role="alert">{sp.error}</p>}

      <div className="grid-2">
        <section className="card stack" id="plan" aria-labelledby="plan-title">
          <div className="spread"><h2 id="plan-title">Level and practice plan</h2></div>
          <form action={setStudentLevel} className="row">
            <input type="hidden" name="id" value={id} />
            <label htmlFor="level" className="label">Batch</label>
            <select id="level" name="level" defaultValue={student.level} style={{ width: "auto" }}>
              {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
            </select>
            <button className="btn btn-small btn-ghost" type="submit">Change level</button>
          </form>
          <form action={saveStudentPlan} className="stack">
            <input type="hidden" name="id" value={id} />
            <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label">Exercises {student.full_name.split(" ")[0]} sees</legend>
              <label className="check"><input type="radio" name="mode" value="level" defaultChecked={!student.custom_plan} /> The {LEVEL_LABEL[student.level]} plan ({plans[student.level].length} exercises)</label>
              <label className="check"><input type="radio" name="mode" value="custom" defaultChecked={student.custom_plan} /> A custom plan: the exercises ticked below</label>
            </fieldset>
            <ExerciseChecklist checked={plan} idPrefix="sp" />
            <span className="hint small muted">Ticks start from their current plan. Switch to “custom” to give them their own set; the level&apos;s plan is changed on <Link href="/admin/plans">Practice plans</Link>.</span>
            <button className="btn btn-small" type="submit">Save plan</button>
          </form>
        </section>

        <section className="card stack" id="goals" aria-labelledby="goals-title">
          <h2 id="goals-title">Goals</h2>
          {goals.length ? <div className="stack-sm">{goals.map((g) => (
            <GoalCard key={g.id} goal={g} progress={goalProgress(g, sessions, today)} who={g.level ? `${LEVEL_LABEL[g.level]} batch goal` : "Personal goal"}>
              <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="back" value={`${back}#goals`} /><button className="link-btn danger" type="submit">{g.level ? "Remove batch goal (whole batch)" : "Remove goal"}</button></form>
            </GoalCard>
          ))}</div> : <p className="muted small">No goals yet.</p>}
          {student.level === "advanced" ? (
            <details>
              <summary className="btn btn-small btn-ghost">Set a personal goal</summary>
              <div style={{ marginTop: 12 }}><GoalForm audiences={[{ value: `student:${id}`, label: student.full_name }]} back={`${back}#goals`} today={today} idPrefix="pg" /></div>
            </details>
          ) : <p className="small muted">Personal goals are for the Advanced batch. Set goals for the {LEVEL_LABEL[student.level]} batch on <Link href="/admin/goals">Goals</Link>.</p>}
        </section>
      </div>

      <section className="card stack" aria-labelledby="badges-title">
        <h2 id="badges-title">Badges</h2>
        <BadgeGrid badges={badges} />
      </section>

      <PeriodFilter period={shown} base={`/admin/students/${id}`} />
      {period && <p className="muted small">Showing {period.label}. <Link href={`/admin/students/${id}`}>Show all time</Link></p>}

      <div className="grid-2">
        <WeekCard p={week} today={today} title={shownWeek === monday ? "This week" : "Selected week"} />
        <section className="card stack">
          <b>Weekly trend (12 weeks)</b>
          <WeeklyTrend weeks={trend} />
        </section>
      </div>

      <div className="grid-2">
        <section className="card"><CategoryBreakdown totals={cats} title={period ? `Time by category, ${period.label}` : "Time by category, all time"} /></section>
        <section className="card stack-sm" aria-labelledby="ex-title">
          <b id="ex-title">Time by exercise{period ? `, ${period.label}` : ", all time"}</b>
          <div className="table-wrap">
            <table data-testid="exercise-table">
              <thead><tr><th>Exercise</th><th className="num">Times</th><th className="num">Minutes</th></tr></thead>
              <tbody>
                {exRows.map((r) => (
                  <tr key={slotOf(r)}>
                    <td><span className="dot" style={{ background: `var(--cat-${r.category})` }} /> {activityLabel(r)}{r.exercise && !plan.includes(r.exercise) ? <span className="muted small"> (not in plan now)</span> : ""}</td>
                    <td className="num">{r.sessions}</td>
                    <td className="num">{Math.round(r.seconds / 60)}</td>
                  </tr>
                ))}
                {!exRows.length && <tr><td colSpan={3} className="muted">No practice{period ? " in this period" : " yet"}.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="stack" aria-labelledby="log-title">
        <div className="spread"><h2 id="log-title">Every logged activity</h2><span className="muted num">{inPeriod.length} sessions · {formatMinutes(inPeriod.reduce((a, s) => a + sessionSeconds(s), 0))}</span></div>
        <div className="table-wrap">
          <table data-testid="activity-table">
            <thead><tr><th>Date</th><th>Exercise</th><th>Details</th><th className="num">Minutes</th><th>Session</th></tr></thead>
            <tbody>
              {inPeriod.flatMap((s) => [...s.practice_activities].sort(byActivityOrder).map((a, i, arr) => (
                <tr key={`${s.id}-${slotOf(a)}`}>
                  {i === 0 && <td rowSpan={arr.length} className="num">{formatDay(s.practice_date)}</td>}
                  <td><span className="dot" style={{ background: `var(--cat-${a.category})` }} /> {activityLabel(a)}</td>
                  <td className="small">{a.detail ?? <span className="muted">–</span>}{a.raag ? ` · Raag ${a.raag}` : ""}</td>
                  <td className="num">{(a.seconds / 60).toFixed(a.seconds % 60 ? 1 : 0)}</td>
                  {i === 0 && (
                    <td rowSpan={arr.length} className="small">
                      <span className={`pill pill-${s.source}`}>{s.source === "manual" ? "Manual" : "Live"}</span> {formatMinutes(sessionSeconds(s))}
                      {s.edited_at && <span className="muted"> · corrected</span>}
                      {s.tanpura_scale && <><br /><span className="muted">Tanpura {scaleName(s.tanpura_scale)}</span></>}
                      {s.notes && <><br /><span className="muted">“{s.notes}”</span></>}
                    </td>
                  )}
                </tr>
              )))}
              {!inPeriod.length && <tr><td colSpan={5} className="muted">No practice logged{period ? " in this period" : " yet"}.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
