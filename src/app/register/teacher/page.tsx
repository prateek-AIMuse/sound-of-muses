import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { registerTeacher } from "@/app/auth/actions";
import { TEACHER_EMAIL_DOMAIN } from "@/lib/accounts";

export const metadata: Metadata = { title: "Teach with us | Sound of Muses Academy" };

export default function RegisterTeacher() {
  return (
    <AuthShell
      eyebrow="Teacher onboarding"
      title="Apply to teach at Sound of Muses"
      intro={<p>Teachers sign up with the <b>@{TEACHER_EMAIL_DOMAIN}</b> email the academy creates for them. Tell us about your training, and an admin will open your teacher account.</p>}
      aside={
        <ol className="steps">
          <li><b>Get your academy email</b><span>The academy creates a @{TEACHER_EMAIL_DOMAIN} address for you. Students can use any email, but teachers need this one.</span></li>
          <li><b>Apply</b><span>Create your login and share your background.</span></li>
          <li><b>Confirm your email</b><span>Open the link we send you.</span></li>
          <li><b>Admin review</b><span>We look at your training and a sample, and may get in touch.</span></li>
          <li><b>Start teaching</b><span>Once approved, your teacher space opens when you log in.</span></li>
        </ol>
      }
    >
      <AuthForm action={registerTeacher} submitLabel="Submit application" footer={<p className="muted">Already applied? <Link href="/login">Log in</Link> to see your status.</p>}>
        <div className="field-row">
          <div className="field"><label htmlFor="full_name">Full name</label><input id="full_name" name="full_name" autoComplete="name" required /></div>
          <div className="field"><label htmlFor="phone">Phone (optional)</label><input id="phone" name="phone" type="tel" autoComplete="tel" /></div>
        </div>
        <div className="field"><label htmlFor="email">Academy email</label><input id="email" name="email" type="email" autoComplete="email" placeholder={`name@${TEACHER_EMAIL_DOMAIN}`} required /><small>Must end in @{TEACHER_EMAIL_DOMAIN}.</small></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /><small>At least 8 characters.</small></div>
        <div className="field-row">
          <div className="field"><label htmlFor="specialisation">What you teach</label><input id="specialisation" name="specialisation" placeholder="Hindustani vocals, Kirana gharana" required /></div>
          <div className="field"><label htmlFor="experience_years">Years teaching</label><input id="experience_years" name="experience_years" type="number" min={0} max={80} inputMode="numeric" /></div>
        </div>
        <div className="field"><label htmlFor="about">Your training and teaching</label><textarea id="about" name="about" rows={4} placeholder="Your gurus, gharana, performances, and who you've taught" /></div>
        <div className="field"><label htmlFor="sample_url">Link to a sample performance or class (optional)</label><input id="sample_url" name="sample_url" type="url" placeholder="https://" /></div>
      </AuthForm>
    </AuthShell>
  );
}
