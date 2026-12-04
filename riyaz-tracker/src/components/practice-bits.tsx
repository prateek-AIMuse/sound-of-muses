import Link from "@/components/link";
import { activityLabel, byActivityOrder, slotOf } from "@/lib/categories";
import { formatMinutes } from "@/lib/format";
import { scaleName } from "@/lib/scales";
import type { WeekProgress } from "@/lib/stars";
import { sessionSeconds, type Session } from "@/lib/types";
import { addDays, formatDay, formatWeek } from "@/lib/week";
import { Stars } from "./brand";

export const catColor = (c: string) => ({ "--c": `var(--cat-${c})` }) as React.CSSProperties;

/* This week's stars, with progress toward the ones still to earn */
export function WeekCard({ p, today, title = "This week" }: { p: WeekProgress; today?: string; title?: string }) {
  const mins = Math.floor(p.seconds / 60);
  const goals = [
    { on: p.earned.firstDay, label: "First practice day", detail: p.earned.firstDay ? "Earned" : "Log any practice this week", pct: p.earned.firstDay ? 100 : 0 },
    { on: p.earned.days, label: `Practise on ${p.target.practice_days} days`, detail: `${p.practiceDays} of ${p.target.practice_days} days${p.daysToGo ? ` · ${p.daysToGo} to go` : " · earned"}`, pct: Math.min(100, (p.practiceDays / p.target.practice_days) * 100) },
    { on: p.earned.minutes, label: `Practise ${p.target.weekly_minutes} minutes`, detail: `${mins} of ${p.target.weekly_minutes} min${p.minutesToGo ? ` · ${p.minutesToGo} to go` : " · earned"}`, pct: Math.min(100, (p.seconds / 60 / p.target.weekly_minutes) * 100) },
  ];
  return (
    <section className="card card-indigo stack" aria-label={`${title}'s stars`} data-testid="week-card">
      <div className="spread">
        <div>
          <p className="eyebrow" style={{ color: "#e2bf72" }}>{title}</p>
          <p className="muted small">{formatWeek(p.week_start)}</p>
        </div>
        <Stars n={p.stars} size="lg" />
      </div>
      <div className="week-strip" aria-label="Practice days this week">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(p.week_start, i);
          const cls = [p.dates.includes(d) ? "on" : "", d === today ? "today" : "", today && d > today ? "future" : ""].filter(Boolean).join(" ");
          return <div key={d} className={cls} title={p.dates.includes(d) ? "Practised" : undefined}><b>{"MTWTFSS"[i]}</b>{Number(d.slice(8))}</div>;
        })}
      </div>
      <ul className="goal-list">
        {goals.map((g) => (
          <li key={g.label} className="goal">
            <span className={`gstar star${g.on ? " on" : ""}`} aria-hidden="true">★</span>
            <div>
              <b>{g.label}</b> <span className="muted small">{g.detail}</span>
              <div className="meter" aria-hidden="true"><span style={{ width: `${g.pct}%` }} /></div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SessionItem({ s, edit = true }: { s: Session; edit?: boolean }) {
  const acts = [...s.practice_activities].sort(byActivityOrder);
  return (
    <li className="session-item">
      <div className="spread">
        <b>{formatDay(s.practice_date)} · {formatMinutes(sessionSeconds(s))}</b>
        <span className="row">
          <span className={`pill pill-${s.source}`}>{s.source === "manual" ? "Manual" : "Live"}</span>
          {edit && <Link className="small" href={`/student/log/${s.id}`}>Edit</Link>}
        </span>
      </div>
      <div className="acts">
        {acts.map((a) => (
          <span key={slotOf(a)} className="chip">
            <span className="dot" style={{ background: `var(--cat-${a.category})` }} aria-hidden="true" />
            {activityLabel(a)} · {formatMinutes(a.seconds)}
            {a.detail && <span className="muted">· {a.detail}{a.raag ? ` (${a.raag})` : ""}</span>}
          </span>
        ))}
      </div>
      {(s.notes || s.tanpura_scale) && <p className="muted small">{s.tanpura_scale && <>Tanpura {scaleName(s.tanpura_scale)}. </>}{s.notes}</p>}
    </li>
  );
}
