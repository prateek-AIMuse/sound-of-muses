"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LOOP_END, LOOP_START, SCALES, scaleById, type Scale } from "@/lib/scales";

/* The tanpura lives in the student layout, so it keeps looping while students switch Riyaz categories or
   move between pages. It is deliberately separate from the practice timer: playing it never adds time.
   Web Audio loops the academy's recordings gaplessly; a plain <audio> element is the fallback. */

type Status = "stopped" | "loading" | "playing" | "paused";
type TanpuraState = {
  status: Status; scale: string; available: Scale[]; volume: number; message: string;
  play: () => void; pause: () => void; stop: () => void; choose: (id: string) => void; changeVolume: (v: number) => void;
};
const noop = () => undefined;
const TanpuraContext = createContext<TanpuraState>({ status: "stopped", scale: "Csharp", available: SCALES, volume: 80, message: "", play: noop, pause: noop, stop: noop, choose: noop, changeVolume: noop });
export const useTanpura = () => useContext(TanpuraContext);

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const curve = (v: number) => Math.pow(v / 100, 1.6);

type Voice = { src: AudioBufferSourceNode; gain: GainNode };
type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

/* dock: "always" in the student area; "when-playing" on public pages, so the player follows visitors down the
   page once started; "none" where the page has its own full player */
