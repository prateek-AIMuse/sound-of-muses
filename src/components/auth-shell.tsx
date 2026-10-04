import type { ReactNode } from "react";
import { PortalHeader } from "@/components/portal-header";

export function AuthShell({ eyebrow, title, intro, children, aside }: { eyebrow: string; title: string; intro?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="portal">
      <PortalHeader />
      <main className="portal-wrap auth-grid">
        <section className="auth-card">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          {intro && <div className="lede">{intro}</div>}
          {children}
        </section>
        {aside && <aside className="auth-aside">{aside}</aside>}
      </main>
    </div>
  );
}
