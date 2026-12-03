import type { Metadata } from "next";
import { getTargets } from "@/lib/queries";
import { targetForWeek } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatWeek, todayIst, weekStart } from "@/lib/week";
import { removeTarget, setTargets } from "../actions";

export const metadata: Metadata = { title: "Star targets | Riyaz Tracker" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const db = await createClient();
  const targets = await getTargets(db);
  const monday = weekStart(todayIst());
  const current = targetForWeek(targets, monday);
  const upcoming = targets.filter((t) => t.week_start > monday);
  const history = targets.filter((t) => t.week_start <= monday).reverse();
  const nextMondays = Array.from({ length: 12 }, (_, i) => addDays(monday, 7 * (i + 1)));

  return (
    <main className="wrap wrap-narrow stack-lg">
      <div className="stack-sm"><p className="eyebrow">Weekly stars</p><h1>Star targets</h1></div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <section className="card card-indigo stack">
        <p className="eyebrow" style={{ color: "#e2bf72" }}>This week · {formatWeek(monday)}</p>
        <p style={{ fontSize: "1.2rem" }}><b>{current.practice_days} practice days</b> and <b>{current.weekly_minutes} minutes</b></p>
        <p className="muted small">Each week (Monday–Sunday, India time) a student earns up to three stars: one for their first practice day, one for reaching the practice-day target, and one for reaching the minutes target. Several sessions on one day count as one practice day.</p>
      </section>

      <section className="card stack" aria-labelledby="change-title">
        <h2 id="change-title">Change targets for future weeks</h2>
        <p className="muted small">Changes start on a future Monday. This week and earlier weeks keep the targets they had, so stars already earned never change.</p>
        <form action={setTargets} className="stack">
          <div className="form-row form-row-3">
            <div className="field"><label htmlFor="days">Practice days</label><input id="days" name="practice_days" type="number" min={1} max={7} defaultValue={current.practice_days} required /></div>
            <div className="field"><label htmlFor="mins">Minutes per week</label><input id="mins" name="weekly_minutes" type="number" min={1} max={10080} defaultValue={current.weekly_minutes} required /></div>
            <div className="field"><label htmlFor="week">Starting</label>
              <select id="week" name="week_start">{nextMondays.map((m) => <option key={m} value={m}>{formatWeek(m)}</option>)}</select>
            </div>
          </div>
          <button className="btn" type="submit">Save targets</button>
        </form>
      </section>

      {upcoming.length > 0 && (
        <section className="stack">
          <h2>Scheduled changes</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>From the week of</th><th className="num">Days</th><th className="num">Minutes</th><th /></tr></thead>
            <tbody>{upcoming.map((t) => (
              <tr key={t.week_start}><td>{formatWeek(t.week_start)}</td><td className="num">{t.practice_days}</td><td className="num">{t.weekly_minutes}</td>
                <td><form action={removeTarget}><input type="hidden" name="week_start" value={t.week_start} /><button className="link-btn danger" type="submit">Cancel</button></form></td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}

      <section className="stack">
        <h2>Targets used so far</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>From the week of</th><th className="num">Days</th><th className="num">Minutes</th></tr></thead>
          <tbody>{history.map((t, i) => <tr key={t.week_start}><td>{i === history.length - 1 ? "The start" : formatWeek(t.week_start)}</td><td className="num">{t.practice_days}</td><td className="num">{t.weekly_minutes}</td></tr>)}</tbody>
        </table></div>
      </section>
    </main>
  );
}
