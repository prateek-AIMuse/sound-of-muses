import type { Metadata } from "next";
import Link from "next/link";
import { SessionItem, WeekCard } from "@/components/practice-bits";
import { Stars } from "@/components/brand";
import { requireStudent } from "@/lib/auth";
import { formatMinutes } from "@/lib/format";
import { getSessions, getTargets } from "@/lib/queries";
import { targetForWeek, weekProgress } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { sessionSeconds } from "@/lib/types";
import { addDays, formatWeek, todayIst, weekStart } from "@/lib/week";
import { switchStudent } from "./actions";

export const metadata: Metadata = { title: "My riyaz | Riyaz Tracker" };

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ saved?: string; welcome?: string }> }) {
  const { viewer, student } = await requireStudent("/student");
  const { saved, welcome } = await searchParams;
  const db = await createClient();
  const today = todayIst();
  const monday = weekStart(today);
  const from = addDays(monday, -7 * 7);
  const [targets, sessions] = await Promise.all([getTargets(db), getSessions(db, { from, studentIds: [student.id] })]);
  const entries = sessions.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
  const week = weekProgress(entries, monday, targetForWeek(targets, monday));
  const thisWeek = sessions.filter((s) => s.practice_date >= monday);
  const past = Array.from({ length: 7 }, (_, i) => addDays(monday, -7 * (i + 1))).map((w) => weekProgress(entries, w, targetForWeek(targets, w)))
    .filter((w) => w.practiceDays > 0 || w.week_start >= weekStart(student.enrolled_on));
  const siblings = viewer.students.filter((s) => !s.archived_at);

  return (
    <main className="wrap stack-lg">
      <section className="stack-sm">
        <p className="eyebrow">Namaste</p>
        <h1>{student.full_name}</h1>
        {siblings.length > 1 && (
          <form action={switchStudent} className="student-switch" aria-label="Switch student">
            {siblings.map((s) => (
              <button key={s.id} name="student_id" value={s.id} className={`btn btn-small${s.id === student.id ? "" : " btn-ghost"}`} aria-pressed={s.id === student.id}>
                {s.full_name} <span className="small" style={{ opacity: 0.7 }}>{s.code}</span>
              </button>
            ))}
          </form>
        )}
      </section>

      {welcome && <p className="notice notice-ok" role="status">Welcome to the Riyaz Tracker! Your account is ready. Tap <b>Start Riyaz</b> when you sit down to practise.</p>}
      {saved && <p className="notice notice-ok" role="status">Practice saved. {week.stars ? `You have ${week.stars} of 3 stars this week.` : ""}</p>}

      <div className="hero-actions">
        <Link href="/student/practice" className="btn btn-xl">▶ Start Riyaz</Link>
        <Link href="/student/log/new" className="btn btn-xl btn-ghost">✎ Log Past Practice</Link>
      </div>

      <div className="grid-2">
        <WeekCard p={week} today={today} />
        <section className="stack" aria-labelledby="this-week">
          <div className="spread"><h2 id="this-week">This week&apos;s practice</h2><span className="muted num">{formatMinutes(week.seconds)}</span></div>
          {thisWeek.length ? <ul className="session-list">{thisWeek.map((s) => <SessionItem key={s.id} s={s} />)}</ul>
            : <p className="muted card">Nothing logged yet this week. Start a riyaz, or log practice you did earlier.</p>}
        </section>
      </div>

      <section className="stack" aria-labelledby="earlier">
        <div className="spread"><h2 id="earlier">Earlier weeks</h2><Link href="/student/history">Full log</Link></div>
        {!past.length && <p className="muted">Your earlier weeks will appear here.</p>}
        {past.length > 0 && <div className="table-wrap">
          <table>
            <thead><tr><th>Week</th><th className="num">Days</th><th className="num">Minutes</th><th>Stars</th></tr></thead>
            <tbody>
              {past.map((w) => (
                <tr key={w.week_start}>
                  <td>{formatWeek(w.week_start)}</td>
                  <td className="num">{w.practiceDays} / {w.target.practice_days}</td>
                  <td className="num">{Math.floor(w.seconds / 60)} / {w.target.weekly_minutes}</td>
                  <td><Stars n={w.stars} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </section>
    </main>
  );
}
