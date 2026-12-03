import { CATEGORIES, type Category } from "./categories";
import { istDate } from "./week";

/* The live Riyaz timer as plain data, so it survives a page refresh (it is kept in localStorage) and can be
   tested without a browser. Time is worked out from timestamps, never by counting ticks:
     - only the active category accrues time;
     - switching category closes the running stretch and opens one for the next category;
     - paused stretches are never counted. */

export type Stretch = { category: Category; from: number; to: number };
export type LiveSession = {
  v: 1;
  clientId: string;              // saved with the session, so retrying Finish saves once
  studentId: string;
  startedAt: number;
  status: "running" | "paused" | "finished";
  active: Category;
  runningSince: number | null;   // start of the open stretch while running
  stretches: Stretch[];          // closed stretches
  endedAt: number | null;
  details: Partial<Record<Category, { detail?: string; raag?: string }>>;
  notes: string;
  scale: string | null;          // tanpura Sa used during the session, if any
};

export function startSession(studentId: string, category: Category, now: number, clientId: string): LiveSession {
  return { v: 1, clientId, studentId, startedAt: now, status: "running", active: category, runningSince: now, stretches: [], endedAt: null, details: {}, notes: "", scale: null };
}

function close(s: LiveSession, now: number): Stretch[] {
  if (s.status !== "running" || s.runningSince == null) return s.stretches;
  const to = Math.max(now, s.runningSince);
  return to > s.runningSince ? [...s.stretches, { category: s.active, from: s.runningSince, to }] : s.stretches;
}

export function pause(s: LiveSession, now: number): LiveSession {
  if (s.status !== "running") return s;
  return { ...s, stretches: close(s, now), status: "paused", runningSince: null };
}

export function resume(s: LiveSession, now: number): LiveSession {
  if (s.status !== "paused") return s;
  return { ...s, status: "running", runningSince: now };
}

/* While paused, switching just changes which category resumes */
export function switchCategory(s: LiveSession, category: Category, now: number): LiveSession {
  if (s.status === "finished" || category === s.active) return s;
  if (s.status === "paused") return { ...s, active: category };
  return { ...s, stretches: close(s, now), active: category, runningSince: now };
}

export function finish(s: LiveSession, now: number): LiveSession {
  if (s.status === "finished") return s;
  return { ...s, stretches: close(s, now), status: "finished", runningSince: null, endedAt: now };
}

/* Back to the timer from the review screen, paused, if the student pressed Finish too early */
export function reopen(s: LiveSession): LiveSession {
  if (s.status !== "finished") return s;
  return { ...s, status: "paused", endedAt: null };
}

/* Milliseconds per category so far (including the open stretch) */
export function totals(s: LiveSession, now: number): Record<Category, number> {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  for (const st of close(s, now)) out[st.category] += st.to - st.from;
  return out;
}
export const totalMs = (s: LiveSession, now: number) => Object.values(totals(s, now)).reduce((a, b) => a + b, 0);

/* What gets saved: one activity per category used, in the academy's category order, in whole seconds */
export function toActivities(s: LiveSession, now: number) {
  const t = totals(s, now);
  return CATEGORIES.filter((c) => Math.round(t[c] / 1000) >= 1).map((c) => ({
    category: c,
    seconds: Math.round(t[c] / 1000),
    detail: s.details[c]?.detail?.trim() || undefined,
    raag: c === "bandish" ? s.details[c]?.raag?.trim() || undefined : undefined,
  }));
}

export const sessionDate = (s: LiveSession) => istDate(s.startedAt);

/* Reads a stored session back, rejecting anything malformed */
export function restore(raw: string | null): LiveSession | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as LiveSession;
    if (s?.v !== 1 || typeof s.clientId !== "string" || !CATEGORIES.includes(s.active) || !Array.isArray(s.stretches)) return null;
    return s;
  } catch {
    return null;
  }
}
