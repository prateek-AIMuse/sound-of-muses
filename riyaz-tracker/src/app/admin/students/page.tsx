import type { Metadata } from "next";
import Link from "next/link";
import { fetchAll } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { Student } from "@/lib/types";
import { formatDate, istDate, todayIst } from "@/lib/week";
import { USERNAME_HINT } from "@/lib/accounts";
import { LevelPill } from "@/components/gamify";
import { LEVELS, LEVEL_LABEL, isLevel, type Level } from "@/lib/categories";
import { addDemoData, addStudent, importRoster, removeDemoData, saveStudentLogin, setArchived, updateStudent } from "../actions";

export const metadata: Metadata = { title: "Students | Riyaz Tracker" };

const LevelSelect = ({ id, value }: { id: string; value?: Level }) => (
  <div className="field">
    <label htmlFor={id}>Level</label>
    <select id={id} name="level" defaultValue={value ?? "beginner"}>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select>
  </div>
);

const SHOW = { active: "On the roster", archived: "Archived", all: "Everyone" } as const;
type Show = keyof typeof SHOW;

export default async function Students({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string; show?: string; level?: string }> }) {
  const { ok, error, q = "", show: showParam, level: levelParam } = await searchParams;
  const level = isLevel(levelParam) ? levelParam : null;
  const show: Show = showParam && showParam in SHOW ? (showParam as Show) : "active";
  const db = await createClient();
  const all = await fetchAll<Student>((a, b) => db.from("students").select("*").order("full_name").order("code").range(a, b));
  const needle = q.trim().toLowerCase();
  const list = all.filter((s) => (!level || s.level === level) && (show === "all" || (show === "archived" ? !!s.archived_at : !s.archived_at)) &&
    (!needle || s.full_name.toLowerCase().includes(needle) || s.email.includes(needle) || (s.username ?? "").includes(needle) || s.code.toLowerCase() === needle));
  const counts = { active: all.filter((s) => !s.archived_at).length, archived: all.filter((s) => s.archived_at).length, all: all.length };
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
        <div className="spread">
          <nav className="tabs" aria-label="Filter roster">
            {(Object.keys(SHOW) as Show[]).map((k) => <Link key={k} className="tab" href={`/admin/students?show=${k}${level ? `&level=${level}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={show === k ? "page" : undefined}>{SHOW[k]} · {counts[k]}</Link>)}
          </nav>
          <form className="row" action="/admin/students">
            <input type="hidden" name="show" value={show} />
            <select name="level" defaultValue={level ?? ""} aria-label="Level" style={{ width: "auto" }}>
              <option value="">All levels</option>
              {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
            </select>
            <input name="q" type="search" defaultValue={q} placeholder="Search name, email, username or ID" aria-label="Search roster" style={{ width: 220 }} />
            <button className="btn btn-small btn-ghost" type="submit">Search</button>
          </form>
        </div>
        <div className="table-wrap">
          <table data-testid="students-table">
            <thead><tr><th>Student</th><th>Level</th><th>Contact</th><th>Login</th><th>Since</th><th><span className="sr-only">Manage</span></th></tr></thead>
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
                  <td><LevelPill level={s.level} />{s.custom_plan && <><br /><span className="muted small">Custom plan</span></>}</td>
                  <td className="small">{s.email}{s.phone && <><br /><span className="muted">{s.phone}</span></>}</td>
                  <td>{s.is_demo ? <span className="muted small">Sample only</span> : s.user_id ? <span className="pill pill-ok" title="Username">{s.username}</span> : <span className="pill">No login yet</span>}</td>
                  <td className="num small">{formatDate(s.enrolled_on)}</td>
                  <td>
                    <details className="manage">
                      <summary>Manage</summary>
                      <div className="manage-panel">
                        <form action={updateStudent} className="stack-sm">
                          <input type="hidden" name="id" value={s.id} />
                          <div className="field"><label htmlFor={`n-${s.id}`}>Name</label><input id={`n-${s.id}`} name="full_name" defaultValue={s.full_name} required /></div>
                          <div className="field"><label htmlFor={`e-${s.id}`}>Email</label><input id={`e-${s.id}`} name="email" type="email" defaultValue={s.email} required /></div>
                          <div className="field"><label htmlFor={`p-${s.id}`}>Phone</label><input id={`p-${s.id}`} name="phone" type="tel" defaultValue={s.phone ?? ""} maxLength={30} /></div>
                          <LevelSelect id={`l-${s.id}`} value={s.level} />
                          <button className="btn btn-small" type="submit">Save</button>
                        </form>
                        {!s.is_demo && (
                          <form action={saveStudentLogin} className="stack-sm login-form">
                            <input type="hidden" name="id" value={s.id} />
                            <b className="small">{s.user_id ? "Login" : "Create a login"}</b>
                            <div className="field"><label htmlFor={`u-${s.id}`}>Username</label><input id={`u-${s.id}`} name="username" defaultValue={s.username ?? ""} autoCapitalize="none" autoCorrect="off" spellCheck={false} required maxLength={30} /></div>
                            <div className="field">
                              <label htmlFor={`pw-${s.id}`}>{s.user_id ? "New temporary password" : "Temporary password"}</label>
                              <input id={`pw-${s.id}`} name="password" type="text" autoComplete="off" minLength={8} maxLength={72} required={!s.user_id} />
                              <span className="hint">{s.user_id ? "Leave blank to keep their password. Use this when they forget it." : USERNAME_HINT} They choose their own password at their next sign-in.</span>
                            </div>
                            <button className="btn btn-small btn-ghost" type="submit">{s.user_id ? "Save login" : "Create login"}</button>
                          </form>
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
              {!list.length && <tr><td colSpan={6} className="muted">No students here yet.</td></tr>}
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
