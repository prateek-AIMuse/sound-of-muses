import Link from "@/components/link";
import type { Period } from "@/lib/period";
import { addDays, todayIst, weekStart } from "@/lib/week";

/* Week arrows plus a free date range, in one row above the reports */
export function PeriodFilter({ period, base, extra = "" }: { period: Period; base: string; extra?: string }) {
  const thisWeek = weekStart(todayIst());
  const anchor = period.week ?? weekStart(period.to);
  const href = (q: string) => `${base}?${q}${extra}`;
  return (
    <div className="filters card">
      <div className="stack-sm">
        <span className="label">Week (Mon–Sun)</span>
        <nav className="week-nav" aria-label="Choose week">
          <Link className="btn btn-small btn-ghost" href={href(`week=${addDays(anchor, -7)}`)} aria-label="Previous week">←</Link>
          <span className="cur">{period.week ? period.label : "Custom range"}</span>
          {anchor < thisWeek && <Link className="btn btn-small btn-ghost" href={href(`week=${addDays(anchor, 7)}`)} aria-label="Next week">→</Link>}
          {(period.week !== thisWeek) && <Link className="btn btn-small" href={href(`week=${thisWeek}`)}>This week</Link>}
        </nav>
      </div>
      <form className="range-form" action={base}>
        {extra.split("&").filter(Boolean).map((kv) => { const [k, v] = kv.split("="); return <input key={k} type="hidden" name={k} value={decodeURIComponent(v ?? "")} />; })}
        <div className="field"><label htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={period.from} required /></div>
        <div className="field"><label htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={period.to} required /></div>
        <button className="btn btn-small" type="submit">Show range</button>
      </form>
    </div>
  );
}
