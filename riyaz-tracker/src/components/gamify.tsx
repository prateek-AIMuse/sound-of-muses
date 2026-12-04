import Link from "@/components/link";
import { CATEGORIES, CATEGORY_LABEL, LEVEL_LABEL, exercisesIn, type ExerciseId, type Level } from "@/lib/categories";
import { GOAL_STATUS_LABEL, goalDates, goalTitle, describeGoal, type Goal, type GoalProgress } from "@/lib/goals";
import { MEDAL, shortName, type Board } from "@/lib/leaderboard";
import type { Badge } from "@/lib/badges";

export const LevelPill = ({ level }: { level: Level }) => <span className={`pill pill-level pill-${level}`}>{LEVEL_LABEL[level]}</span>;

export function GoalCard({ goal, progress, who, children }: { goal: Goal; progress: GoalProgress; who?: string; children?: React.ReactNode }) {
  const custom = !!goal.title?.trim();
  return (
    <article className={`goal goal-${progress.status}`} data-testid="goal">
      <div className="spread">
        <div className="stack-xs">
          <b>{progress.status === "achieved" ? "🏅 " : ""}{goalTitle(goal)}</b>
          <span className="muted small">{custom ? `${describeGoal(goal)} · ` : ""}{goalDates(goal)}{who ? ` · ${who}` : ""}</span>
        </div>
        <span className={`pill goal-status-${progress.status}`}>{GOAL_STATUS_LABEL[progress.status]}</span>
      </div>
      <div className="meter" role="progressbar" aria-valuenow={progress.pct} aria-valuemin={0} aria-valuemax={100} aria-label={goalTitle(goal)}><span style={{ width: `${progress.pct}%` }} /></div>
      <span className="small num">{progress.summary}</span>
      {goal.note && <p className="small muted" style={{ margin: 0 }}>“{goal.note}”</p>}
      {children}
    </article>
  );
}

/* A ranked board. Students see first names only; their own row is highlighted. */
export function BoardCard({ board, limit = 5, me, fullNames = false, compact = false }: { board: Board; limit?: number; me?: string; fullNames?: boolean; compact?: boolean }) {
  const top = board.rows.slice(0, limit);
  const unit = (v: number) => (v === 1 && /^(stars|sessions|exercises)$/.test(board.unit) ? board.unit.slice(0, -1) : board.unit);
  const mine = me ? board.rows.find((r) => r.student.id === me) : undefined;
  return (
    <section className="card board stack-sm" aria-labelledby={`b-${board.id}`} data-testid={`board-${board.id}`}>
      <div className="stack-xs">
        <h3 id={`b-${board.id}`} className="board-title"><span aria-hidden="true">{board.icon}</span> {board.title}</h3>
        {!compact && <span className="muted small">{board.what}</span>}
      </div>
      {top.length ? (
        <ol className="board-list">
          {top.map((r) => (
            <li key={r.student.id} className={r.student.id === me ? "me" : undefined}>
              <span className="rank" aria-label={`Rank ${r.rank}`}>{MEDAL[r.rank - 1] ?? r.rank}</span>
              <span className="who">{fullNames ? r.student.full_name : shortName(r.student.full_name)}{r.student.id === me ? " (you)" : ""}</span>
              <span className="val num">{r.value} <span className="muted small">{unit(r.value)}</span></span>
            </li>
          ))}
        </ol>
      ) : <p className="muted small">Nobody on this board yet. Be the first!</p>}
      {me && mine && mine.rank > limit && <p className="small">You are <b>#{mine.rank}</b> with {mine.value} {unit(mine.value)}.</p>}
      {me && !mine && top.length > 0 && <p className="small muted">Practise to get on this board.</p>}
    </section>
  );
}

export function BadgeGrid({ badges }: { badges: Badge[] }) {
  return (
    <ul className="badges" data-testid="badges">
      {badges.map((b) => (
        <li key={b.id} className={b.earned ? "earned" : "locked"} title={b.how}>
          <span className="icon" aria-hidden="true">{b.icon}</span>
          <b>{b.title}</b>
          <span className="small muted">{b.earned ? b.how : b.progress ?? b.how}</span>
          <span className="sr-only">{b.earned ? "Earned" : "Not yet"}</span>
        </li>
      ))}
    </ul>
  );
}

/* Checkboxes for every exercise, grouped by category (practice plans) */
export function ExerciseChecklist({ name = "exercise", checked, idPrefix, disabled = false }: { name?: string; checked: ExerciseId[]; idPrefix: string; disabled?: boolean }) {
  return (
    <div className="ex-check">
      {CATEGORIES.map((c) => (
        <fieldset key={c} className="ex-check-group" style={{ "--c": `var(--cat-${c})` } as React.CSSProperties}>
          <legend><span className="dot" style={{ background: `var(--cat-${c})` }} aria-hidden="true" /> {CATEGORY_LABEL[c]}</legend>
          {exercisesIn(c).map((e) => (
            <label key={e.id} className="check">
              <input type="checkbox" name={name} value={e.id} id={`${idPrefix}-${e.id}`} defaultChecked={checked.includes(e.id)} disabled={disabled} /> {e.label}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

/* Week / month and level switches for the boards */
export function BoardTabs({ base, period, level }: { base: string; period: "week" | "month"; level?: Level }) {
  const q = (p: string, l?: Level) => `${base}?period=${p}${l ? `&level=${l}` : ""}`;
  return (
    <div className="spread">
      <nav className="tabs" aria-label="Period">
        <Link className="tab" href={q("week", level)} aria-current={period === "week" ? "page" : undefined}>This week</Link>
        <Link className="tab" href={q("month", level)} aria-current={period === "month" ? "page" : undefined}>This month</Link>
      </nav>
      {level && (
        <nav className="tabs" aria-label="Level">
          {(["beginner", "intermediate", "advanced"] as Level[]).map((l) => (
            <Link key={l} className="tab" href={q(period, l)} aria-current={level === l ? "page" : undefined}>{LEVEL_LABEL[l]}</Link>
          ))}
        </nav>
      )}
    </div>
  );
}
