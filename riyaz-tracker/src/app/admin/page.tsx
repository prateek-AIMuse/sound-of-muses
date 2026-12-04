import type { Metadata } from "next";
import Link from "@/components/link";
import { Stars } from "@/components/brand";
import { CategoryBreakdown } from "@/components/charts";
import { PeriodFilter } from "@/components/period-filter";
import { formatMinutes, pct } from "@/lib/format";
import { parsePeriod } from "@/lib/period";
import { loadReport } from "@/lib/report";
import { targetForWeek } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/week";

export const metadata: Metadata = { title: "Academy overview | Riyaz Tracker" };

const SHOW = { all: "Everyone", zero: "No practice", practised: "Practised", both: "Met both targets" } as const;
type Show = keyof typeof SHOW;

export default async function AdminOverview({ searchParams }: { searchParams: Promise<{ week?: string; from?: string; to?: string; q?: string; show?: string }> }) {
  const sp = await searchParams;
  const period = parsePeriod(sp);
  const db = await createClient();
  const { rows, kpis, categories, hasDemo, targets } = await loadReport(db, period);
  const q = (sp.q ?? "").trim().toLowerCase();
  const show: Show = sp.show && sp.show in SHOW ? (sp.show as Show) : "all";
  const visible = rows.filter((r) =>
    (!q || r.student.full_name.toLowerCase().includes(q) || r.student.email.includes(q) || r.student.code.toLowerCase() === q) &&
    (show === "all" || (show === "zero" ? r.sessions === 0 : show === "practised" ? r.sessions > 0 : !!r.week && r.week.earned.days && r.week.earned.minutes)));
  const t = period.week ? targetForWeek(targets, period.week) : null;
  const zeroInRange = rows.filter((r) => r.sessions === 0).length;
  const keep = `&${period.query}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <main className="wrap stack-lg">
      <section className="spread">
        <div className="stack-sm"><p className="eyebrow">Academy overview</p><h1>{period.label}</h1></div>
        <div className="row">
          <a className="btn btn-small btn-ghost" href={`/admin/export/summary?${period.query}`} download>Student summary CSV</a>
          <a className="btn btn-small btn-ghost" href={`/admin/export/activities?${period.query}`} download>Activity log CSV</a>
        </div>
      </section>

      {hasDemo && <p className="notice notice-info"><b>Demo data is loaded.</b> Students marked <span className="pill pill-demo">Demo</span> are samples. Remove them from <Link href="/admin/students">Students</Link> once the real roster is imported.</p>}
      {rows.length === 0 && <p className="notice notice-info">No students yet. <Link href="/admin/students">Add students or import the roster</Link>, or load demo data to try things out.</p>}

      <PeriodFilter period={period} base="/admin" />

      {period.week && t ? (
        <section aria-labelledby="kpi-title" className="stack">
          <h2 id="kpi-title" className="sr-only">This week in numbers</h2>
          <p className="muted small">Targets this week: {t.practice_days} practice days and {t.weekly_minutes} minutes. Every figure is out of the same {kpis.roster} enrolled students.</p>
          <div className="kpis" data-testid="kpis">
            <Kpi v={kpis.roster} l="Enrolled students" />
            <Kpi v={kpis.practised} p={pct(kpis.practised, kpis.roster)} l="Practised at least once" />
            <Kpi v={kpis.metDays} p={pct(kpis.metDays, kpis.roster)} l={`Met the ${t.practice_days}-day target`} />
            <Kpi v={kpis.metBoth} p={pct(kpis.metBoth, kpis.roster)} l="Met both targets" />
            <Kpi v={kpis.zero} p={pct(kpis.zero, kpis.roster)} l="Logged zero practice" alert={kpis.zero > 0} />
          </div>
        </section>
      ) : (
        <section className="stack">
          <p className="muted small">Targets are weekly, so target counts are shown when one week is selected. Stars below add up every week the range touches.</p>
          <div className="kpis">
            <Kpi v={rows.length} l="Enrolled students" />
            <Kpi v={rows.length - zeroInRange} p={pct(rows.length - zeroInRange, rows.length)} l="Practised at least once" />
            <Kpi v={zeroInRange} p={pct(zeroInRange, rows.length)} l="Logged zero practice" alert={zeroInRange > 0} />
          </div>
        </section>
      )}

      <div className="grid-2">
        <section className="card"><CategoryBreakdown totals={categories} title="Academy practice by category" /></section>
        <section className="card stack">
          <b>Top practice this period</b>
          <ol className="stack-sm" style={{ margin: 0, paddingLeft: 20 }}>
            {[...rows].filter((r) => r.seconds > 0).sort((a, b) => b.seconds - a.seconds).slice(0, 5).map((r) => (
              <li key={r.student.id}><Link href={`/admin/students/${r.student.id}?${period.query}`}>{r.student.full_name}</Link> <span className="muted num">{formatMinutes(r.seconds)} · {r.practiceDays} day{r.practiceDays === 1 ? "" : "s"}</span></li>
            ))}
          </ol>
          {rows.every((r) => r.seconds === 0) && <p className="muted small">No practice logged yet.</p>}
        </section>
      </div>

      <section className="stack" id="roster" aria-labelledby="roster-title">
        <div className="spread">
          <h2 id="roster-title">Students</h2>
          <form className="row" action="/admin#roster">
            {period.week ? <input type="hidden" name="week" value={period.week} /> : <><input type="hidden" name="from" value={period.from} /><input type="hidden" name="to" value={period.to} /></>}
            <input type="hidden" name="show" value={show} />
            <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Search name, email or ID" aria-label="Search students" style={{ width: 240 }} />
            <button className="btn btn-small btn-ghost" type="submit">Search</button>
          </form>
        </div>
        <nav className="tabs" aria-label="Filter students">
          {(Object.keys(SHOW) as Show[]).filter((k) => k !== "both" || period.week).map((k) => (
            <Link key={k} className="tab" href={`/admin?show=${k}${keep}#roster`} aria-current={show === k ? "page" : undefined}>{SHOW[k]}</Link>
          ))}
        </nav>
        <div className="table-wrap">
          <table data-testid="roster-table">
            <thead><tr><th>Student</th><th className="num">Practice days</th><th className="num">Sessions</th><th className="num">Total minutes</th><th>Last practice</th><th>{period.week ? "Weekly stars" : "Stars (weeks in range)"}</th></tr></thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.student.id} className={r.sessions === 0 ? "is-zero" : undefined}>
                  <td>
                    <Link href={`/admin/students/${r.student.id}?${period.query}`}><b>{r.student.full_name}</b></Link>
                    <br /><span className="muted small">{r.student.code}</span>{" "}
                    {r.student.is_demo && <span className="pill pill-demo">Demo</span>}{" "}
                    {r.student.archived_at && <span className="pill pill-archived">Archived</span>}
                  </td>
                  <td className="num">{r.practiceDays}</td>
                  <td className="num">{r.sessions}</td>
                  <td className="num">{Math.floor(r.seconds / 60)}</td>
                  <td className="num">{r.lastPractice ? formatDate(r.lastPractice) : <span className="muted">Never</span>}</td>
                  <td>{period.week ? <Stars n={r.stars} /> : <span className="num">{r.stars} / {r.maxStars}</span>}</td>
                </tr>
              ))}
              {!visible.length && <tr><td colSpan={6} className="muted">No students match.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="muted small">Shaded rows logged no practice in this period.</p>
      </section>
    </main>
  );
}

function Kpi({ v, p, l, alert }: { v: number; p?: number; l: string; alert?: boolean }) {
  return (
    <div className={`kpi${alert ? " alert" : ""}`}>
      <span className="v">{v}</span>
      {p !== undefined && <span className="p">{p}%</span>}
      <span className="l">{l}</span>
    </div>
  );
}
