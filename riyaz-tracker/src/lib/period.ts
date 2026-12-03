import { addDays, formatDate, formatWeek, isIsoDate, todayIst, weekStart } from "./week";

/* The reporting period chosen on the admin pages: a Monday–Sunday week (default: this week) or a date range */
export type Period = { from: string; to: string; week: string | null; label: string; query: string };

export function parsePeriod(p: { week?: string; from?: string; to?: string }, today = todayIst()): Period {
  if (isIsoDate(p.from) && isIsoDate(p.to)) {
    const [from, to] = p.from <= p.to ? [p.from, p.to] : [p.to, p.from];
    const isWeek = weekStart(from) === from && addDays(from, 6) === to;
    if (!isWeek) return { from, to, week: null, label: `${formatDate(from)} – ${formatDate(to)}`, query: `from=${from}&to=${to}` };
    return { from, to, week: from, label: formatWeek(from), query: `week=${from}` };
  }
  const week = weekStart(isIsoDate(p.week) ? p.week : today);
  return { from: week, to: addDays(week, 6), week, label: formatWeek(week), query: `week=${week}` };
}
