import type { Metadata } from "next";
import { requireRole, type Profile } from "@/lib/auth";
import Link from "next/link";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { TEACHER_EMAIL_DOMAIN } from "@/lib/accounts";
import { razorpayConfigured } from "@/lib/env";
import { PRICES_CONFIRMED, formatPrice, programById } from "@/lib/pricing";
import { PortalHeader } from "@/components/portal-header";
import { deleteAccount, inviteTeacher, reviewTeacher, sendPasswordReset, setRole, setStudentRegion, setSuspended } from "./actions";

export const metadata: Metadata = { title: "Admin | Sound of Muses Academy" };

type Application = { user_id: string; phone: string | null; specialisation: string; experience_years: number | null; about: string | null; sample_url: string | null; submitted_at: string; review_note: string | null };
type PaymentRow = { id: string; program: string; currency: "INR" | "USD"; amount: number; status: string; created_at: string; profiles: { email: string; full_name: string | null } | null };

type AuthInfo = { banned_until?: string | null; last_sign_in_at?: string | null; email_confirmed_at?: string | null };
const SHOW = ["all", "student", "teacher", "admin"] as const;
const ROLE_LABEL = { student: "Student", teacher: "Teacher", admin: "Admin" } as const;

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; show?: string; q?: string }> }) {
  const me = await requireRole("admin", "/admin");
  const { ok, error, show: showParam, q = "" } = await searchParams;
  const show = (SHOW as readonly string[]).includes(showParam ?? "") ? (showParam as (typeof SHOW)[number]) : "all";
  const supabase = await createClient();
  const [{ data: people }, { data: apps }, { data: pays }] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    supabase.from("teacher_applications").select("*"),
    supabase.from("payments").select("id, program, currency, amount, status, created_at, profiles(email, full_name)").order("created_at", { ascending: false }).limit(50),
  ]);
  const profiles = (people ?? []) as Profile[];
  const appByUser = new Map(((apps ?? []) as Application[]).map((a) => [a.user_id, a]));
  const teachers = profiles.filter((p) => p.role === "teacher");
  const pending = teachers.filter((t) => t.teacher_status === "pending");
  const students = profiles.filter((p) => p.role === "student");
  const payments = (pays ?? []) as unknown as PaymentRow[];

  /* Login state (suspended, last seen, email confirmed) lives in Supabase Auth, not the profiles table */
  const authById = new Map<string, AuthInfo>();
  try {
    const { data } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
    data?.users.forEach((u) => authById.set(u.id, u as AuthInfo));
  } catch { /* service key missing: show accounts without login state */ }
  const needle = q.trim().toLowerCase();
  const accounts = profiles.filter((p) => (show === "all" || p.role === show) &&
    (!needle || p.email.toLowerCase().includes(needle) || (p.full_name ?? "").toLowerCase().includes(needle)));
  const count = (r: (typeof SHOW)[number]) => (r === "all" ? profiles.length : profiles.filter((p) => p.role === r).length);
  const paid = payments.filter((p) => p.status === "paid");
  const total = (cur: "INR" | "USD") => paid.filter((p) => p.currency === cur).reduce((s, p) => s + p.amount / 100, 0);

  return (
    <div className="portal">
      <PortalHeader profile={me} />
      <main className="portal-wrap stack-lg">
        <section className="hello">
          <p className="eyebrow">Admin</p>
          <h1>Academy overview</h1>
        </section>

        {ok && <p className="notice notice-ok" role="status">{ok}</p>}
        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {(!PRICES_CONFIRMED || !razorpayConfigured()) && (
          <div className="notice notice-error stack-sm">
            {!PRICES_CONFIRMED && <p>Fees are still the sample amounts in <code>src/lib/pricing.ts</code>. Set the real INR and USD fees, then set <code>PRICES_CONFIRMED</code> to true.</p>}
            {!razorpayConfigured() && <p>Razorpay keys aren&apos;t set, so students can&apos;t pay online yet.</p>}
          </div>
        )}

        <section className="stat-row" aria-label="Summary">
          <div><span className="stat">{pending.length}</span><span>teacher applications waiting</span></div>
          <div><span className="stat">{students.length}</span><span>students</span></div>
          <div><span className="stat">{formatPrice(total("INR"), "INR")}</span><span>paid in INR (last 50 payments)</span></div>
          <div><span className="stat">{formatPrice(total("USD"), "USD")}</span><span>paid in USD (last 50 payments)</span></div>
        </section>

        <section className="stack">
          <h2>Teacher applications</h2>
          {pending.length === 0 && <p className="muted">No applications waiting for review.</p>}
          {pending.map((t) => {
            const a = appByUser.get(t.id);
            return (
              <article key={t.id} className="review-card">
                <div className="stack-sm">
                  <h3>{t.full_name ?? t.email}</h3>
                  <p className="muted">{t.email}{a?.phone ? ` · ${a.phone}` : ""} · applied {fmtDate(a?.submitted_at ?? t.created_at)}</p>
                  {a && (
                    <dl className="details">
                      <dt>Teaches</dt><dd>{a.specialisation}</dd>
                      {a.experience_years != null && (<><dt>Experience</dt><dd>{a.experience_years} years</dd></>)}
                      {a.about && (<><dt>Background</dt><dd>{a.about}</dd></>)}
                      {a.sample_url && (<><dt>Sample</dt><dd><a href={a.sample_url} target="_blank" rel="noreferrer">{a.sample_url}</a></dd></>)}
                    </dl>
                  )}
                </div>
                <form action={reviewTeacher} className="review-form">
                  <input type="hidden" name="user_id" value={t.id} />
                  <div className="field"><label htmlFor={`note-${t.id}`}>Note to the teacher (optional)</label><input id={`note-${t.id}`} name="note" /></div>
                  <div className="btn-row">
                    <button className="btn" name="decision" value="approve" type="submit">Approve</button>
                    <button className="btn btn-ghost" name="decision" value="reject" type="submit">Reject</button>
                  </div>
                </form>
              </article>
            );
          })}
        </section>

        <section className="stack" aria-labelledby="invite-title">
          <h2 id="invite-title">Invite a teacher</h2>
          <p className="muted">Create the teacher&apos;s @{TEACHER_EMAIL_DOMAIN} email first. They&apos;ll get an email to choose a password, and their account is approved straight away.</p>
          <form action={inviteTeacher} className="invite-form">
            <div className="field"><label htmlFor="invite-name">Name</label><input id="invite-name" name="full_name" required /></div>
            <div className="field"><label htmlFor="invite-email">Academy email</label><input id="invite-email" name="email" type="email" placeholder={`name@${TEACHER_EMAIL_DOMAIN}`} required /></div>
            <button className="btn" type="submit">Send invitation</button>
          </form>
        </section>

        <section className="stack" id="accounts" aria-labelledby="accounts-title">
          <h2 id="accounts-title">All accounts</h2>
          <div className="account-tools">
            <nav className="filter-row" aria-label="Filter accounts">
              {SHOW.map((r) => (
                <Link key={r} href={`/admin?show=${r}${q ? `&q=${encodeURIComponent(q)}` : ""}#accounts`} className={`filter-chip${show === r ? " is-on" : ""}`} aria-current={show === r ? "page" : undefined}>
                  {r === "all" ? "Everyone" : `${ROLE_LABEL[r]}s`} <span>{count(r)}</span>
                </Link>
              ))}
            </nav>
            <form className="search-form" action="/admin#accounts">
              <input type="hidden" name="show" value={show} />
              <input name="q" type="search" defaultValue={q} placeholder="Search name or email" aria-label="Search accounts" />
              <button className="btn btn-small btn-ghost" type="submit">Search</button>
            </form>
          </div>

          {accounts.length === 0 ? <p className="muted">No accounts match.</p> : (
            <div className="table-wrap">
              <table className="accounts">
                <thead><tr><th>Person</th><th>Role</th><th>Login</th><th>Pricing region</th><th>Joined</th><th><span className="sr-only">Manage</span></th></tr></thead>
                <tbody>
                  {accounts.map((p) => {
                    const auth = authById.get(p.id);
                    const suspended = Boolean(auth?.banned_until && new Date(auth.banned_until) > new Date());
                    const isMe = p.id === me.id;
                    return (
                      <tr key={p.id}>
                        <td><b>{p.full_name ?? "No name"}</b>{isMe && <span className="muted small"> (you)</span>}<br /><span className="muted small">{p.email}</span></td>
                        <td>
                          <span className="role-tag">{ROLE_LABEL[p.role]}</span>
                          {p.role === "teacher" && <span className={`status-pill ${p.teacher_status === "approved" ? "status-paid" : p.teacher_status === "rejected" ? "status-cancelled" : ""}`}>{p.teacher_status === "approved" ? "Approved" : p.teacher_status === "rejected" ? "Not approved" : "Pending"}</span>}
                        </td>
                        <td>
                          {suspended ? <span className="status-pill status-cancelled">Suspended</span>
                            : auth && !auth.email_confirmed_at ? <span className="status-pill">Email not confirmed</span>
                            : <span className="status-pill status-paid">Active</span>}
                          {auth?.last_sign_in_at && <><br /><span className="muted small">Last in {fmtDate(auth.last_sign_in_at)}</span></>}
                        </td>
                        <td>
                          {p.role === "student" ? (
                            <form action={setStudentRegion} className="inline-form">
                              <input type="hidden" name="user_id" value={p.id} />
                              <select name="region" defaultValue={p.region ?? "INTL"} aria-label={`Pricing region for ${p.full_name ?? p.email}`}>
                                <option value="IN">India · INR</option>
                                <option value="INTL">International · USD</option>
                              </select>
                              <button className="link-btn" type="submit">Save</button>
                            </form>
                          ) : <span className="muted small">n/a</span>}
                        </td>
                        <td className="num">{fmtDate(p.created_at)}</td>
                        <td>
                          {isMe ? <span className="muted small">Your account</span> : (
                            <details className="manage">
                              <summary>Manage</summary>
                              <div className="manage-panel">
                                <form action={setRole} className="inline-form">
                                  <input type="hidden" name="user_id" value={p.id} />
                                  <select name="role" defaultValue={p.role} aria-label={`Role for ${p.email}`}>
                                    <option value="student">Student</option>
                                    <option value="teacher">Teacher</option>
                                    <option value="admin">Admin</option>
                                  </select>
                                  <button className="link-btn" type="submit">Change role</button>
                                </form>
                                {p.role === "teacher" && (
                                  <form action={reviewTeacher}>
                                    <input type="hidden" name="user_id" value={p.id} />
                                    {p.teacher_status === "approved"
                                      ? <button className="link-btn" name="decision" value="reject" type="submit">Revoke teaching access</button>
                                      : <button className="link-btn" name="decision" value="approve" type="submit">Approve as teacher</button>}
                                  </form>
                                )}
                                <form action={sendPasswordReset}>
                                  <input type="hidden" name="user_id" value={p.id} />
                                  <button className="link-btn" type="submit">Email a password reset link</button>
                                </form>
                                <form action={setSuspended}>
                                  <input type="hidden" name="user_id" value={p.id} />
                                  <input type="hidden" name="suspend" value={suspended ? "0" : "1"} />
                                  <button className="link-btn" type="submit">{suspended ? "Restore access" : "Suspend account"}</button>
                                </form>
                                <form action={deleteAccount} className="danger-form">
                                  <input type="hidden" name="user_id" value={p.id} />
                                  <label><input type="checkbox" name="confirm" value="yes" required /> Delete {p.email} for good</label>
                                  <button className="link-btn danger" type="submit">Delete account</button>
                                </form>
                              </div>
                            </details>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="stack">
          <h2>Recent payments</h2>
          {payments.length === 0 ? <p className="muted">No payments yet.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Programme</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.profiles?.full_name ?? p.profiles?.email}</td>
                      <td>{programById(p.program)?.name ?? p.program}</td>
                      <td className="num">{formatPrice(p.amount / 100, p.currency)}</td>
                      <td><span className={`status-pill status-${p.status}`}>{p.status === "created" ? "Awaiting payment" : p.status}</span></td>
                      <td className="num">{fmtDate(p.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
