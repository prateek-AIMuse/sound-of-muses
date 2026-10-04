import type { Metadata } from "next";
import { requireRole, type Profile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { razorpayConfigured } from "@/lib/env";
import { PRICES_CONFIRMED, formatPrice, programById } from "@/lib/pricing";
import { PortalHeader } from "@/components/portal-header";
import { reviewTeacher, setStudentRegion } from "./actions";

export const metadata: Metadata = { title: "Admin | Sound of Muses Academy" };

type Application = { user_id: string; phone: string | null; specialisation: string; experience_years: number | null; about: string | null; sample_url: string | null; submitted_at: string; review_note: string | null };
type PaymentRow = { id: string; program: string; currency: "INR" | "USD"; amount: number; status: string; created_at: string; profiles: { email: string; full_name: string | null } | null };

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminHome() {
  const me = await requireRole("admin", "/admin");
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
  const reviewed = teachers.filter((t) => t.teacher_status !== "pending");
  const students = profiles.filter((p) => p.role === "student");
  const payments = (pays ?? []) as unknown as PaymentRow[];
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

        {reviewed.length > 0 && (
          <section className="stack">
            <h2>Teachers</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Teaches</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {reviewed.map((t) => (
                    <tr key={t.id}>
                      <td>{t.full_name}</td><td>{t.email}</td><td>{appByUser.get(t.id)?.specialisation}</td>
                      <td><span className={`status-pill ${t.teacher_status === "approved" ? "status-paid" : "status-cancelled"}`}>{t.teacher_status === "approved" ? "Approved" : "Rejected"}</span></td>
                      <td>
                        <form action={reviewTeacher}>
                          <input type="hidden" name="user_id" value={t.id} />
                          {t.teacher_status === "approved"
                            ? <button className="link-btn" name="decision" value="reject" type="submit">Revoke</button>
                            : <button className="link-btn" name="decision" value="approve" type="submit">Approve</button>}
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="stack">
          <h2>Students</h2>
          {students.length === 0 ? <p className="muted">No students yet.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Country</th><th>Pricing region</th><th>Joined</th></tr></thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td>{s.full_name}</td><td>{s.email}</td>
                      <td>{s.country ?? "Unknown"}<span className="muted small"> · {s.region_source ?? "not set"}</span></td>
                      <td>
                        <form action={setStudentRegion} className="inline-form">
                          <input type="hidden" name="user_id" value={s.id} />
                          <select name="region" defaultValue={s.region ?? "INTL"} aria-label={`Pricing region for ${s.full_name ?? s.email}`}>
                            <option value="IN">India · INR</option>
                            <option value="INTL">International · USD</option>
                          </select>
                          <button className="link-btn" type="submit">Save</button>
                        </form>
                      </td>
                      <td className="num">{fmtDate(s.created_at)}</td>
                    </tr>
                  ))}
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
