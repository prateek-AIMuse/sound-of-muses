import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { updatePassword } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Choose a new password | Sound of Muses Academy" };

export default function UpdatePassword() {
  return (
    <AuthShell eyebrow="Account help" title="Choose a new password">
      <AuthForm action={updatePassword} submitLabel="Save new password">
        <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
        <div className="field"><label htmlFor="confirm">Repeat new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></div>
      </AuthForm>
    </AuthShell>
  );
}
