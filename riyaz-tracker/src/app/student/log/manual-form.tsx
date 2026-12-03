"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTanpura } from "@/components/tanpura";
import { CATEGORIES, CATEGORY_INFO, type Category } from "@/lib/categories";
import type { Session } from "@/lib/types";
import { savePractice } from "../actions";

type Row = { minutes: string; detail: string; raag: string; origSeconds: number };

/* Log past practice, or correct any saved session. Minutes per category; empty or 0 means not practised. */
export function ManualForm({ studentId, today, session }: { studentId: string; today: string; session?: Session }) {
  const router = useRouter();
  const { available } = useTanpura();
  const [date, setDate] = useState(session?.practice_date ?? today);
  const [rows, setRows] = useState<Record<Category, Row>>(() => Object.fromEntries(CATEGORIES.map((c) => {
    const a = session?.practice_activities.find((x) => x.category === c);
    return [c, { minutes: a ? String(Math.round(a.seconds / 60) || 1) : "", detail: a?.detail ?? "", raag: a?.raag ?? "", origSeconds: a?.seconds ?? 0 }];
  })) as Record<Category, Row>);
  const [notes, setNotes] = useState(session?.notes ?? "");
  const [scale, setScale] = useState(session?.tanpura_scale ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (c: Category, patch: Partial<Row>) => setRows((r) => ({ ...r, [c]: { ...r[c], ...patch } }));
  /* A live session keeps its exact seconds unless the minutes are changed */
  const secondsOf = (r: Row) => {
    const m = Number(r.minutes);
    if (!r.minutes.trim() || !Number.isFinite(m) || m <= 0) return 0;
    return r.origSeconds && String(Math.round(r.origSeconds / 60) || 1) === r.minutes.trim() ? r.origSeconds : Math.round(m * 60);
  };
  const totalMin = Math.round(CATEGORIES.reduce((s, c) => s + secondsOf(rows[c]), 0) / 60);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (date > today) { setError("Practice can't be logged for a future date."); return; }
    setSaving(true); setError("");
    const res = await savePractice({
      ...(session ? { id: session.id } : {}),
      student_id: studentId, source: session?.source ?? "manual", practice_date: date, notes, tanpura_scale: scale || undefined,
      activities: CATEGORIES.map((c) => ({ category: c, seconds: secondsOf(rows[c]), detail: rows[c].detail, raag: rows[c].raag })),
    }).catch(() => ({ ok: false as const, error: "Couldn't reach the academy's server. Check your connection and try again." }));
    if (res.ok) { router.push(session ? "/student/history?ok=updated" : "/student?saved=1"); router.refresh(); }
    else { setError(res.error); setSaving(false); }
  }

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
        <h2>Time per category</h2>
        <p className="muted small">Fill in only what you practised. You can log one category or several.</p>
      </div>
      {CATEGORIES.map((c) => {
        const info = CATEGORY_INFO[c], r = rows[c], on = secondsOf(r) > 0;
        return (
          <fieldset key={c} className="cat-entry" style={{ "--c": `var(--cat-${c})`, margin: 0 } as React.CSSProperties}>
            <legend className="sr-only">{info.label}</legend>
            <div className="head">
              <label htmlFor={`m-${c}`} style={{ fontWeight: 700, fontSize: "1.05rem", color: "var(--indigo)" }}>{info.label}</label>
              <div className="mins">
                <input id={`m-${c}`} type="number" inputMode="numeric" min={0} max={1440} step={1} value={r.minutes} placeholder="0" onChange={(e) => set(c, { minutes: e.target.value })} />
                <span className="muted">min</span>
              </div>
            </div>
            {on && (
              <div className={info.hasRaag ? "form-row form-row-2" : "form-row"}>
                <div className="field">
                  <label htmlFor={`d-${c}`}>{info.detailLabel} <span className="muted small">(optional)</span></label>
                  <input id={`d-${c}`} value={r.detail} maxLength={200} placeholder={info.detailPlaceholder} onChange={(e) => set(c, { detail: e.target.value })} />
                </div>
                {info.hasRaag && (
                  <div className="field">
                    <label htmlFor={`r-${c}`}>Raag <span className="muted small">(optional)</span></label>
                    <input id={`r-${c}`} value={r.raag} maxLength={80} placeholder="e.g. Yaman" onChange={(e) => set(c, { raag: e.target.value })} />
                  </div>
                )}
              </div>
            )}
          </fieldset>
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