export function TanpuraProvider({ children, dock = "always", publicMode = false }: { children: React.ReactNode; dock?: "always" | "when-playing" | "none"; publicMode?: boolean }) {
  const [status, setStatus] = useState<Status>("stopped");
  const [scale, setScale] = useState("Csharp");
  const [volume, setVolume] = useState(80);
  const [available, setAvailable] = useState<Scale[]>(SCALES);
  const [message, setMessage] = useState("");

  const ctx = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);
  const voice = useRef<Voice | null>(null);
  const fallback = useRef<HTMLAudioElement | null>(null);
  const buffers = useRef(new Map<string, AudioBuffer>());
  const want = useRef(scale);

  /* Remembered choices */
  useEffect(() => {
    const s = read("riyaz-sa"), v = read("riyaz-vol");
    queueMicrotask(() => {
      if (s && scaleById(s)) { setScale(s); want.current = s; }
      if (v !== null && !Number.isNaN(+v)) setVolume(Math.min(100, Math.max(0, +v)));
    });
  }, []);

  /* Show only the scales whose recordings are actually there */
  useEffect(() => {
    let live = true;
    Promise.all(SCALES.map((s) => fetch(s.file, { method: "HEAD" }).then((r) => r.ok, () => true)))
      .then((ok) => { if (live) setAvailable(SCALES.filter((_, i) => ok[i])); });
    return () => { live = false; };
  }, []);

  const audio = useCallback(() => {
    if (!ctx.current) {
      const AC = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
      if (!AC) return null;
      ctx.current = new AC();
      master.current = ctx.current.createGain();
      master.current.gain.value = curve(volume);
      master.current.connect(ctx.current.destination);
    }
    return ctx.current;
  }, [volume]);

  const load = useCallback(async (ac: AudioContext, id: string) => {
    const hit = buffers.current.get(id);
    if (hit) return hit;
    const r = await fetch(scaleById(id)!.file);
    if (!r.ok) throw new Error("missing");
    const data = await r.arrayBuffer();
    const buf = await new Promise<AudioBuffer>((res, rej) => { const p = ac.decodeAudioData(data, res, rej); if (p) p.then(res, rej); });
    buffers.current.set(id, buf);
    return buf;
  }, []);

  const startVoice = useCallback((ac: AudioContext, buf: AudioBuffer, fade: number): Voice => {
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buf; src.loop = true;
    src.loopStart = LOOP_START; src.loopEnd = Math.min(LOOP_END, buf.duration);
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime(1, ac.currentTime + fade);
    src.connect(gain); gain.connect(master.current!);
    src.start(0, LOOP_START);
    return { src, gain };
  }, []);

  const fadeOut = useCallback((v: Voice | null, secs: number) => {
    if (!v || !ctx.current) return;
    const t = ctx.current.currentTime;
    v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(v.gain.gain.value, t); v.gain.gain.linearRampToValueAtTime(0, t + secs);
    try { v.src.stop(t + secs + 0.05); } catch { /* already stopped */ }
  }, []);

  const play = useCallback(async () => {
    setMessage("");
    if (status === "paused") {
      if (fallback.current) await fallback.current.play().catch(() => undefined);
      else await ctx.current?.resume();
      setStatus("playing");
      return;
    }
    if (status !== "stopped") return;
    setStatus("loading");
    try { (navigator as Navigator & { audioSession?: { type: string } }).audioSession!.type = "playback"; } catch { /* not supported */ }
    const ac = audio();
    try {
      if (!ac) throw new Error("no web audio");
      if (ac.state === "suspended") await ac.resume();
      const id = want.current;
      const buf = await load(ac, id);
      fadeOut(voice.current, 0.2);
      voice.current = startVoice(ac, buf, 1.2);
      setStatus("playing");
    } catch {
      try {
        const a = new Audio(scaleById(want.current)!.file);
        a.loop = true; a.volume = curve(volume);
        await a.play();
        fallback.current = a;
        setStatus("playing");
      } catch {
        setStatus("stopped");
        setMessage("The tanpura couldn't play. Check your volume and connection, then try again.");
      }
    }
  }, [status, audio, load, startVoice, fadeOut, volume]);

  const pause = useCallback(async () => {
    if (status !== "playing") return;
    if (fallback.current) fallback.current.pause();
    else await ctx.current?.suspend();
    setStatus("paused");
  }, [status]);

  const stop = useCallback(async () => {
    if (fallback.current) { fallback.current.pause(); fallback.current = null; }
    if (voice.current) {
      if (ctx.current?.state === "suspended") { try { voice.current.src.stop(); } catch { /* stopped */ } await ctx.current.resume(); }
      else fadeOut(voice.current, 0.4);
      voice.current = null;
    }
    setStatus("stopped");
  }, [fadeOut]);

  /* Changing Sa while playing crossfades to the new recording */
  const choose = useCallback(async (id: string) => {
    setScale(id); want.current = id; write("riyaz-sa", id);
    if (fallback.current) {
      const was = !fallback.current.paused;
      fallback.current.pause();
      const a = new Audio(scaleById(id)!.file); a.loop = true; a.volume = curve(volume);
      fallback.current = a;
      if (was) await a.play().catch(() => undefined);
      return;
    }
    const ac = ctx.current;
    if (!voice.current || !ac) return;
    try {
      const buf = await load(ac, id);
      if (want.current !== id || !voice.current) return;
      fadeOut(voice.current, 0.8);
      voice.current = startVoice(ac, buf, 0.8);
    } catch { setMessage("That scale couldn't load. Check your connection and choose it again."); }
  }, [load, fadeOut, startVoice, volume]);

  const changeVolume = useCallback((v: number) => {
    setVolume(v); write("riyaz-vol", String(v));
    if (master.current && ctx.current) master.current.gain.setTargetAtTime(curve(v), ctx.current.currentTime, 0.05);
    if (fallback.current) fallback.current.volume = curve(v);
  }, []);

  /* Stop sound when leaving the student area altogether */
  useEffect(() => () => { fallback.current?.pause(); ctx.current?.close().catch(() => undefined); }, []);

  const value = useMemo(() => ({ status, scale, available, volume, message, play, pause, stop, choose, changeVolume }),
    [status, scale, available, volume, message, play, pause, stop, choose, changeVolume]);
  const showDock = dock === "always" || (dock === "when-playing" && status !== "stopped");
  const current = scaleById(scale);
  const scaleOk = available.some((s) => s.id === scale);

  return (
    <TanpuraContext.Provider value={value}>
      {children}
      {showDock && <section className="dock" aria-label="Tanpura player" data-testid="tanpura" data-status={status}>
        <div className="dock-inner">
          <div className="transport">
            {status === "playing" ? (
              <button type="button" className="icon-btn primary" onClick={pause} aria-label="Pause tanpura">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
              </button>
            ) : (
              <button type="button" className="icon-btn primary" onClick={play} disabled={status === "loading" || !scaleOk} aria-label={status === "paused" ? "Resume tanpura" : "Play tanpura"}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor" /></svg>
              </button>
            )}
            <button type="button" className="icon-btn" onClick={stop} disabled={status === "stopped" || status === "loading"} aria-label="Stop tanpura">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
            </button>
          </div>
          <div className="dock-main">
            <div>
              <div className="title">Tanpura</div>
              <div className="state" aria-live="polite">
                {message || (status === "loading" ? "Loading…" : status === "playing" ? `Playing Sa = ${current?.western}` : status === "paused" ? "Paused" : publicMode ? "Not playing" : "Not playing · doesn't count as practice")}
              </div>
            </div>
            <label className="sr-only" htmlFor="tanpura-scale">Tanpura scale (Sa)</label>
            {available.length ? (
              <select id="tanpura-scale" value={scaleOk ? scale : ""} onChange={(e) => choose(e.target.value)}>
                {!scaleOk && <option value="" disabled>Choose a scale</option>}
                {available.map((s) => <option key={s.id} value={s.id}>{s.western} · {s.label}</option>)}
              </select>
            ) : <span className="state">No tanpura recordings are available.</span>}
            <label className="vol">
              <span>Volume</span>
              <input type="range" min={0} max={100} value={volume} onChange={(e) => changeVolume(+e.target.value)} aria-label="Tanpura volume" />
            </label>
          </div>
        </div>
      </section>}
    </TanpuraContext.Provider>
  );
}
