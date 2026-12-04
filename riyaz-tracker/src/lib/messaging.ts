import { createAdminClient } from "./supabase/server";
import { fetchAll } from "./queries";
import { targetForWeek, weekProgress, type Target } from "./stars";
import type { Level } from "./categories";
import { todayIst, weekStart } from "./week";
import { firstName, mergeSummaries, reminderDue, sendTemplate, waConfig, waConfigured, waNumber, weekSoFar } from "./whatsapp";

/* Queues and sends WhatsApp messages. Runs with the service role, after the caller has checked it is a
   teacher (or it is the scheduled job). */

export type MessagingSettings = { assignments: boolean; reminders: boolean };

export async function messagingSettings(): Promise<MessagingSettings> {
  const { data } = await createAdminClient().from("messaging_settings").select("assignments, reminders").maybeSingle();
  return { assignments: data?.assignments ?? true, reminders: data?.reminders ?? true };
}

type Audience = { studentIds?: string[]; level?: Level; levelPlanOnly?: boolean };

/* Tell students about new riyaz. Only students on the roster who agreed to WhatsApp and have a number.
   Returns how many messages were queued, or null when messaging is off or not set up. */
export async function queueAssignment(to: Audience, summary: string): Promise<number | null> {
  if (!waConfigured() || !(await messagingSettings()).assignments) return null;
  const svc = createAdminClient();
  let q = svc.from("students").select("id, phone").is("archived_at", null).eq("is_demo", false).eq("whatsapp_ok", true);
  if (to.studentIds) q = q.in("id", to.studentIds);
  if (to.level) q = q.eq("level", to.level);
  if (to.levelPlanOnly) q = q.eq("custom_plan", false);
  const { data } = await q;
  const rows = (data ?? []).filter((s) => waNumber(s.phone)).map((s) => ({ student_id: s.id, kind: "assignment" as const, summary: summary.slice(0, 500), week_start: weekStart(todayIst()) }));
  if (!rows.length) return 0;
  const { error } = await svc.from("whatsapp_outbox").insert(rows);
  if (error) { console.error("queueAssignment failed", error.message); return 0; }
  return rows.length;
}

/* The end-of-week reminder for everyone who hasn't earned all three stars yet. At most once a week each. */
export async function queueWeeklyReminders(today = todayIst()): Promise<number> {
  if (!waConfigured()) return 0;
  const svc = createAdminClient();
  const monday = weekStart(today);
  const [{ data: students }, { data: targets }] = await Promise.all([
    svc.from("students").select("id, phone").is("archived_at", null).eq("is_demo", false).eq("whatsapp_ok", true),
    svc.from("star_targets").select("week_start, practice_days, weekly_minutes"),
  ]);
  const { data: already } = await svc.from("whatsapp_outbox").select("student_id").eq("kind", "reminder").eq("week_start", monday);
  const done = new Set((already ?? []).map((r) => r.student_id));
  const reachable = (students ?? []).filter((s) => waNumber(s.phone) && !done.has(s.id));
  if (!reachable.length) return 0;
  const target = targetForWeek((targets ?? []) as Target[], monday);
  const sessions = await fetchAll<{ student_id: string; practice_date: string; practice_activities: { seconds: number }[] }>((a, b) =>
    svc.from("practice_sessions").select("student_id, practice_date, practice_activities(seconds)").gte("practice_date", monday).lte("practice_date", today).in("student_id", reachable.map((s) => s.id)).order("id").range(a, b));
  const byStudent = new Map<string, { practice_date: string; seconds: number }[]>();
  for (const s of sessions) {
    const list = byStudent.get(s.student_id) ?? [];
    list.push({ practice_date: s.practice_date, seconds: s.practice_activities.reduce((t, a) => t + a.seconds, 0) });
    byStudent.set(s.student_id, list);
  }
  const rows = reachable.flatMap((s) => {
    const w = weekProgress(byStudent.get(s.id) ?? [], monday, target);
    if (w.stars >= 3) return [];
    return [{ student_id: s.id, kind: "reminder" as const, week_start: monday, summary: weekSoFar(w.practiceDays, target.practice_days, Math.floor(w.seconds / 60), target.weekly_minutes) }];
  });
  if (!rows.length) return 0;
  const { error } = await svc.from("whatsapp_outbox").insert(rows);
  if (error) { console.error("queueWeeklyReminders failed", error.message); return 0; } // another run got there first
  return rows.length;
}

