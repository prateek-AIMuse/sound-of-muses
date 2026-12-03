import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { planFor } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { LivePractice } from "./live-practice";

export const metadata: Metadata = { title: "Practise | Riyaz Tracker" };

export default async function PracticePage() {
  const { student } = await requireStudent("/student/practice");
  const plan = await planFor(await createClient(), student);
  return (
    <main className="wrap wrap-narrow stack">
      <div><p className="eyebrow">Live riyaz</p><h1>Practise</h1></div>
      <LivePractice studentId={student.id} studentName={student.full_name} plan={plan} />
    </main>
  );
}
