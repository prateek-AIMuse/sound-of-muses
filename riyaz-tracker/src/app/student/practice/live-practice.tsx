"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTanpura } from "@/components/tanpura";
import { CATEGORIES, CATEGORY_LABEL, exercise, type ExerciseId } from "@/lib/categories";
import { formatClock } from "@/lib/format";
import { scaleName } from "@/lib/scales";
import * as T from "@/lib/timer";
import { formatDay } from "@/lib/week";
import { savePractice } from "../actions";

const KEY = (studentId: string) => `riyaz-live:${studentId}`;
const color = (e: ExerciseId) => ({ "--c": `var(--cat-${exercise(e).category})` }) as React.CSSProperties;

function load(studentId: string): T.LiveSession | null {
  try { const s = T.restore(localStorage.getItem(KEY(studentId))); return s?.studentId === studentId ? s : null; } catch { return null; }
}
function store(s: T.LiveSession | null, studentId: string) {
  try { if (s) localStorage.setItem(KEY(studentId), JSON.stringify(s)); else localStorage.removeItem(KEY(studentId)); } catch { /* private mode */ }
}
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)));

export function LivePractice({ studentId, studentName, plan }: { studentId: string; studentName: string; plan: ExerciseId[] }) {
  const router = useRouter();
  const tanpura = useTanpura();
  const [s, setS] = useState<T.LiveSession | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [first, setFirst] = useState<ExerciseId | null>(plan[0] ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  /* Restore after a refresh */
  useEffect(() => {
    const saved = load(studentId);
    queueMicrotask(() => { setS(saved); setReady(true); setNow(Date.now()); });
  }, [studentId]);

  /* Every change is stored straight away, so a refresh or a closed tab never loses the timer */
  const heard = useRef<string | null>(null);
  const update = (fn: (x: T.LiveSession) => T.LiveSession) => {
    setS((prev) => {
      if (!prev) return prev;
      let next = fn(prev);
      if (heard.current && next.scale !== heard.current) next = { ...next, scale: heard.current };
      store(next, studentId);
      return next;
    });
    setNow(Date.now());
  };

  /* Tick once a second while running */
  const running = s?.status === "running";
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  /* Remember the tanpura Sa if it plays while the timer runs; it is saved with the next timer change.
     Playing the tanpura never adds practice time. */
  useEffect(() => {
    if (running && tanpura.status === "playing") heard.current = tanpura.scale;
  }, [running, tanpura.status, tanpura.scale]);

  /* Keep the phone screen on during practice, where supported */
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    if (running && nav.wakeLock) nav.wakeLock.request("screen").then((l) => { wake.current = l; }, () => undefined);
    return () => { wake.current?.release().catch(() => undefined); wake.current = null; };
  }, [running]);

  if (!ready) return <p className="muted">Loading…</p>;

  if (!s) {
    if (!plan.length) return <p className="notice notice-info">Your teacher hasn&apos;t assigned any riyaz exercises to you yet. Ask them to set up your practice plan.</p>;
    return (
      <div className="practice">
        <section className="card stack">
          <h2>What will you start with?</h2>
          <p className="muted">These are the exercises your teacher assigned. You can switch at any time; time counts only for the exercise you&apos;re on.</p>
          <ExerciseGrid plan={plan} label="First exercise" pressed={(e) => first === e} onPick={setFirst} />
          <button type="button" className="btn btn-xl btn-block" disabled={!first} onClick={() => { if (!first) return; const n = T.startSession(studentId, first, Date.now(), uuid()); store(n, studentId); setS(n); setNow(Date.now()); }}>
            ▶ Start
          </button>
          <p className="muted small">Practising as {studentName}. The tanpura below plays separately: start it whenever you like.</p>
        </section>
      </div>
    );
  }

  const totals = T.totals(s, now);
  /* The plan, plus anything already timed in this session (if the plan changed mid-session) */
  const sessionPlan = [...new Set<ExerciseId>([...plan, ...(Object.keys(totals) as ExerciseId[]), s.active])];
  const total = T.totalMs(s, now);
  const active = s.active;
  const setDetail = (c: ExerciseId, field: "detail" | "raag", value: string) =>
    update((x) => ({ ...x, details: { ...x.details, [c]: { ...x.details[c], [field]: value } } }));

  if (s.status === "finished") {
    const acts = T.toActivities(s, now);
    const save = async () => {
      setSaving(true); setError("");
      const res = await savePractice({
        client_id: s.clientId, student_id: studentId, source: "live", practice_date: T.sessionDate(s),
        started_at: new Date(s.startedAt).toISOString(), ended_at: new Date(s.endedAt ?? s.startedAt).toISOString(),
        notes: s.notes, tanpura_scale: s.scale ?? undefined, activities: acts,
      }).catch(() => ({ ok: false as const, error: "Couldn't reach the academy's server. Check your connection and press Save again: it won't be saved twice." }));
      if (res.ok) { store(null, studentId); router.push("/student?saved=1"); router.refresh(); }
      else { setError(res.error); setSaving(false); }
    };
    return (
      <div className="practice">
        <section className="card stack">
          <div className="spread"><h2>Review your riyaz</h2><span className="num" style={{ fontWeight: 700 }}>{formatClock(total)}</span></div>
          <p className="muted">{formatDay(T.sessionDate(s))}{s.scale ? ` · Tanpura ${scaleName(s.scale)}` : ""}</p>
          {acts.length === 0 && <p className="notice notice-info">No time was recorded. Go back to the timer, or discard this session.</p>}
          <div>
            {acts.map((a) => (
              <div key={a.exercise} className="review-row">
                <div className="spread"><b><span className="dot" style={{ background: `var(--cat-${a.category})` }} /> {CATEGORY_LABEL[a.category]} · {exercise(a.exercise).label}</b><span className="num">{formatClock(totals[a.exercise] ?? 0)}</span></div>
                <DetailFields c={a.exercise} s={s} setDetail={setDetail} />
              </div>
            ))}
          </div>
          <div className="field">
            <label htmlFor="notes">Notes (optional)</label>
            <textarea id="notes" value={s.notes} maxLength={2000} onChange={(e) => update((x) => ({ ...x, notes: e.target.value }))} placeholder="How did it go? Anything to ask your teacher?" />
          </div>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          <button type="button" className="btn btn-xl btn-block btn-gold" onClick={save} disabled={saving || acts.length === 0}>{saving ? "Saving…" : "Save practice"}</button>
          <div className="spread">
            <button type="button" className="btn btn-ghost" onClick={() => update(T.reopen)} disabled={saving}>Back to timer</button>
            <button type="button" className="link-btn danger" disabled={saving} onClick={() => { if (confirm("Discard this session? Its time won't be saved.")) { store(null, studentId); setS(null); } }}>Discard</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="practice">
      <section className="card stack" aria-label="Riyaz timer">
        <div className="spread">
          <span className={`status-badge${s.status === "paused" ? " paused" : ""}`} data-testid="timer-status">{s.status === "paused" ? "Paused" : "Practising"}</span>
          <span className="muted small">Started {new Date(s.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
        </div>
        <div className="clock" role="timer" aria-label="Session time" data-testid="session-clock">{formatClock(total)}</div>
        <div className="active-cat" style={{ boxShadow: `inset 0 6px 0 var(--cat-${exercise(active).category})` }}>
          <span className="small" style={{ opacity: 0.9 }}>{s.status === "paused" ? "Resumes with" : "Now practising"} · {CATEGORY_LABEL[exercise(active).category]}</span>
          <span className="name" data-testid="active-category">{exercise(active).label}</span>
          <span className="time num" data-testid="active-time">{formatClock(totals[active] ?? 0)}</span>
        </div>
        <div className="controls">
          {s.status === "running"
            ? <button type="button" className="btn btn-xl btn-ghost" onClick={() => update((x) => T.pause(x, Date.now()))}>❚❚ Pause</button>
            : <button type="button" className="btn btn-xl" onClick={() => update((x) => T.resume(x, Date.now()))}>▶ Resume</button>}
          <button type="button" className="btn btn-xl btn-gold" onClick={() => update((x) => T.finish(x, Date.now()))}>■ Finish</button>
        </div>
      </section>

      <section className="card stack" aria-labelledby="switch-title">
        <h2 id="switch-title">Switch exercise</h2>
        <ExerciseGrid plan={sessionPlan} label="Switch exercise" pressed={(e) => active === e} onPick={(e) => update((x) => T.switchExercise(x, e, Date.now()))} time={(e) => formatClock(totals[e] ?? 0)} />
        <details>
          <summary className="link-btn" style={{ textDecoration: "none" }}>Add details for {exercise(active).label} (optional)</summary>
          <div style={{ paddingTop: 10 }}><DetailFields c={active} s={s} setDetail={setDetail} /></div>
        </details>
      </section>
    </div>
  );
}

/* Exercise buttons grouped under their category */
function ExerciseGrid({ plan, label, pressed, onPick, time }: { plan: ExerciseId[]; label: string; pressed: (e: ExerciseId) => boolean; onPick: (e: ExerciseId) => void; time?: (e: ExerciseId) => string }) {
  return (
    <div className="ex-groups" role="group" aria-label={label}>
      {CATEGORIES.map((c) => {
        const list = plan.filter((e) => exercise(e).category === c);
        if (!list.length) return null;
        return (
          <div key={c} className="ex-group">
            <h3 className="ex-cat"><span className="dot" style={{ background: `var(--cat-${c})` }} aria-hidden="true" /> {CATEGORY_LABEL[c]}</h3>
            <div className="cat-grid">
              {list.map((e) => (
                <button key={e} type="button" className="cat-btn" style={color(e)} aria-pressed={pressed(e)} onClick={() => onPick(e)} data-testid={`ex-${e}`}>
                  <span className="n">{exercise(e).label}</span>
                  {time && <span className="t">{time(e)}</span>}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DetailFields({ c, s, setDetail }: { c: ExerciseId; s: T.LiveSession; setDetail: (c: ExerciseId, f: "detail" | "raag", v: string) => void }) {
  const info = exercise(c);
  return (
    <div className={info.hasRaag ? "form-row form-row-2" : "form-row"}>
      <div className="field">
        <label htmlFor={`d-${c}`}>{info.detailLabel}</label>
        <input id={`d-${c}`} value={s.details[c]?.detail ?? ""} maxLength={200} placeholder={info.detailPlaceholder} onChange={(e) => setDetail(c, "detail", e.target.value)} />
      </div>
      {info.hasRaag && (
        <div className="field">
          <label htmlFor={`r-${c}`}>Raag</label>
          <input id={`r-${c}`} value={s.details[c]?.raag ?? ""} maxLength={80} placeholder="e.g. Yaman" onChange={(e) => setDetail(c, "raag", e.target.value)} />
        </div>
      )}
    </div>
  );
}
