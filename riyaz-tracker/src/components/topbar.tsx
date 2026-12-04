"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { Brand } from "./brand";

export function Topbar({ links, home }: { links: { href: string; label: string }[]; home: string }) {
  const path = usePathname();
  const current = links.filter((l) => path === l.href || path.startsWith(l.href + "/")).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand href={home} />
        <nav className="nav" aria-label="Main">
          {links.map((l) => <Link key={l.href} href={l.href} aria-current={current === l.href ? "page" : undefined}>{l.label}</Link>)}
          <Link href="/account" aria-current={path === "/account" ? "page" : undefined}>Account</Link>
          <form action="/auth/signout" method="post"><button type="submit">Sign out</button></form>
        </nav>
      </div>
    </header>
  );
}
