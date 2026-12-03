"use client";

import { useEffect, useRef, useState } from "react";
import { useTanpura } from "./tanpura";
import { scaleById } from "@/lib/scales";
import { formatClock } from "@/lib/format";

/* A large tanpura player for anyone, signed in or not: Sa picker, play, pause, stop, volume, and a clock
   showing how long it has been playing. Uses the same recordings and player as the student pages. */
export function TanpuraStage({ compact = false }: { compact?: boolean }) {
  const t = useTanpura();
  const current = scaleById(t.scale);
  const playing = t.status === "playing";
  const since = useRef<number | null>(null), kept = useRef(0);
  const [elapsed, setElapsed] = useState(0);

  // Playing time: runs while playing, holds while paused, resets on stop
  useEffect(() => {
    if (t.status === "playing") {
      since.current ??= Date.now();
      const tick = () => setElapsed(kept.current + Date.now() - (since.current ?? Date.now()));
      const id = setInterval(tick, 500);
      return () => clearInterval(id);
    }
    if (t.status === "paused" && since.current) { kept.current += Date.now() - since.current; since.current = null; }
    if (t.status === "stopped") { kept.current = 0; since.current = null; queueMicrotask(() => setElapsed(0)); }
  }, [t.status]);

  return (
    <div className={`stage${playing ? " is-playing" : ""}${compact ? " stage-compact" : ""}`} data-testid="tanpura-stage" data-status={t.status}>
      <div className="strings" aria-hidden="true">
        {["Pa", "Sa", "Sa", "Sa"].map((n, i) => <span key={i} className="string" style={{ "--i": i } as React.CSSProperties}><i>{n}</i></span>)}
      </div>

      <div className="stage-now">
        <span className="eyebrow">Sa</span>
        <span className="stage-sa">{current?.western ?? "–"}</span>
        <span className="muted small">{current?.label}</span>
      </div>

      <div className="stage-controls">
        {playing ? (
          <button type="button" className="stage-play" onClick={t.pause} aria-label="Pause tanpura">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
          </button>
        ) : (
          <button type="button" className="stage-play" onClick={t.play} disabled={t.status === "loading"} aria-label={t.status === "paused" ? "Resume tanpura" : "Play tanpura"}>
            {t.status === "loading" ? <span className="spinner" aria-hidden="true" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor" /></svg>}
          </button>
        )}
        <div className="stage-status">
          <b aria-live="polite">{t.message || (t.status === "loading" ? "Tuning…" : playing ? "Playing" : t.status === "paused" ? "Paused" : "Tap play to begin")}</b>
          <span className="num muted">{formatClock(elapsed)}</span>
          {t.status !== "stopped" && t.status !== "loading" && <button type="button" className="link-btn" onClick={t.stop}>Stop</button>}
        </div>
      </div>

      <fieldset className="sa-grid">
        <legend className="label">Choose your Sa</legend>
        {t.available.map((s) => (
          <button key={s.id} type="button" className="sa-chip" aria-pressed={t.scale === s.id} onClick={() => t.choose(s.id)} data-testid={`sa-${s.id}`}>
            <b>{s.western}</b><span>{s.label}</span>
          </button>
        ))}
      </fieldset>

      <label className="stage-vol">
        <span className="label">Volume</span>
        <input type="range" min={0} max={100} value={t.volume} onChange={(e) => t.changeVolume(+e.target.value)} aria-label="Tanpura volume" />
      </label>
    </div>
  );
}
