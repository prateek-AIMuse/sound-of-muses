import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { getViewer } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { signIn } from "./auth/actions";

export const metadata: Metadata = { title: "Riyaz Tracker | Sound of Muses Academy" };

type Params = { as?: string; error?: string; username?: string; next?: string };

/* The front door: students and teachers sign in here with a username and password. Signed-in visitors
   go straight to their own pages. */
export default async function Landing({ searchParams }: { searchParams: Promise<Params> }) {
  const { as, error, username = "", next = "" } = await searchParams;
  const v = await getViewer();
  if (v) redirect(v.mustChangePassword ? "/account?first=1" : next.startsWith("/") && !next.startsWith("//") ? next : v.isAdmin ? "/admin" : "/student");

  return (
    <main className="auth landing">
      <div className="landing-inner">
        <header className="auth-logo">
          <Brand />
          <h1>Your daily riyaz, one place</h1>
          <p className="muted">Time your practice, play the academy&apos;s tanpura, and earn up to three stars every week.</p>
        </header>
        {!supabaseConfigured() && <p className="notice notice-error">Sign-in isn&apos;t set up yet: the Supabase keys are missing.</p>}

        <div className="landing-grid">
          <section className="card stack" id="student" aria-labelledby="student-title">
            <div className="stack-sm">
              <p className="eyebrow">Students</p>
              <h2 id="student-title">Student sign in</h2>
            </div>
            {error && as !== "teacher" && <p className="notice notice-error" role="alert">{error}</p>}
            <SignInForm as="student" username={as !== "teacher" ? username : ""} next={next} />
            <p className="small muted">Forgot your password? Ask your teacher to reset it.</p>
            <div className="landing-new">
              <span>New to the academy&apos;s tracker?</span>
              <Link className="btn btn-gold btn-block" href="/signup">Create a student account</Link>
            </div>
          </section>

          <section className="card stack" id="teacher" aria-labelledby="teacher-title">
            <div className="stack-sm">
              <p className="eyebrow">Teachers</p>
              <h2 id="teacher-title">Teacher sign in</h2>
            </div>
            {error && as === "teacher" && <p className="notice notice-error" role="alert">{error}</p>}
            <SignInForm as="teacher" username={as === "teacher" ? username : ""} next={next} />
            <p className="small muted">Teachers see every student&apos;s practice, manage the roster and set the weekly star targets. Teacher accounts are added by another teacher.</p>
          </section>
        </div>
      </div>
    </main>
  );
}

function SignInForm({ as, username, next }: { as: "student" | "teacher"; username: string; next: string }) {
  return (
    <form action={signIn} className="stack">
      <input type="hidden" name="as" value={as} />
      {next && <input type="hidden" name="next" value={next} />}
      <div className="field">
        <label htmlFor={`${as}-username`}>Username</label>
        <input id={`${as}-username`} name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={username} required />
      </div>
      <div className="field">
        <label htmlFor={`${as}-password`}>Password</label>
        <input id={`${as}-password`} name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className={`btn btn-block${as === "teacher" ? " btn-ghost" : ""}`} type="submit">{as === "teacher" ? "Sign in as a teacher" : "Sign in"}</button>
    </form>
  );
}
