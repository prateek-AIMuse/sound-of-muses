"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "@/components/link";
import { LevelPill } from "@/components/gamify";
import { USERNAME_HINT } from "@/lib/accounts";
import { LEVELS, LEVEL_LABEL, type Level } from "@/lib/categories";
import type { Student } from "@/lib/types";
import { formatDate, istDate } from "@/lib/week";
import { saveStudentLogin, setArchived, updateStudent } from "../actions";

export type RosterStudent = Pick<Student, "id" | "code" | "full_name" | "email" | "phone" | "whatsapp_ok" | "level" | "custom_plan" | "is_demo" | "archived_at" | "user_id" | "username" | "enrolled_on">;
export const SHOW = { active: "On the roster", archived: "Archived", all: "Everyone" } as const;
export type Show = keyof typeof SHOW;

export const LevelSelect = ({ id, value }: { id: string; value?: Level }) => (
  <div className="field">
    <label htmlFor={id}>Level</label>
    <select id={id} name="level" defaultValue={value ?? "beginner"}>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select>
  </div>
);

/* The roster filters in the browser as you type, with no trip to the server. The filter is kept in the
   address so a refresh or a shared link shows the same list. Each student's forms are only built when
   their Manage panel is opened, which keeps the page light for a large academy. */
export function Roster({ students, initial }: { students: RosterStudent[]; initial: { q: string; show: Show; level: Level | "" } }) {
  const [q, setQ] = useState(initial.q);
  const [show, setShow] = useState<Show>(initial.show);
  const [level, setLevel] = useState<Level | "">(initial.level);
  const needle = useDeferredValue(q.trim().toLowerCase());

  const remember = (next: { q?: string; show?: Show; level?: Level | "" }) => {
    const p = new URLSearchParams();
    const v = { q, show, level, ...next };
    if (v.show !== "active") p.set("show", v.show);
    if (v.level) p.set("level", v.level);
    if (v.q.trim()) p.set("q", v.q.trim());
    try { window.history.replaceState(null, "", `/admin/students${p.size ? `?${p}` : ""}`); } catch { /* keep filtering anyway */ }
  };

  const nameCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of students) if (!s.archived_at) m.set(s.full_name.toLowerCase(), (m.get(s.full_name.toLowerCase()) ?? 0) + 1);
    return m;
  }, [students]);
  const inLevel = useMemo(() => students.filter((s) => !level || s.level === level), [students, level]);
  const counts = { active: inLevel.filter((s) => !s.archived_at).length, archived: inLevel.filter((s) => s.archived_at).length, all: inLevel.length };
  const list = useMemo(() => inLevel.filter((s) => (show === "all" || (show === "archived" ? !!s.archived_at : !s.archived_at)) &&
    (!needle || s.full_name.toLowerCase().includes(needle) || s.email.includes(needle) || (s.username ?? "").includes(needle) || s.code.toLowerCase() === needle)),
  [inLevel, show, needle]);

  return (
    <>
      <div className="spread">
        <nav className="tabs" aria-label="Filter roster">
          {(Object.keys(SHOW) as Show[]).map((k) => (
            <button key={k} type="button" className="tab" aria-current={show === k ? "page" : undefined} onClick={() => { setShow(k); remember({ show: k }); }}>{SHOW[k]} · {counts[k]}</button>
          ))}
        </nav>
        <form className="row" role="search" onSubmit={(e) => e.preventDefault()}>
          <select value={level} onChange={(e) => { const l = e.target.value as Level | ""; setLevel(l); remember({ level: l }); }} aria-label="Level" style={{ width: "auto" }}>
            <option value="">All levels</option>
            {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
          </select>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); remember({ q: e.target.value }); }} placeholder="Search name, email, username or ID" aria-label="Search roster" style={{ width: 220 }} />
        </form>
      </div>
      <p className="sr-only" aria-live="polite">{list.length} students shown</p>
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
                <td className="small">{s.email}{s.phone && <><br /><span className="muted">{s.phone}</span>{s.whatsapp_ok && <span className="pill pill-ok" title="Gets WhatsApp messages" style={{ marginLeft: 6 }}>WhatsApp</span>}</>}</td>
                <td>{s.is_demo ? <span className="muted small">Sample only</span> : s.user_id ? <span className="pill pill-ok" title="Username">{s.username}</span> : <span className="pill">No login yet</span>}</td>
                <td className="num small">{formatDate(s.enrolled_on)}</td>
                <td><Manage s={s} /></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted">{students.length ? "No students match." : "No students here yet."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Manage({ s }: { s: RosterStudent }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="manage" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Manage</summary>
      {open && (
        <div className="manage-panel">
          <form action={updateStudent} className="stack-sm">
            <input type="hidden" name="id" value={s.id} />
            <div className="field"><label htmlFor={`n-${s.id}`}>Name</label><input id={`n-${s.id}`} name="full_name" defaultValue={s.full_name} required /></div>
            <div className="field"><label htmlFor={`e-${s.id}`}>Email</label><input id={`e-${s.id}`} name="email" type="email" defaultValue={s.email} required /></div>
            <div className="field"><label htmlFor={`p-${s.id}`}>Phone</label><input id={`p-${s.id}`} name="phone" type="tel" defaultValue={s.phone ?? ""} maxLength={30} /></div>
            <label className="check small"><input type="checkbox" name="whatsapp_ok" defaultChecked={s.whatsapp_ok} /> Agreed to WhatsApp messages on this number</label>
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
      )}
    </details>
  );
}
