import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { planFor } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { todayIst } from "@/lib/week";
import { ManualForm } from "../manual-form";

export const metadata: Metadata = { title: "Log past practice | Riyaz Tracker" };

export default async function NewLog() {
  const { student } = await requireStudent("/student/log/new");
  const plan = await planFor(await createClient(), student);
  return (
    <main className="wrap wrap-narrow stack">
      <div className="stack-sm"><p className="eyebrow">Manual entry · {student.full_name}</p><h1>Log past practice</h1></div>
      <ManualForm studentId={student.id} today={todayIst()} plan={plan} />
    </main>
  );
}
