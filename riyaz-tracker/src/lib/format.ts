/* Durations are stored in seconds and shown in whole minutes (rounded down, so a star never looks earned early). */
export const minutesOf = (seconds: number) => Math.floor(seconds / 60);

export function formatMinutes(seconds: number): string {
  if (seconds > 0 && seconds < 60) return `${Math.round(seconds)} sec`;
  const m = minutesOf(seconds);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/* 01:05:09 or 05:09 for the live timer */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, "0"), ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
