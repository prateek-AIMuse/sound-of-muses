import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { PASSWORD_HINT, USERNAME_HINT } from "@/lib/accounts";
import { getViewer } from "@/lib/auth";
import { signUp } from "../auth/actions";

export const metadata: Metadata = { title: "Create a student account | Riyaz Tracker" };

type Params = { error?: string; firstName?: string; lastName?: string; email?: string; phone?: string; username?: string; whatsapp?: string };

export default async function Signup({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  if (await getViewer()) redirect("/");

  return (
    <main className="auth">
      <div className="auth-card auth-card-wide">
        <div className="auth-logo">
          <Brand />
          <h1>Create your student account</h1>
          <p className="muted">Parents can fill this in for a child. Each student gets their own account, so brothers and sisters can share an email.</p>
        </div>
        {p.error && <p className="notice notice-error" role="alert">{p.error}</p>}

        <form action={signUp} className="card stack">
          <div className="form-row form-row-2">
            <div className="field"><label htmlFor="first_name">First name</label><input id="first_name" name="first_name" autoComplete="given-name" defaultValue={p.firstName} required maxLength={60} /></div>
            <div className="field"><label htmlFor="last_name">Last name</label><input id="last_name" name="last_name" autoComplete="family-name" defaultValue={p.lastName} required maxLength={60} /></div>
          </div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={p.email} required /><span className="hint">So your teacher can reach you. We never email you from here.</span></div>
          <div className="field"><label htmlFor="phone">WhatsApp number <span className="muted">(optional)</span></label><input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={p.phone} maxLength={30} placeholder="e.g. 98765 43210" /></div>
          <label className="check"><input type="checkbox" name="whatsapp_ok" defaultChecked={p.whatsapp === "1"} /> <span>Send me WhatsApp messages when my teacher sets new riyaz, and a reminder before the week ends</span></label>
          <hr className="rule" />
          <div className="field"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={p.username} required maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,29}" /><span className="hint">{USERNAME_HINT} You&apos;ll use it to sign in.</span></div>
          <div className="form-row form-row-2">
            <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /><span className="hint">{PASSWORD_HINT}</span></div>
            <div className="field"><label htmlFor="confirm">Password again</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></div>
          </div>
          <button className="btn btn-block" type="submit">Create account</button>
        </form>
        <p className="small muted" style={{ textAlign: "center" }}>Already have an account? <Link href="/">Sign in</Link></p>
      </div>
    </main>
  );
}
