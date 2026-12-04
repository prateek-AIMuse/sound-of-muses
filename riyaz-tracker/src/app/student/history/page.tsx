import type { Metadata } from "next";
import Link from "@/components/link";
import { Stars } from "@/components/brand";
import { SessionItem } from "@/components/practice-bits";
import { requireStudent } from "@/lib/auth";
import { formatMinutes } from "@/lib/format";
import { getSessions, getTargets } from "@/lib/queries";
import { targetForWeek, weekProgress } from "@/lib/stars";
import { createClient } from "@/lib/supabase/server";
import { sessionSeconds, type Session } from "@/lib/types";
import { formatWeek, weekStart } from "@/lib/week";

export const metadata: Metadata = { title: "My log | Riyaz Tracker" };

export default async function History({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { student } = await requireStudent("/student/history");
  const { ok, error } = await searchParams;
  const db = await createClient();
  const [targets, sessions] = await Promise.all([getTargets(db), getSessions(db, { studentIds: [student.id] })]);
  const entries = sessions.map((s) => ({ practice_date: s.practice_date, seconds: sessionSeconds(s) }));
  const weeks = new Map<string, Session[]>();
  for (const s of sessions) { const w = weekStart(s.practice_date); weeks.set(w, [...(weeks.get(w) ?? []), s]); }

  return (
    <main className="wrap wrap-narrow stack-lg">
      <div className="spread">
        <div className="stack-sm"><p className="eyebrow">{student.full_name}</p><h1>My practice log</h1></div>
        <Link href="/student/log/new" className="btn btn-small btn-ghost">Log past practice</Link>
      </div>
      {ok && <p className="notice notice-ok" role="status">{ok === "deleted" ? "Practice deleted. Your totals and stars are updated." : "Changes saved. Your totals and stars are updated."}</p>}
      {error && <p className="notice notice-error" role="alert">That practice entry wasn&apos;t found.</p>}
      {!sessions.length && <p className="card muted">No practice logged yet.</p>}
      {[...weeks.entries()].map(([w, list]) => {
        const p = weekProgress(entries, w, targetForWeek(targets, w));
        return (
          <section key={w} className="stack-sm" aria-label={`Week of ${formatWeek(w)}`}>
            <div className="spread">
              <h2 style={{ fontSize: "1.05rem" }}>{formatWeek(w)}</h2>
              <span className="row small muted"><span>{p.practiceDays} days · {formatMinutes(p.seconds)}</span><Stars n={p.stars} /></span>
            </div>
            <ul className="session-list">{list.map((s) => <SessionItem key={s.id} s={s} />)}</ul>
          </section>
        );
      })}
    </main>
  );
}
