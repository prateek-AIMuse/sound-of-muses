import type { Metadata } from "next";
import { PASSWORD_HINT, USERNAME_HINT } from "@/lib/accounts";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, istDate } from "@/lib/week";
import { addTeacher, removeTeacher, resetTeacherPassword } from "../actions";

export const metadata: Metadata = { title: "Teachers | Riyaz Tracker" };

type Teacher = { user_id: string; username: string | null; full_name: string | null; email: string | null; added_at: string };

export default async function Teachers({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const me = await requireAdmin("/admin/teachers");
  const { data } = await (await createClient()).from("admins").select("user_id, username, full_name, email, added_at").order("added_at");
  const teachers = (data ?? []) as Teacher[];

  return (
    <main className="wrap wrap-narrow stack-lg">
      <div className="stack-sm"><p className="eyebrow">Academy</p><h1>Teachers</h1></div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <p className="muted">Teachers sign in with the teacher form on the front page. They see every student&apos;s practice, manage the roster and logins, and set the star targets.</p>

      <section className="stack" aria-labelledby="list-title">
        <h2 id="list-title">Current teachers</h2>
        <div className="table-wrap">
          <table data-testid="teachers-table">
            <thead><tr><th>Teacher</th><th>Username</th><th>Since</th><th><span className="sr-only">Manage</span></th></tr></thead>
            <tbody>
              {teachers.map((t) => (
                <tr key={t.user_id}>
                  <td><b>{t.full_name ?? t.username ?? t.email}</b>{t.user_id === me.userId && <span className="muted small"> (you)</span>}{t.email && <><br /><span className="muted small">{t.email}</span></>}</td>
                  <td>{t.username}</td>
                  <td className="num small">{formatDate(istDate(new Date(t.added_at)))}</td>
                  <td>
                    {t.user_id !== me.userId ? (
                      <details className="manage">
                        <summary>Manage</summary>
                        <div className="manage-panel">
                          <form action={resetTeacherPassword} className="stack-sm">
                            <input type="hidden" name="user_id" value={t.user_id} />
                            <div className="field"><label htmlFor={`tp-${t.user_id}`}>New temporary password</label><input id={`tp-${t.user_id}`} name="password" type="text" autoComplete="off" minLength={8} maxLength={72} required /></div>
                            <button className="btn btn-small btn-ghost" type="submit">Reset password</button>
                          </form>
                          <form action={removeTeacher}>
                            <input type="hidden" name="user_id" value={t.user_id} />
                            <button className="link-btn danger" type="submit">Remove as teacher</button>
                          </form>
                        </div>
                      </details>
                    ) : <a className="small" href="/account">Change my password</a>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card stack" aria-labelledby="add-title">
        <h2 id="add-title">Add a teacher</h2>
        <form action={addTeacher} className="stack">
          <div className="form-row form-row-2">
            <div className="field"><label htmlFor="t-name">Name</label><input id="t-name" name="full_name" required maxLength={120} /></div>
            <div className="field"><label htmlFor="t-email">Email <span className="muted">(optional)</span></label><input id="t-email" name="email" type="email" /></div>
          </div>
          <div className="form-row form-row-2">
            <div className="field"><label htmlFor="t-username">Username</label><input id="t-username" name="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required maxLength={30} /><span className="hint">{USERNAME_HINT}</span></div>
            <div className="field"><label htmlFor="t-password">Temporary password</label><input id="t-password" name="password" type="text" autoComplete="off" minLength={8} maxLength={72} required /><span className="hint">{PASSWORD_HINT} They choose their own at first sign-in.</span></div>
          </div>
          <button className="btn" type="submit">Add teacher</button>
        </form>
      </section>
    </main>
  );
}
