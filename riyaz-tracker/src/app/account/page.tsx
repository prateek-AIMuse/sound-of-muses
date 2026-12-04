import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { PASSWORD_HINT } from "@/lib/accounts";
import { getViewer } from "@/lib/auth";
import { changePassword, saveWhatsapp } from "../auth/actions";

export const metadata: Metadata = { title: "Your account | Riyaz Tracker" };

export default async function Account({ searchParams }: { searchParams: Promise<{ first?: string; saved?: string; error?: string; wa_ok?: string; wa_error?: string }> }) {
  const { saved, error, wa_ok, wa_error } = await searchParams;
  const v = await getViewer();
  if (!v) redirect("/?next=/account");
  const home = v.isAdmin ? "/admin" : "/student";
  const me = v.students.find((s) => !s.archived_at);

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-logo">
          <Brand href={home} />
          <h1>{v.mustChangePassword ? "Choose your own password" : "Your account"}</h1>
          <p className="muted">Signed in as <b>{v.name}</b> · username <b>{v.username}</b>{v.isAdmin ? " · teacher" : ""}</p>
        </div>
        {v.mustChangePassword && <p className="notice notice-info">You signed in with a temporary password from your teacher. Choose a new one that only you know.</p>}
        {saved && <p className="notice notice-ok" role="status">Your new password is saved. Use it next time you sign in.</p>}
        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {saved ? (
          <Link className="btn btn-block" href={home}>Continue</Link>
        ) : (
          <form action={changePassword} className="card stack">
            <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required autoFocus /><span className="hint">{PASSWORD_HINT}</span></div>
            <div className="field"><label htmlFor="confirm">New password again</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></div>
            <button className="btn btn-block" type="submit">Save password</button>
          </form>
        )}
        {me && !v.mustChangePassword && (
          <form action={saveWhatsapp} className="card stack" id="whatsapp">
            <h2>WhatsApp messages</h2>
            <p className="muted small">Get a message when your teacher sets new riyaz (goals, exercises or a new level), and a reminder on Saturday evening if your week&apos;s stars aren&apos;t all in yet.</p>
            {wa_ok && <p className="notice notice-ok" role="status">{wa_ok}</p>}
            {wa_error && <p className="notice notice-error" role="alert">{wa_error}</p>}
            <div className="field"><label htmlFor="wa-phone">WhatsApp number</label><input id="wa-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={me.phone ?? ""} maxLength={30} placeholder="e.g. +91 98765 43210" /></div>
            <label className="check"><input type="checkbox" name="whatsapp_ok" defaultChecked={me.whatsapp_ok} /> <span>Send me riyaz messages on WhatsApp</span></label>
            <button className="btn btn-ghost btn-block" type="submit">Save</button>
          </form>
        )}
        <div className="row" style={{ justifyContent: "center" }}>
          {!v.mustChangePassword && !saved && <Link className="small" href={home}>Back</Link>}
          <form action="/auth/signout" method="post"><button className="link-btn small" type="submit">Sign out</button></form>
        </div>
      </div>
    </main>
  );
}
