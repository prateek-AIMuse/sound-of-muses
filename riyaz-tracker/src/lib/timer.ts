import { exercise, isExercise, sortExercises, type ExerciseId } from "./categories";
import { istDate } from "./week";

/* The live Riyaz timer as plain data, so it survives a page refresh (it is kept in localStorage) and can be
   tested without a browser. Time is worked out from timestamps, never by counting ticks:
     - only the active exercise accrues time;
     - switching exercise closes the running stretch and opens one for the next exercise;
     - paused stretches are never counted. */

export type Stretch = { exercise: ExerciseId; from: number; to: number };
export type LiveSession = {
  v: 2;
  clientId: string;              // saved with the session, so retrying Finish saves once
  studentId: string;
  startedAt: number;
  status: "running" | "paused" | "finished";
  active: ExerciseId;
  runningSince: number | null;   // start of the open stretch while running
  stretches: Stretch[];          // closed stretches
  endedAt: number | null;
  details: Partial<Record<ExerciseId, { detail?: string; raag?: string }>>;
  notes: string;
  scale: string | null;          // tanpura Sa used during the session, if any
};

export function startSession(studentId: string, first: ExerciseId, now: number, clientId: string): LiveSession {
  return { v: 2, clientId, studentId, startedAt: now, status: "running", active: first, runningSince: now, stretches: [], endedAt: null, details: {}, notes: "", scale: null };
}

function close(s: LiveSession, now: number): Stretch[] {
  if (s.status !== "running" || s.runningSince == null) return s.stretches;
  const to = Math.max(now, s.runningSince);
  return to > s.runningSince ? [...s.stretches, { exercise: s.active, from: s.runningSince, to }] : s.stretches;
}

export function pause(s: LiveSession, now: number): LiveSession {
  if (s.status !== "running") return s;
  return { ...s, stretches: close(s, now), status: "paused", runningSince: null };
}

export function resume(s: LiveSession, now: number): LiveSession {
  if (s.status !== "paused") return s;
  return { ...s, status: "running", runningSince: now };
}

/* While paused, switching just changes which exercise resumes */
export function switchExercise(s: LiveSession, ex: ExerciseId, now: number): LiveSession {
  if (s.status === "finished" || ex === s.active) return s;
  if (s.status === "paused") return { ...s, active: ex };
  return { ...s, stretches: close(s, now), active: ex, runningSince: now };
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

/* Milliseconds per exercise so far (including the open stretch) */
export function totals(s: LiveSession, now: number): Partial<Record<ExerciseId, number>> {
  const out: Partial<Record<ExerciseId, number>> = {};
  for (const st of close(s, now)) out[st.exercise] = (out[st.exercise] ?? 0) + st.to - st.from;
  return out;
}
export const totalMs = (s: LiveSession, now: number) => Object.values(totals(s, now)).reduce((a, b) => a + (b ?? 0), 0);

/* What gets saved: one activity per exercise used, in the academy's order, in whole seconds */
export function toActivities(s: LiveSession, now: number) {
  const t = totals(s, now);
  return sortExercises(Object.keys(t) as ExerciseId[]).filter((e) => Math.round((t[e] ?? 0) / 1000) >= 1).map((e) => ({
    category: exercise(e).category,
    exercise: e,
    seconds: Math.round((t[e] ?? 0) / 1000),
    detail: s.details[e]?.detail?.trim() || undefined,
    raag: exercise(e).hasRaag ? s.details[e]?.raag?.trim() || undefined : undefined,
  }));
}

export const sessionDate = (s: LiveSession) => istDate(s.startedAt);

/* Reads a stored session back, rejecting anything malformed (or from before exercises existed) */
export function restore(raw: string | null): LiveSession | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as LiveSession;
    if (s?.v !== 2 || typeof s.clientId !== "string" || !isExercise(s.active) || !Array.isArray(s.stretches) || !s.stretches.every((x) => isExercise(x.exercise))) return null;
    return s;
  } catch {
    return null;
  }
}
