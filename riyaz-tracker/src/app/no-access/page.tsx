import { Brand } from "@/components/brand";
import { getViewer } from "@/lib/auth";

export default async function NoAccess() {
  const v = await getViewer();
  return (
    <main className="auth">
      <div className="auth-card card stack">
        <Brand />
        <h1>No practice record yet</h1>
        <p className="muted">{v ? <>You&apos;re signed in as <b>{v.username}</b>, but this account isn&apos;t linked to a student on the academy&apos;s current roster.</> : "You're not signed in."} Ask your teacher to check your account.</p>
        <form action="/auth/signout" method="post"><button className="btn btn-ghost" type="submit">Sign out</button></form>
      </div>
    </main>
  );
}
