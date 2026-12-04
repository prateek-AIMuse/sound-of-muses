import type { Category, ExerciseId, Level } from "./categories";

export type Student = {
  id: string;
  code: string;
  full_name: string;
  email: string;
  user_id: string | null;
  enrolled_on: string;
  archived_at: string | null;
  is_demo: boolean;
  username: string | null;    // set once the student has a login
  phone: string | null;
  whatsapp_ok: boolean;        // agreed to WhatsApp messages on that number
  level: Level;
  custom_plan: boolean;        // true: their own exercises, not their level's plan
  created_at: string;
};

export type Activity = { id?: string; position: number; category: Category; exercise: ExerciseId | null; detail: string | null; raag: string | null; seconds: number };

export type Session = {
  id: string;
  student_id: string;
  source: "live" | "manual";
  practice_date: string;
  started_at: string | null;
  ended_at: string | null;
  notes: string | null;
  tanpura_scale: string | null;
  edited_at: string | null;
  created_at: string;
  practice_activities: Activity[];
};

export const SESSION_SELECT = "id, student_id, source, practice_date, started_at, ended_at, notes, tanpura_scale, edited_at, created_at, practice_activities(id, position, category, exercise, detail, raag, seconds)";

export const sessionSeconds = (s: Pick<Session, "practice_activities">) => s.practice_activities.reduce((a, x) => a + x.seconds, 0);
