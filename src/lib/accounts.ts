/* Who may hold which kind of account.
   - Students: any email address (Gmail, Outlook, iCloud, …).
   - Teachers: only addresses on the academy's own domain, which the academy creates for them.
   - Admins: emails listed in ADMIN_EMAILS become admins when they log in. */

export const TEACHER_EMAIL_DOMAIN = (process.env.NEXT_PUBLIC_TEACHER_EMAIL_DOMAIN || "soundofmusesacademy.com").toLowerCase();

export const isTeacherEmail = (email: string) => email.toLowerCase().endsWith(`@${TEACHER_EMAIL_DOMAIN}`);

/* Server only: comma-separated list in the ADMIN_EMAILS secret */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}
