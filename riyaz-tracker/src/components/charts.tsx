import { Stars } from "./brand";
import { CATEGORIES, CATEGORY_INFO, type Category } from "@/lib/categories";
import { formatMinutes, pct } from "@/lib/format";
import type { WeekProgress } from "@/lib/stars";
import { formatDate, formatWeek } from "@/lib/week";

/* Share of practice time per category: one stacked bar with a labelled legend (values always visible) */
export function CategoryBreakdown({ totals, title }: { totals: Record<Category, number>; title: string }) {
  const sum = CATEGORIES.reduce((a, c) => a + totals[c], 0);
  return (
    <figure className="stack" style={{ margin: 0 }}>
      <figcaption className="spread"><b>{title}</b><span className="muted num">{formatMinutes(sum)}</span></figcaption>
      {sum > 0 ? (
        <div className="catbar" role="img" aria-label={`${title}: ` + CATEGORIES.map((c) => `${CATEGORY_INFO[c].label} ${pct(totals[c], sum)}%`).join(", ")}>
          {CATEGORIES.filter((c) => totals[c] > 0).map((c) => (
            <span key={c} style={{ flex: totals[c], background: `var(--cat-${c})` }} title={`${CATEGORY_INFO[c].label}: ${formatMinutes(totals[c])} (${pct(totals[c], sum)}%)`} />
          ))}
        </div>
      ) : <p className="muted small">No practice in this period.</p>}
      <ul className="legend">
        {CATEGORIES.map((c) => (
          <li key={c}>
            <span className="dot" style={{ background: `var(--cat-${c})`, width: 14, height: 14 }} aria-hidden="true" />
            <span>{CATEGORY_INFO[c].label}</span>
            <span className="v">{formatMinutes(totals[c])}</span>
            <span className="p">{pct(totals[c], sum)}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* Minutes per week, with the minutes target as a dashed line and stars under each week */
export function WeeklyTrend({ weeks }: { weeks: WeekProgress[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.seconds / 60), ...weeks.map((w) => w.target.weekly_minutes)) * 1.1;
  const target = weeks[weeks.length - 1]?.target.weekly_minutes ?? 0;
  const sameTarget = weeks.every((w) => w.target.weekly_minutes === target);
  return (
    <figure className="trend" style={{ margin: 0 }}>
      <figcaption className="muted small">Minutes practised each week{sameTarget ? `; dashed line: ${target}-minute target` : ""}.</figcaption>
      <div className="trend-plot">
        {sameTarget && <div className="trend-target" style={{ bottom: `${(target / max) * 100}%` }}><b>{target} min</b></div>}
        {weeks.map((w) => {
          const mins = Math.floor(w.seconds / 60);
          return (
            <div key={w.week_start} className={`trend-bar${w.earned.minutes ? " met" : ""}`} title={`${formatWeek(w.week_start)}: ${mins} min, ${w.practiceDays} days, ${w.stars} stars`}>
              <span style={{ height: `${(mins / max) * 100}%` }} />
            </div>
          );
        })}
      </div>
      <div className="trend-axis" aria-hidden="true">
        {weeks.map((w) => <div key={w.week_start}>{formatDate(w.week_start, { day: "numeric", month: "short" })}<Stars n={w.stars} /></div>)}
      </div>
      <details>
        <summary className="small link-btn" style={{ textDecoration: "none" }}>Show as a table</summary>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Week</th><th className="num">Days</th><th className="num">Minutes</th><th className="num">Stars</th></tr></thead>
            <tbody>{[...weeks].reverse().map((w) => <tr key={w.week_start}><td>{formatWeek(w.week_start)}</td><td className="num">{w.practiceDays} / {w.target.practice_days}</td><td className="num">{Math.floor(w.seconds / 60)} / {w.target.weekly_minutes}</td><td className="num">{w.stars}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
