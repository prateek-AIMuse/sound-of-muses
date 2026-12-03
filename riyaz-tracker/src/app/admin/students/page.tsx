import type { Metadata } from "next";
import Link from "next/link";
import { fetchAll } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";
import { formatDate, istDate, todayIst } from "@/lib/week";
import { addDemoData, addStudent, importRoster, inviteAllPending, inviteStudent, removeDemoData, setArchived, updateStudent } from "../actions";

export const metadata: Metadata = { title: "Students | Riyaz Tracker" };

const SHOW = { active: "On the roster", archived: "Archived", all: "Everyone" } as const;
type Show = keyof typeof SHOW;

export default async function Students({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string; show?: string }> }) {
  const { ok, error, q = "", show: showParam } = await searchParams;
  const show: Show = showParam && showParam in SHOW ? (showParam as Show) : "active";
  const db = await createClient();
  const all = await fetchAll<Student>((a, b) => db.from("students").select("*").order("full_name").order("code").range(a, b));
  const needle = q.trim().toLowerCase();
  const list = all.filter((s) => (show === "all" || (show === "archived" ? !!s.archived_at : !s.archived_at)) &&
    (!needle || s.full_name.toLowerCase().includes(needle) || s.email.includes(needle) || s.code.toLowerCase() === needle));
  const counts = { active: all.filter((s) => !s.archived_at).length, archived: all.filter((s) => s.archived_at).length, all: all.length };
  const pending = all.filter((s) => !s.archived_at && !s.is_demo && !s.user_id && !s.invited_at).length;
  const hasDemo = all.some((s) => s.is_demo);
  const nameCount = new Map<string, number>();
  all.filter((s) => !s.archived_at).forEach((s) => nameCount.set(s.full_name.toLowerCase(), (nameCount.get(s.full_name.toLowerCase()) ?? 0) + 1));

  return (
    <main className="wrap stack-lg">
      <div className="stack-sm"><p className="eyebrow">Roster</p><h1>Students</h1></div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="grid-2">
        <section className="card stack" aria-labelledby="add-title">
          <h2 id="add-title">Add a student</h2>
          <form action={addStudent} className="stack">
            <div className="form-row form-row-2">
              <div className="field"><label htmlFor="full_name">Name</label><input id="full_name" name="full_name" required maxLength={120} /></div>
              <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
            </div>
            <div className="field">
              <label htmlFor="enrolled_on">Counts in reports from</label>
              <input id="enrolled_on" name="enrolled_on" type="date" defaultValue={todayIst()} />
              <span className="hint">Weekly reports include the student from this date&apos;s week.</span>
            </div>
            <label className="row small"><input type="checkbox" name="invite" value="1" defaultChecked /> Email them a sign-in invitation</label>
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
            <div className="field"><label htmlFor="imp-enrolled">Count in reports from</label><input id="imp-enrolled" name="enrolled_on" type="date" defaultValue={todayIst()} /></div>
            <label className="row small"><input type="checkbox" name="invite" value="1" /> Email everyone imported a sign-in invitation</label>
            <button className="btn" type="submit">Import</button>
          </form>
        </section>
      </div>

      <section className="stack" aria-labelledby="list-title">
        <div className="spread">
          <h2 id="list-title">Roster</h2>
          <div className="row">
            {pending > 0 && <form action={inviteAllPending}><button className="btn btn-small" type="submit">Invite {pending} not yet invited</button></form>}
            <a className="btn btn-small btn-ghost" href="/admin/export/roster" download>Roster CSV</a>
          </div>
        </div>
        <div className="spread">
          <nav className="tabs" aria-label="Filter roster">
            {(Object.keys(SHOW) as Show[]).map((k) => <Link key={k} className="tab" href={`/admin/students?show=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={show === k ? "page" : undefined}>{SHOW[k]} · {counts[k]}</Link>)}
          </nav>
          <form className="row" action="/admin/students">
            <input type="hidden" name="show" value={show} />
            <input name="q" type="search" defaultValue={q} placeholder="Search name, email or ID" aria-label="Search roster" style={{ width: 240 }} />
            <button className="btn btn-small btn-ghost" type="submit">Search</button>
          </form>
        </div>
        <div className="table-wrap">
          <table data-testid="students-table">
            <thead><tr><th>Student</th><th>Email</th><th>Sign-in</th><th>Since</th><th><span className="sr-only">Manage</span></th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link href={`/admin/students/${s.id}`}><b>{s.full_name}</b></Link><br />
                    <span className="muted small">{s.code}</span>{" "}
                    {s.is_demo && <span className="pill pill-demo">Demo</span>}{" "}
                    {s.archived_at && <span className="pill pill-archived">Archived {formatDate(istDate(new Date(s.archived_at)))}</span>}{" "}
                    {(nameCount.get(s.full_name.toLowerCase()) ?? 0) > 1 && !s.archived_at && <span className="pill" title="Another student has the same name; the ID tells them apart">Same name</span>}
                  </td>
                  <td className="small">{s.email}</td>
                  <td>{s.is_demo ? <span className="muted small">Sample only</span> : s.user_id ? <span className="pill pill-ok">Signed in</span> : s.invited_at ? <span className="pill">Invited {formatDate(istDate(new Date(s.invited_at)))}</span> : <span className="pill">Not invited</span>}</td>
                  <td className="num small">{formatDate(s.enrolled_on)}</td>
                  <td>
                    <details className="manage">
                      <summary>Manage</summary>
                      <div className="manage-panel">
                        <form action={updateStudent} className="stack-sm">
                          <input type="hidden" name="id" value={s.id} />
                          <div className="field"><label htmlFor={`n-${s.id}`}>Name</label><input id={`n-${s.id}`} name="full_name" defaultValue={s.full_name} required /></div>
                          <div className="field"><label htmlFor={`e-${s.id}`}>Email</label><input id={`e-${s.id}`} name="email" type="email" defaultValue={s.email} required /></div>
                          <button className="btn btn-small" type="submit">Save</button>
                        </form>
                        {!s.archived_at && !s.is_demo && (
                          <form action={inviteStudent}><input type="hidden" name="id" value={s.id} /><button className="link-btn" type="submit">{s.invited_at || s.user_id ? "Resend sign-in email" : "Send invitation"}</button></form>
                        )}
                        <form action={setArchived}>
                          <input type="hidden" name="id" value={s.id} /><input type="hidden" name="archive" value={s.archived_at ? "0" : "1"} />
                          <button className={`link-btn${s.archived_at ? "" : " danger"}`} type="submit">{s.archived_at ? "Restore to roster" : "Archive (keeps history)"}</button>
                        </form>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={5} className="muted">No students here yet.</td></tr>}
            </tbody>
          </table>
        </div>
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
