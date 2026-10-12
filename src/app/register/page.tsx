import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { registerStudent } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Student registration | Sound of Muses Academy" };

export default function RegisterStudent() {
  return (
    <AuthShell
      eyebrow="Student registration"
      title="Start your riyaz with us"
      intro={<p>Use any personal email, such as Gmail, Outlook or iCloud. We&apos;ll send a link to confirm it.</p>}
      aside={
        <div className="stack-sm">
          <h2>Fees in your currency</h2>
          <p>Students in India pay in rupees (INR). Students anywhere else pay in US dollars (USD). We set this from where you register, and you&apos;ll see your fees after you log in.</p>
          <p className="muted">Teaching with us? Teachers use an academy email: <Link href="/register/teacher">apply as a teacher</Link>.</p>
        </div>
      }
    >
      <AuthForm action={registerStudent} submitLabel="Create student account" footer={<p className="muted">Already registered? <Link href="/login">Log in</Link></p>}>
        <div className="field"><label htmlFor="full_name">Full name</label><input id="full_name" name="full_name" autoComplete="name" required /></div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" placeholder="name@gmail.com" required /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /><small>At least 8 characters.</small></div>
      </AuthForm>
    </AuthShell>
  );
}
