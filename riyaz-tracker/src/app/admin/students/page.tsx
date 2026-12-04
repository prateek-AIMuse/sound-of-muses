import type { Metadata } from "next";
import { fetchAll } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { todayIst } from "@/lib/week";
import { isLevel } from "@/lib/categories";
import { addDemoData, addStudent, importRoster, removeDemoData } from "../actions";
import { LevelSelect, Roster, SHOW, type RosterStudent, type Show } from "./roster";

const ROSTER_COLUMNS = "id, code, full_name, email, phone, level, custom_plan, is_demo, archived_at, user_id, username, enrolled_on, whatsapp_ok";

export const metadata: Metadata = { title: "Students | Riyaz Tracker" };

export default async function Students({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string; show?: string; level?: string }> }) {
  const { ok, error, q = "", show: showParam, level: levelParam } = await searchParams;
  const level = isLevel(levelParam) ? levelParam : null;
  const show: Show = showParam && showParam in SHOW ? (showParam as Show) : "active";
  const db = await createClient();
  const list = await fetchAll<RosterStudent>((a, b) => db.from("students").select(ROSTER_COLUMNS).order("full_name").order("code").range(a, b));
  const hasDemo = list.some((s) => s.is_demo);

  return (
    <main className="wrap stack-lg">
      <div className="stack-sm"><p className="eyebrow">Roster</p><h1>Students</h1></div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="grid-2">
        <section className="card stack" aria-labelledby="add-title">
          <h2 id="add-title">Add a student</h2>
          <p className="muted small">Students can also sign up themselves on the front page. If they use the same name and email as their roster entry, their account joins it. Or open <b>Manage</b> below to create a login for them.</p>
          <form action={addStudent} className="stack">
            <div className="form-row form-row-2">
              <div className="field"><label htmlFor="full_name">Name</label><input id="full_name" name="full_name" required maxLength={120} /></div>
              <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="enrolled_on">Counts in reports from</label>
                <input id="enrolled_on" name="enrolled_on" type="date" defaultValue={todayIst()} />
                <span className="hint">Weekly reports include the student from this date&apos;s week.</span>
              </div>
              <LevelSelect id="add-level" />
            </div>
            <button className="btn" type="submit">Add student</button>
          </form>
        </section>

        <section className="card stack" aria-labelledby="import-title">
          <h2 id="import-title">Import the roster (CSV)</h2>
          <p className="muted small">A CSV with a <b>name</b> and an <b>email</b> column (a header row helps; “first name” and “last name” columns are joined). Siblings can share an email: each row becomes its own student. Rows already on the roster with the same name and email are skipped.</p>
          <form action={importRoster} className="stack">
            <div className="field"><label htmlFor="file">CSV file</label><input id="file" name="file" type="file" accept=".csv,text/csv,text/plain" /></div>
            <div className="field">
              <label htmlFor="pasted">…or paste rows</label>
              <textarea id="pasted" name="pasted" placeholder={"name,email\nAsha Rao,asha@example.com"} />
            </div>
            <div className="form-row form-row-2">
              <div className="field"><label htmlFor="imp-enrolled">Count in reports from</label><input id="imp-enrolled" name="enrolled_on" type="date" defaultValue={todayIst()} /></div>
              <LevelSelect id="imp-level" />
            </div>
            <button className="btn" type="submit">Import</button>
          </form>
        </section>
      </div>

      <section className="stack" aria-labelledby="list-title">
        <div className="spread">
          <h2 id="list-title">Roster</h2>
          <div className="row">
            <a className="btn btn-small btn-ghost" href="/admin/export/roster" download>Roster CSV</a>
          </div>
        </div>
        <Roster students={list} initial={{ q, show, level: level ?? "" }} />
      </section>

      <section className="card stack" aria-labelledby="demo-title">
        <h2 id="demo-title">Demo data</h2>
        <p className="muted small">Eight sample students with about six weeks of practice, marked <span className="pill pill-demo">Demo</span> everywhere, for trying the reports before the real roster arrives. Two share a name and one never practises.</p>
        <div className="row">
          {hasDemo
            ? <form action={removeDemoData}><button className="btn btn-danger btn-small" type="submit">Remove all demo data</button></form>
            : <form action={addDemoData}><button className="btn btn-gold btn-small" type="submit">Load demo data</button></form>}
        </div>
      </section>
    </main>
  );
}
