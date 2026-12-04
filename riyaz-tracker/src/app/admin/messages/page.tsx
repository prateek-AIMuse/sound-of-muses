import type { Metadata } from "next";
import Link from "@/components/link";
import { fetchAll } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATE_TEXT, waConfig, waConfigured, waNumber } from "@/lib/whatsapp";
import { saveMessagingSettings, sendRemindersNow, sendTestMessage, sendWaitingNow } from "../actions";

export const metadata: Metadata = { title: "WhatsApp messages | Riyaz Tracker" };

const STATUS: Record<string, [string, string]> = {
  pending: ["Waiting", ""], sending: ["Sending", ""], sent: ["Sent", "pill-ok"], failed: ["Failed", "pill-archived"], skipped: ["Not sent", ""],
};
const when = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

type Row = { id: string; kind: "assignment" | "reminder"; summary: string; status: string; error: string | null; created_at: string; sent_at: string | null; students: { full_name: string } | null };

export default async function Messages({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const db = await createClient();
  const [{ data: settings }, { data: recent }, { count: waiting }, students] = await Promise.all([
    db.from("messaging_settings").select("assignments, reminders").maybeSingle(),
    db.from("whatsapp_outbox").select("id, kind, summary, status, error, created_at, sent_at, students(full_name)").order("created_at", { ascending: false }).limit(60),
    db.from("whatsapp_outbox").select("id", { count: "exact", head: true }).in("status", ["pending", "sending"]),
    fetchAll<{ id: string; code: string; full_name: string; phone: string | null; whatsapp_ok: boolean }>((a, b) =>
      db.from("students").select("id, code, full_name, phone, whatsapp_ok").is("archived_at", null).eq("is_demo", false).order("full_name").range(a, b)),
  ]);
  const configured = waConfigured(), c = waConfig();
  const reachable = students.filter((s) => s.whatsapp_ok && waNumber(s.phone));
  const missing = students.filter((s) => !(s.whatsapp_ok && waNumber(s.phone)));
  const rows = (recent ?? []) as unknown as Row[];

  return (
    <main className="wrap stack-lg">
      <div className="stack-sm">
        <p className="eyebrow">Messages</p>
        <h1>WhatsApp messages</h1>
        <p className="muted">Students hear on WhatsApp when you set new riyaz for them (a new goal, a changed practice plan or a new level), and on <b>Saturday evening</b> they get a reminder if their week&apos;s three stars aren&apos;t all in yet. Changes made close together go as one message, within 15 minutes.</p>
      </div>
      {ok && <p className="notice notice-ok" role="status">{ok}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {!configured && (
        <section className="card stack" aria-labelledby="setup-title" data-testid="wa-setup">
          <h2 id="setup-title">Set up WhatsApp (one time)</h2>
          <p className="notice notice-info">WhatsApp isn&apos;t connected yet, so no messages are sent. Everything else works as usual.</p>
          <ol className="setup-steps">
            <li>In <b>Meta Business Suite</b> (business.facebook.com), create a business account for the academy if you don&apos;t have one.</li>
            <li>At <b>developers.facebook.com</b>, create an app of type <b>Business</b> and add the <b>WhatsApp</b> product.</li>
            <li>In <b>WhatsApp Manager</b>, add the academy&apos;s phone number. Use a number that isn&apos;t on the WhatsApp app (or remove it from the app first). Set the display name to the academy&apos;s name, and add a payment method.</li>
            <li>In WhatsApp Manager → <b>Message templates</b>, create these two templates, category <b>Utility</b>, language <b>English</b>, with exactly this text:
              <dl className="templates">
                <dt><code>riyaz_assignment</code></dt><dd>{TEMPLATE_TEXT.assignment}</dd>
                <dt><code>riyaz_week_reminder</code></dt><dd>{TEMPLATE_TEXT.reminder}</dd>
              </dl>
              Meta usually approves them within a day.
            </li>
            <li>In Business Settings → <b>System users</b>, add a system user (Admin), give it the app and the WhatsApp account, and generate a <b>permanent token</b> with the <code>whatsapp_business_messaging</code> and <code>whatsapp_business_management</code> permissions.</li>
            <li>In <b>Cloudflare</b> → Workers &amp; Pages → <b>riyaz-tracker</b> → Settings → Variables and secrets, add <code>WHATSAPP_TOKEN</code> (type <b>Secret</b>: the permanent token) and <code>WHATSAPP_PHONE_NUMBER_ID</code> (type Text: the <i>Phone number ID</i> shown under WhatsApp → API Setup, not the phone number itself). Then come back here and send yourself a test.</li>
          </ol>
        </section>
      )}

      <div className="grid-2">
        <section className="card stack" aria-labelledby="status-title">
          <h2 id="status-title">Status</h2>
          <p>{configured ? <span className="pill pill-ok">Connected</span> : <span className="pill">Not set up</span>} {configured && <span className="muted small">Phone number ID {c.phoneNumberId}</span>}</p>
          <form action={saveMessagingSettings} className="stack-sm">
            <label className="check"><input type="checkbox" name="assignments" defaultChecked={settings?.assignments ?? true} /> <span>Message students when I set new riyaz for them</span></label>
            <label className="check"><input type="checkbox" name="reminders" defaultChecked={settings?.reminders ?? true} /> <span>Saturday evening reminder (only to students still short of three stars)</span></label>
            <button className="btn btn-small" type="submit">Save</button>
          </form>
          {configured && (
            <div className="row">
              <form action={sendWaitingNow}><button className="btn btn-small btn-ghost" type="submit">Send waiting messages now{waiting ? ` (${waiting})` : ""}</button></form>
              <form action={sendRemindersNow}><button className="btn btn-small btn-ghost" type="submit">Send this week&apos;s reminder now</button></form>
            </div>
          )}
        </section>

        <section className="card stack" aria-labelledby="reach-title">
          <h2 id="reach-title">Who gets messages</h2>
          <p><b className="num">{reachable.length}</b> of <b className="num">{students.length}</b> students on the roster have agreed and have a WhatsApp number.</p>
          {missing.length > 0 && (
            <details>
              <summary className="small">{missing.length} won&apos;t get messages</summary>
              <ul className="small plain-list">
                {missing.map((s) => <li key={s.id}><Link href={`/admin/students?q=${encodeURIComponent(s.code)}`}>{s.full_name}</Link> <span className="muted">{!s.phone ? "no number" : !waNumber(s.phone) ? "number needs a country code" : "hasn't agreed"}</span></li>)}
              </ul>
            </details>
          )}
          <p className="muted small">Students turn messages on (with their number) on their Account page or when they sign up. You can also tick <b>Agreed to WhatsApp messages</b> under Manage on the Students page once they&apos;ve said yes.</p>
          {configured && (
            <form action={sendTestMessage} className="stack-sm">
              <div className="form-row form-row-2">
                <div className="field"><label htmlFor="test-phone">Send a test to</label><input id="test-phone" name="phone" type="tel" placeholder="+91 98765 43210" required /></div>
                <div className="field"><label htmlFor="test-kind">Message</label><select id="test-kind" name="kind"><option value="assignment">New riyaz</option><option value="reminder">Week reminder</option></select></div>
              </div>
              <button className="btn btn-small btn-ghost" type="submit">Send test</button>
            </form>
          )}
        </section>
      </div>

      <section className="stack" aria-labelledby="log-title">
        <h2 id="log-title">Recent messages</h2>
        <div className="table-wrap">
          <table data-testid="messages-table">
            <thead><tr><th>When</th><th>Student</th><th>Message</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const [label, cls] = STATUS[r.status] ?? [r.status, ""];
                return (
                  <tr key={r.id}>
                    <td className="small num">{when(r.sent_at ?? r.created_at)}</td>
                    <td>{r.students?.full_name ?? "–"}</td>
                    <td className="small"><b>{r.kind === "reminder" ? "Week reminder" : "New riyaz"}:</b> {r.summary}</td>
                    <td><span className={`pill ${cls}`}>{label}</span>{r.error && <><br /><span className="small muted">{r.error}</span></>}</td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={4} className="muted">No messages yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
