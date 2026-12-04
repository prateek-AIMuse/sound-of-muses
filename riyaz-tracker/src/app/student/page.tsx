import type { Metadata } from "next";
import Link from "@/components/link";
import { SessionItem, WeekCard } from "@/components/practice-bits";
import { Stars } from "@/components/brand";
import { requireStudent } from "@/lib/auth";
import { formatMinutes } from "@/lib/format";
import { getSessions, getTargets } from "@/lib/queries";
import { targetForWeek, weekProgress } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { sessionSeconds } from "@/lib/types";
import { addDays, formatWeek, todayIst, weekStart } from "@/lib/week";
import { BadgeGrid, GoalCard, LevelPill } from "@/components/gamify";
import { badgesFor } from "@/lib/badges";
import { loadBoards } from "@/lib/boards-data";
import { GOAL_SELECT, goalProgress, type Goal } from "@/lib/goals";
import { MEDAL } from "@/lib/leaderboard";
import { planFor } from "@/lib/plans";
import { switchStudent } from "./actions";

export const metadata: Metadata = { title: "My riyaz | Riyaz Tracker" };

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ saved?: string; welcome?: string }> }) {
  const { viewer, student } = await requireStudent("/student");
  const { saved, welcome } = await searchParams;
  const db = await createClient();
  const today = todayIst();
  const monday = weekStart(today);
  const from = addDays(monday, -7 * 7);
  const [targets, allSessions, plan, goalRows, boards] = await Promise.all([
    getTargets(db), getSessions(db, { studentIds: [student.id] }), planFor(db, student),
    db.from("goals").select(GOAL_SELECT).or(`student_id.eq.${student.id},level.eq.${student.level}`).order("ends_on"),
    loadBoards(student.level, "week", today, { includeDemo: student.is_demo }),
  ]);
  const sessions = allSessions.filter((s) => s.practice_date >= from);
  const goals = ((goalRows.data ?? []) as Goal[]).map((g) => ({ g, p: goalProgress(g, allSessions, today) }));
  const current = goals.filter(({ p }) => p.status === "active" || p.status === "upcoming");
  const achieved = goals.filter(({ p }) => p.status === "achieved").sort((a, b) => b.g.ends_on.localeCompare(a.g.ends_on));
  const badges = badgesFor(allSessions, plan, targets, today);
  const places = boards.boards.flatMap((b) => b.rows.filter((r) => r.student.id === student.id && r.rank <= 3).map((r) => ({ b, rank: r.rank })));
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
        <p className="row"><LevelPill level={student.level} /><span className="muted small">{plan.length} exercise{plan.length === 1 ? "" : "s"} in your practice plan</span></p>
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

      {(current.length > 0 || achieved.length > 0) && (
        <section className="stack" aria-labelledby="goals-title">
          <h2 id="goals-title">My goals</h2>
          {current.length > 0 && <div className="goals">{current.map(({ g, p }) => <GoalCard key={g.id} goal={g} progress={p} who={g.level ? "Batch goal" : "Personal goal"} />)}</div>}
          {achieved.length > 0 && (
            <div className="stack-sm" data-testid="achieved-goals">
              <h3>🏅 Goals I&apos;ve achieved</h3>
              <div className="goals">{achieved.map(({ g, p }) => <GoalCard key={g.id} goal={g} progress={p} who={g.level ? "Batch goal" : "Personal goal"} />)}</div>
            </div>
          )}
        </section>
      )}

      <section className="stack" aria-labelledby="recog-title">
        <div className="spread"><h2 id="recog-title">Recognition</h2><Link href="/student/leaderboard">Leaderboard →</Link></div>
        {places.length > 0
          ? <div className="podium">{places.map(({ b, rank }) => <span key={b.id} className="chip">{MEDAL[rank - 1]} {b.title} <span className="muted small">this week</span></span>)}</div>
          : <p className="muted small">Practise this week to get on your batch&apos;s leaderboards: warm-up, swara practice, consistency, variety and more.</p>}
        <BadgeGrid badges={badges} />
      </section>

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
