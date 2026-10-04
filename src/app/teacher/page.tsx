import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PortalHeader } from "@/components/portal-header";

export const metadata: Metadata = { title: "Teacher space | Sound of Muses Academy" };

export default async function TeacherHome() {
  const profile = await requireRole("teacher", "/teacher");
  const supabase = await createClient();
  const { data: app } = await supabase.from("teacher_applications").select("*").eq("user_id", profile.id).maybeSingle();
  const status = profile.teacher_status ?? "pending";
  const firstName = profile.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="portal">
      <PortalHeader profile={profile} />
      <main className="portal-wrap stack-lg">
        <section className="hello">
          <p className="eyebrow">Teacher space</p>
          <h1>Namaste, {firstName}</h1>
        </section>

        {status === "pending" && (
          <section className="status-card">
            <span className="status-pill status-created">Under review</span>
            <h2>Your application is with our admin team</h2>
            <p className="lede">We review every teacher before their account opens. You&apos;ll be able to use your teacher space as soon as you&apos;re approved. There&apos;s nothing else you need to do for now.</p>
          </section>
        )}
        {status === "rejected" && (
          <section className="status-card">
            <span className="status-pill status-cancelled">Not approved</span>
            <h2>We can&apos;t onboard you right now</h2>
            {app?.review_note && <p className="lede">Note from the academy: {app.review_note}</p>}
            <p className="muted">If you think this is a mistake or your situation has changed, email info@soundofmusesacademy.com.</p>
          </section>
        )}
        {status === "approved" && (
          <section className="status-card">
            <span className="status-pill status-paid">Approved teacher</span>
            <h2>Welcome to the faculty</h2>
            <p className="lede">Your class schedule, assigned students and practice reviews will appear here as the portal grows. For now, the academy team will contact you about your first batch.</p>
          </section>
        )}

        {app && (
          <section className="stack">
            <h2>Your application</h2>
            <dl className="details">
              <dt>Teaches</dt><dd>{app.specialisation}</dd>
              {app.experience_years != null && (<><dt>Experience</dt><dd>{app.experience_years} years</dd></>)}
              {app.about && (<><dt>Background</dt><dd>{app.about}</dd></>)}
              {app.sample_url && (<><dt>Sample</dt><dd><a href={app.sample_url} target="_blank" rel="noreferrer">{app.sample_url}</a></dd></>)}
              <dt>Submitted</dt><dd>{new Date(app.submitted_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</dd>
            </dl>
          </section>
        )}
      </main>
    </div>
  );
}
