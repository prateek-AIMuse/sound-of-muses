"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTanpura } from "@/components/tanpura";
import { CATEGORIES, CATEGORY_LABEL, activityHasRaag, activityLabel, byActivityOrder, exercise, slotOf, type ActivityKey, type ExerciseId } from "@/lib/categories";
import type { Session } from "@/lib/types";
import { newClientId, sendPractice } from "@/lib/save-practice";

type Row = ActivityKey & { slot: string; minutes: string; detail: string; raag: string; origSeconds: number };

/* Log past practice, or correct any saved session. Minutes per assigned exercise; empty or 0 means not
   practised. A correction also shows whatever the entry already had, even if it is no longer in the plan. */
export function ManualForm({ studentId, today, plan, session }: { studentId: string; today: string; plan: ExerciseId[]; session?: Session }) {
  const router = useRouter();
  const { available } = useTanpura();
  const [date, setDate] = useState(session?.practice_date ?? today);
  const [rows, setRows] = useState<Row[]>(() => {
    const keys: ActivityKey[] = plan.map((e) => ({ category: exercise(e).category, exercise: e }));
    for (const a of session?.practice_activities ?? []) if (!keys.some((k) => slotOf(k) === slotOf(a))) keys.push({ category: a.category, exercise: a.exercise });
    return keys.sort(byActivityOrder).map((k) => {
      const a = session?.practice_activities.find((x) => slotOf(x) === slotOf(k));
      return { ...k, slot: slotOf(k), minutes: a ? String(Math.round(a.seconds / 60) || 1) : "", detail: a?.detail ?? "", raag: a?.raag ?? "", origSeconds: a?.seconds ?? 0 };
    });
  });
  const [notes, setNotes] = useState(session?.notes ?? "");
  const [scale, setScale] = useState(session?.tanpura_scale ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  /* One id per new entry, so pressing Save again after a lost connection never logs it twice */
  const clientId = useRef<string | null>(null);

  const set = (slot: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.slot === slot ? { ...x, ...patch } : x)));
  /* A live session keeps its exact seconds unless the minutes are changed */
  const secondsOf = (r: Row) => {
    const m = Number(r.minutes);
    if (!r.minutes.trim() || !Number.isFinite(m) || m <= 0) return 0;
    return r.origSeconds && String(Math.round(r.origSeconds / 60) || 1) === r.minutes.trim() ? r.origSeconds : Math.round(m * 60);
  };
  const totalMin = Math.round(rows.reduce((s, r) => s + secondsOf(r), 0) / 60);
  const id = (r: Row) => r.slot.replace(":", "-");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (date > today) { setError("Practice can't be logged for a future date."); return; }
    setSaving(true); setError("");
    clientId.current ??= newClientId();
    const res = await sendPractice({
      ...(session ? { id: session.id } : { client_id: clientId.current }),
      student_id: studentId, source: session?.source ?? "manual", practice_date: date, notes, tanpura_scale: scale || undefined,
      activities: rows.map((r) => ({ category: r.category, exercise: r.exercise, seconds: secondsOf(r), detail: r.detail, raag: r.raag })),
    });
    if (res.ok) { router.push(session ? "/student/history?ok=updated" : "/student?saved=1"); router.refresh(); }
    else { setError(res.error); setSaving(false); }
  }

  if (!rows.length) return <p className="notice notice-info">Your teacher hasn&apos;t assigned any riyaz exercises to you yet. Ask them to set up your practice plan.</p>;

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <div className="card stack">
        <div className="field">
          <label htmlFor="date">Practice date</label>
          <input id="date" type="date" value={date} max={today} required onChange={(e) => setDate(e.target.value)} />
          <span className="hint">Today or earlier. Weeks run Monday to Sunday, India time.</span>
        </div>
      </div>

      <div className="stack-sm">
        <h2>Time per exercise</h2>
        <p className="muted small">Fill in only what you practised: one exercise or several.</p>
      </div>
      {CATEGORIES.map((c) => {
        const list = rows.filter((r) => r.category === c);
        if (!list.length) return null;
        return (
          <section key={c} className="stack-sm" aria-label={CATEGORY_LABEL[c]}>
            <h3 className="ex-cat"><span className="dot" style={{ background: `var(--cat-${c})` }} aria-hidden="true" /> {CATEGORY_LABEL[c]}</h3>
            {list.map((r) => {
              const on = secondsOf(r) > 0, raag = activityHasRaag(r);
              const info = r.exercise ? exercise(r.exercise) : null;
              return (
                <fieldset key={r.slot} className="cat-entry" style={{ "--c": `var(--cat-${c})`, margin: 0 } as React.CSSProperties}>
                  <legend className="sr-only">{activityLabel(r)}</legend>
                  <div className="head">
                    <label htmlFor={`m-${id(r)}`} style={{ fontWeight: 700, fontSize: "1.05rem", color: "var(--indigo)" }}>{activityLabel(r, false)}</label>
                    <div className="mins">
                      <input id={`m-${id(r)}`} type="number" inputMode="numeric" min={0} max={1440} step={1} value={r.minutes} placeholder="0" onChange={(e) => set(r.slot, { minutes: e.target.value })} />
                      <span className="muted">min</span>
                    </div>
                  </div>
                  {on && (
                    <div className={raag ? "form-row form-row-2" : "form-row"}>
                      <div className="field">
                        <label htmlFor={`d-${id(r)}`}>{info?.detailLabel ?? "Details"} <span className="muted small">(optional)</span></label>
                        <input id={`d-${id(r)}`} value={r.detail} maxLength={200} placeholder={info?.detailPlaceholder} onChange={(e) => set(r.slot, { detail: e.target.value })} />
                      </div>
                      {raag && (
                        <div className="field">
                          <label htmlFor={`r-${id(r)}`}>Raag <span className="muted small">(optional)</span></label>
                          <input id={`r-${id(r)}`} value={r.raag} maxLength={80} placeholder="e.g. Yaman" onChange={(e) => set(r.slot, { raag: e.target.value })} />
                        </div>
                      )}
                    </div>
                  )}
                </fieldset>
              );
            })}
          </section>
        );
      })}

      <div className="card stack">
        <div className="field">
          <label htmlFor="scale">Tanpura scale (optional)</label>
          <select id="scale" value={scale} onChange={(e) => setScale(e.target.value)}>
            <option value="">No tanpura / not sure</option>
            {available.map((s) => <option key={s.id} value={s.id}>Sa = {s.western} · {s.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="notes">Notes (optional)</label>
          <textarea id="notes" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <div className="spread">
        <b className="num">Total: {totalMin} min</b>
        <button className="btn btn-xl btn-gold" type="submit" disabled={saving || totalMin === 0}>{saving ? "Saving…" : session ? "Save changes" : "Save practice"}</button>
      </div>
    </form>
  );
}
