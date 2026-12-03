/* Dates for the academy run on India time (Asia/Kolkata), with weeks from Monday to Sunday.
   Dates are plain "YYYY-MM-DD" strings so they never shift with the viewer's own time zone. */
export const ACADEMY_TZ = "Asia/Kolkata";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDate = (s: unknown): s is string => typeof s === "string" && ISO.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));

/* The academy's calendar date at a moment in time */
export function istDate(at: Date | number = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ACADEMY_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}
export const todayIst = (now: Date | number = new Date()) => istDate(now);

const toUtc = (d: string) => new Date(d + "T00:00:00Z");
const fromUtc = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(d: string, n: number): string {
  const x = toUtc(d); x.setUTCDate(x.getUTCDate() + n); return fromUtc(x);
}
/* Monday of the week containing d */
export function weekStart(d: string): string {
  const dow = toUtc(d).getUTCDay(); // 0 = Sunday
  return addDays(d, -((dow + 6) % 7));
}
export const weekEnd = (d: string) => addDays(weekStart(d), 6);
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86400000);

/* Mondays of every week that overlaps [from, to] */
export function weeksInRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let w = weekStart(from); w <= to; w = addDays(w, 7)) out.push(w);
  return out;
}

export function formatDate(d: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return toUtc(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
}
export const formatDay = (d: string) => formatDate(d, { weekday: "short", day: "numeric", month: "short" });
export function formatWeek(monday: string) {
  const sun = addDays(monday, 6);
  const sameMonth = monday.slice(0, 7) === sun.slice(0, 7);
  return `${formatDate(monday, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" })} – ${formatDate(sun)}`;
}
