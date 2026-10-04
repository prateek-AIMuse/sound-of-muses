import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { sendReset } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Reset password | Sound of Muses Academy" };

export default function ForgotPassword() {
  return (
    <AuthShell eyebrow="Account help" title="Reset your password" intro={<p>Enter the email you registered with and we&apos;ll send you a reset link.</p>}>
      <AuthForm action={sendReset} submitLabel="Send reset link" footer={<p className="muted"><Link href="/login">Back to log in</Link></p>}>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      </AuthForm>
    </AuthShell>
  );
}
