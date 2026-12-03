import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryBreakdown, WeeklyTrend } from "@/components/charts";
import { PeriodFilter } from "@/components/period-filter";
import { WeekCard } from "@/components/practice-bits";
import { emptyCategories, weeklyTrend } from "@/lib/analytics";
import { CATEGORY_INFO, byCategoryOrder } from "@/lib/categories";
import { formatMinutes } from "@/lib/format";
import { parsePeriod } from "@/lib/period";
import { getSessions, getTargets } from "@/lib/queries";
import { scaleName } from "@/lib/scales";
import { targetForWeek, weekProgress } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { sessionSeconds, type Student } from "@/lib/types";
import { formatDate, formatDay, istDate, todayIst, weekStart } from "@/lib/week";

export const metadata: Metadata = { title: "Student record | Riyaz Tracker" };

export default async function StudentRecord({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string; from?: string; to?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const { data } = await db.from("students").select("*").eq("id", id).maybeSingle();
  const student = data as Student | null;
  if (!student) notFound();
  const period = sp.week || sp.from ? parsePeriod(sp) : null;
  const [targets, sessions] = await Promise.all([getTargets(db), getSessions(db, { studentIds: [id] })]);
  const today = todayIst(), monday = weekStart(today);
  const entries = sessions.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
  const shownWeek = period?.week ?? monday;
  const week = weekProgress(entries, shownWeek, targetForWeek(targets, shownWeek));
  const trend = weeklyTrend(sessions, period ? weekStart(period.to) : monday, 12, targets);
  const inPeriod = period ? sessions.filter((s) => s.practice_date >= period.from && s.practice_date <= period.to) : sessions;
  const cats = emptyCategories();
  inPeriod.forEach((s) => s.practice_activities.forEach((a) => { cats[a.category] += a.seconds; }));
  const shown = period ?? parsePeriod({}, today);

  return (
    <main className="wrap stack-lg">
      <section className="spread">
        <div className="stack-sm">
          <p className="eyebrow"><Link href={`/admin${period ? `?${period.query}` : ""}`}>Overview</Link> · Student record</p>
          <h1>{student.full_name}</h1>
          <p className="muted">
            {student.code} · {student.email} · on the roster from {formatDate(student.enrolled_on)}{" "}
            {student.is_demo && <span className="pill pill-demo">Demo</span>}{" "}
            {student.archived_at && <span className="pill pill-archived">Archived {formatDate(istDate(new Date(student.archived_at)))}</span>}
          </p>
        </div>
        <a className="btn btn-small btn-ghost" href={`/admin/export/activities?student=${id}${period ? `&${period.query}` : ""}`} download>Export {period ? "this period" : "all activity"} (CSV)</a>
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

      <section className="card"><CategoryBreakdown totals={cats} title={period ? `Time by category, ${period.label}` : "Time by category, all time"} /></section>

      <section className="stack" aria-labelledby="log-title">
        <div className="spread"><h2 id="log-title">Every logged activity</h2><span className="muted num">{inPeriod.length} sessions · {formatMinutes(inPeriod.reduce((a, s) => a + sessionSeconds(s), 0))}</span></div>
        <div className="table-wrap">
          <table data-testid="activity-table">
            <thead><tr><th>Date</th><th>Category</th><th>Details</th><th className="num">Minutes</th><th>Session</th></tr></thead>
            <tbody>
              {inPeriod.flatMap((s) => [...s.practice_activities].sort(byCategoryOrder).map((a, i, arr) => (
                <tr key={`${s.id}-${a.category}`}>
                  {i === 0 && <td rowSpan={arr.length} className="num">{formatDay(s.practice_date)}</td>}
                  <td><span className="dot" style={{ background: `var(--cat-${a.category})` }} /> {CATEGORY_INFO[a.category].label}</td>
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
