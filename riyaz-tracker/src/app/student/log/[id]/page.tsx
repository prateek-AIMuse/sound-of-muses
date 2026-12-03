import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { planFor } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { SESSION_SELECT, type Session } from "@/lib/types";
import { formatDay, todayIst } from "@/lib/week";
import { deletePractice } from "../../actions";
import { ManualForm } from "../manual-form";

export const metadata: Metadata = { title: "Correct practice | Riyaz Tracker" };

export default async function EditLog({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await getViewer();
  if (!v || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  /* Row-level security returns nothing for someone else's session */
  const db = await createClient();
  const { data } = await db.from("practice_sessions").select(SESSION_SELECT).eq("id", id).maybeSingle();
  const session = data as Session | null;
  const owner = session && v.students.find((s) => s.id === session.student_id && !s.archived_at);
  if (!session || !owner) notFound();

  return (
    <main className="wrap wrap-narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">{session.source === "manual" ? "Manual entry" : "Live session"} · {owner.full_name}</p>
        <h1>Correct practice</h1>
        <p className="muted">{formatDay(session.practice_date)}. Saving updates your weekly totals and stars.</p>
      </div>
      <ManualForm studentId={owner.id} today={todayIst()} plan={await planFor(db, owner)} session={session} />
      <form action={deletePractice} className="card row">
        <input type="hidden" name="id" value={session.id} />
        <label className="row small"><input type="checkbox" required /> Delete this practice entry</label>
        <button className="btn btn-danger btn-small" type="submit">Delete</button>
      </form>
    </main>
  );
}
