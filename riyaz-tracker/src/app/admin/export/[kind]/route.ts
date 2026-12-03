import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { CATEGORIES, CATEGORY_LABEL, LEVEL_LABEL, byActivityOrder, exercise } from "@/lib/categories";
import { toCsv } from "@/lib/csv";
import { parsePeriod } from "@/lib/period";
import { fetchAll, getSessions } from "@/lib/queries";
import { loadReport } from "@/lib/report";
import { scaleName } from "@/lib/scales";
import { createClient } from "@/lib/supabase/server";
import { sessionSeconds, type Student } from "@/lib/types";
import { istDate, weekStart } from "@/lib/week";

const mins = (s: number) => Math.round((s / 60) * 10) / 10;
const status = (s: Student) => (s.is_demo ? "Demo" : s.archived_at ? "Archived" : "Active");

/* CSV exports: student summary and detailed activity log for a period, and the roster */
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const v = await getViewer();
  if (!v?.isAdmin) return new NextResponse("Not allowed", { status: 403 });
  const { kind } = await params;
  const sp = Object.fromEntries(request.nextUrl.searchParams);
  const db = await createClient();
  const send = (name: string, body: string) => new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });

  if (kind === "roster") {
    const all = await fetchAll<Student>((a, b) => db.from("students").select("*").order("full_name").order("code").range(a, b));
    return send("riyaz-roster.csv", toCsv(["Student ID", "Name", "Email", "Phone", "Username", "Level", "Status", "Counts from"],
      all.map((s) => [s.code, s.full_name, s.email, s.phone ?? "", s.username ?? "", LEVEL_LABEL[s.level], status(s), s.enrolled_on])));
  }

  if (kind === "summary") {
    const period = parsePeriod(sp);
    const { rows } = await loadReport(db, period);
    const header = ["Period from", "Period to", "Student ID", "Name", "Email", "Level", "Status", "Practice days", "Sessions", "Total minutes",
      ...CATEGORIES.map((c) => `${CATEGORY_LABEL[c]} minutes`), "Stars", "Possible stars", "Last practice"];
    return send(`riyaz-summary-${period.from}-to-${period.to}.csv`, toCsv(header, rows.map((r) => [
      period.from, period.to, r.student.code, r.student.full_name, r.student.email, LEVEL_LABEL[r.student.level], status(r.student), r.practiceDays, r.sessions, mins(r.seconds),
      ...CATEGORIES.map((c) => mins(r.byCategory[c])), r.stars, r.maxStars, r.lastPractice ?? "",
    ])));
  }

  if (kind === "activities") {
    const studentId = sp.student && /^[0-9a-f-]{36}$/i.test(sp.student) ? sp.student : undefined;
    const period = sp.week || sp.from || !studentId ? parsePeriod(sp) : null;
    const [students, sessions] = await Promise.all([
      fetchAll<Student>((a, b) => db.from("students").select("*").order("id").range(a, b)),
      getSessions(db, { from: period?.from, to: period?.to, studentIds: studentId ? [studentId] : undefined }),
    ]);
    const byId = new Map(students.map((s) => [s.id, s]));
    const header = ["Date", "Week starting", "Student ID", "Name", "Email", "Session ID", "Entry", "Category", "Exercise", "Details", "Raag", "Minutes", "Seconds", "Session total minutes", "Tanpura", "Notes", "Corrected", "Logged at"];
    const out = [...sessions].reverse().flatMap((s) => {
      const st = byId.get(s.student_id);
      return [...s.practice_activities].sort(byActivityOrder).map((a) => [
        s.practice_date, weekStart(s.practice_date), st?.code ?? "", st?.full_name ?? "", st?.email ?? "", s.id, s.source === "manual" ? "Manual" : "Live",
        CATEGORY_LABEL[a.category], a.exercise ? exercise(a.exercise).label : "General", a.detail ?? "", a.raag ?? "", mins(a.seconds), a.seconds, mins(sessionSeconds(s)), scaleName(s.tanpura_scale), s.notes ?? "",
        s.edited_at ? "Yes" : "No", istDate(new Date(s.created_at)),
      ]);
    });
    const who = studentId ? `-${byId.get(studentId)?.code ?? "student"}` : "";
    return send(`riyaz-activities${who}${period ? `-${period.from}-to-${period.to}` : ""}.csv`, toCsv(header, out));
  }
  return new NextResponse("Not found", { status: 404 });
}
