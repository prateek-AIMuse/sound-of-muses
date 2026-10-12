import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { SessionFromLink } from "@/components/session-from-link";
import { updatePassword } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Choose a new password | Sound of Muses Academy" };

export default function UpdatePassword() {
  return (
    <AuthShell eyebrow="Your account" title="Choose a password">
      <SessionFromLink />
      <AuthForm action={updatePassword} submitLabel="Save new password">
        <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
        <div className="field"><label htmlFor="confirm">Repeat new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></div>
      </AuthForm>
    </AuthShell>
  );
}
