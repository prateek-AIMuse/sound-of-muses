import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { getViewer } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { sendCode, verifyCode } from "./actions";

export const metadata: Metadata = { title: "Sign in | Riyaz Tracker" };

export default async function Login({ searchParams }: { searchParams: Promise<{ sent?: string; email?: string; error?: string; next?: string }> }) {
  const { sent, email = "", error, next = "/" } = await searchParams;
  if (!sent && (await getViewer())) redirect(next);

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-logo">
          <Brand />
          <h1>{sent ? "Check your email" : "Sign in to practise"}</h1>
          <p className="muted">{sent ? <>We sent a sign-in link and a 6-digit code to <b>{email}</b>. Open the link, or type the code here.</> : "Use the email address you gave Sound of Muses Academy. We'll email you a sign-in link and code, no password needed."}</p>
        </div>
        {!supabaseConfigured() && <p className="notice notice-error">Sign-in isn&apos;t set up yet: the Supabase keys are missing.</p>}
        {error && <p className="notice notice-error" role="alert">{error}</p>}

        <div className="card stack">
          {sent ? (
            <>
              <form action={verifyCode} className="stack">
                <input type="hidden" name="email" value={email} />
                <input type="hidden" name="next" value={next} />
                <div className="field">
                  <label htmlFor="code">6-digit code</label>
                  <input id="code" name="code" className="code-input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={8} required autoFocus />
                </div>
                <button className="btn btn-block" type="submit">Sign in</button>
              </form>
              <form action={sendCode} className="row">
                <input type="hidden" name="email" value={email} />
                <input type="hidden" name="next" value={next} />
                <span className="muted small">No email? Check spam, or</span>
                <button className="link-btn" type="submit">send a new code</button>
                <a className="small" href={`/login?next=${encodeURIComponent(next)}`}>use another email</a>
              </form>
            </>
          ) : (
            <form action={sendCode} className="stack">
              <input type="hidden" name="next" value={next} />
              <div className="field">
                <label htmlFor="email">Email</label>
                <input id="email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={email} required autoFocus />
              </div>
              <button className="btn btn-block" type="submit">Email me a sign-in code</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
