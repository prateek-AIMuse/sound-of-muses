import Link from "next/link";
import { logOut } from "@/app/auth/actions";
import type { Profile } from "@/lib/auth";

const ROLE_LABEL = { student: "Student", teacher: "Teacher", admin: "Admin" } as const;

export function PortalHeader({ profile }: { profile?: Profile | null }) {
  return (
    <header className="portal-top">
      <div className="portal-wrap portal-top-row">
        <Link className="brand" href="/">
          <b>Sound of Muses</b><span>Academy</span>
        </Link>
        <nav className="portal-nav" aria-label="Account">
          {profile ? (
            <>
              <span className="role-pill">{ROLE_LABEL[profile.role]}</span>
              <form action={logOut}><button className="link-btn" type="submit">Log out</button></form>
            </>
          ) : (
            <>
              <Link href="/login">Log in</Link>
              <Link className="btn btn-small" href="/register">Join as a student</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
