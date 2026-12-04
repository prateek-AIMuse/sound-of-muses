import type { Metadata } from "next";
import Link from "@/components/link";
import { Brand } from "@/components/brand";
import { TanpuraProvider } from "@/components/tanpura";
import { TanpuraStage } from "@/components/tanpura-stage";

export const metadata: Metadata = {
  title: "Tanpura | Riyaz Tracker",
  description: "A free tanpura for anyone's riyaz: the Sound of Muses Academy's own recordings in all twelve scales, looping seamlessly.",
};

/* A free, full-page tanpura. Open to everyone: no sign-in, nothing is recorded. */
export default function Tanpura() {
  return (
    <TanpuraProvider dock="none" publicMode>
      <div className="tanpura-page">
        <header className="home-bar">
          <div className="home-bar-inner">
            <Brand />
            <nav className="home-nav" aria-label="Main">
              <Link href="/#features">About the tracker</Link>
              <Link href="/#signin" className="btn btn-small btn-gold">Sign in</Link>
            </nav>
          </div>
        </header>
        <main className="tanpura-main">
          <div className="home-head" style={{ textAlign: "center", justifyItems: "center" }}>
            <p className="eyebrow">Free for everyone</p>
            <h1>Tanpura</h1>
            <p className="muted">Pick your Sa and press play. Keep this page open while you practise.</p>
          </div>
          <TanpuraStage />
          <p className="small muted" style={{ textAlign: "center" }}>
            Want to track your riyaz, earn stars and follow your teacher&apos;s exercises? <Link href="/signup">Create a student account</Link>.
          </p>
        </main>
      </div>
    </TanpuraProvider>
  );
}