export type FlushResult = { sent: number; failed: number; skipped: number };

/* Send what is waiting. Several waiting changes for one student go as one message. Safe to run twice at
   once: each message is claimed before it is sent. */
export async function flushOutbox(limit = 300): Promise<FlushResult> {
  const out: FlushResult = { sent: 0, failed: 0, skipped: 0 };
  if (!waConfigured()) return out;
  const svc = createAdminClient();
  // Messages claimed by a run that died part-way are tried again after 10 minutes
  await svc.from("whatsapp_outbox").update({ status: "pending" }).eq("status", "sending").lt("claimed_at", new Date(Date.now() - 10 * 60000).toISOString());
  const { data: waiting } = await svc.from("whatsapp_outbox").select("id").eq("status", "pending").order("created_at").limit(limit);
  if (!waiting?.length) return out;
  const { data: claimed } = await svc.from("whatsapp_outbox").update({ status: "sending", claimed_at: new Date().toISOString() }).in("id", waiting.map((w) => w.id)).eq("status", "pending")
    .select("id, kind, summary, student_id, created_at, students(full_name, phone, whatsapp_ok, archived_at)");
  if (!claimed?.length) return out;

  type Row = (typeof claimed)[number];
  const groups = new Map<string, Row[]>();
  for (const r of claimed) {
    // Assignments merge per student; each reminder goes on its own
    const key = r.kind === "assignment" ? `a:${r.student_id}` : `r:${r.id}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const site = waConfig().siteUrl;
  const finish = (ids: string[], patch: Record<string, unknown>) => svc.from("whatsapp_outbox").update(patch).in("id", ids);

  const jobs = [...groups.values()].map((rows) => async () => {
    const ids = rows.map((r) => r.id), first = rows[0];
    const st = (Array.isArray(first.students) ? first.students[0] : first.students) as { full_name: string; phone: string | null; whatsapp_ok: boolean; archived_at: string | null } | null;
    const to = waNumber(st?.phone);
    if (!st || !to || !st.whatsapp_ok || st.archived_at) {
      out.skipped += ids.length;
      await finish(ids, { status: "skipped", error: !st || st.archived_at ? "No longer on the roster." : !st.whatsapp_ok ? "The student turned WhatsApp messages off." : "No valid WhatsApp number." });
      return;
    }
    const summary = first.kind === "assignment" ? mergeSummaries(rows.map((r) => r.summary)) : first.summary;
    const res = await sendTemplate(to, first.kind, [firstName(st.full_name), summary, site]);
    if (res.ok) { out.sent += ids.length; await finish(ids, { status: "sent", sent_at: new Date().toISOString(), wa_message_id: res.id, error: null }); }
    else if (!res.permanent && Date.now() - Date.parse(first.created_at) < 6 * 3600000) { await finish(ids, { status: "pending", error: res.error }); } // a hiccup: try again next run
    else { out.failed += ids.length; await finish(ids, { status: "failed", error: res.error }); }
  });
  // A few at a time, well inside WhatsApp's rate limits
  for (let i = 0; i < jobs.length; i += 8) await Promise.all(jobs.slice(i, i + 8).map((j) => j()));
  return out;
}

/* The scheduled job: Saturday evening's reminders when due, then anything waiting */
export async function runMessaging(now = new Date()): Promise<FlushResult & { reminders: number }> {
  let reminders = 0;
  if (waConfigured() && reminderDue(now) && (await messagingSettings()).reminders) reminders = await queueWeeklyReminders(todayIst(now));
  return { reminders, ...(await flushOutbox()) };
}
