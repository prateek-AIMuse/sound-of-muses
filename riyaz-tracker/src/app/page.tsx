import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { TanpuraProvider } from "@/components/tanpura";
import { TanpuraStage } from "@/components/tanpura-stage";
import { getViewer } from "@/lib/auth";
import { CATEGORIES, CATEGORY_LABEL, exercisesIn } from "@/lib/categories";
import { supabaseConfigured } from "@/lib/env";
import { signIn } from "./auth/actions";

export const metadata: Metadata = {
  title: "Riyaz Tracker | Sound of Muses Academy",
  description: "Make riyaz a daily habit: a live practice timer, the academy's tanpura, exercises set by your teacher, goals, weekly stars and friendly leaderboards. The tanpura is free for everyone.",
};

type Params = { as?: string; error?: string; username?: string; next?: string };

const FEATURES = [
  { icon: "⏱️", title: "Live riyaz timer", text: "Start, pause and switch exercises as you go. Time is counted from the clock, so it is exact, and it survives a refresh." },
  { icon: "🪕", title: "The academy's tanpura", text: "Real tanpura recordings in all twelve scales, looping seamlessly while you practise on any page." },
  { icon: "🎯", title: "Exercises from your teacher", text: "Your teacher chooses what you practise, from Om Riyaaz to Taan with Tabla, so every session has a purpose." },
  { icon: "⭐", title: "Weekly stars", text: "Up to three stars a week: for showing up, for enough days, and for enough minutes." },
  { icon: "🏆", title: "Goals and leaderboards", text: "Teachers set goals like 15 minutes a day. Friendly boards within each batch reward warm-ups, swara practice, consistency and variety." },
  { icon: "📊", title: "Teachers see everything", text: "Who practised, how long, on what, week by week, with exports. No more guessing how the week went." },
];

const BOARDS = [
  ["🔥", "Warm-up Champion", "Most minutes of warm-up"],
  ["🎼", "Swara Sadhak", "Most swara practice"],
  ["📅", "Nitya Riyazi", "Most days in a row"],
  ["🌈", "Sarvagun", "Widest variety of exercises"],
  ["🌅", "Early Riser", "Riyaz before 7 am"],
  ["🚀", "Rising Star", "Biggest jump on last week"],
];

/* The front door: what the tracker is, a free tanpura for anyone, and student and teacher sign-in.
   Signed-in visitors go straight to their own pages. */
export default async function Landing({ searchParams }: { searchParams: Promise<Params> }) {
  const { as, error, username = "", next = "" } = await searchParams;
  const v = await getViewer();
  if (v) redirect(v.mustChangePassword ? "/account?first=1" : next.startsWith("/") && !next.startsWith("//") ? next : v.isAdmin ? "/admin" : "/student");
  const signInFirst = !!(next || error);

  const signInSection = (
    <section className="home-section" id="signin" aria-labelledby="signin-title">
      <div className="home-head">
        <p className="eyebrow">Sign in</p>
        <h2 id="signin-title">{next ? "Sign in to continue" : "Welcome back"}</h2>
      </div>
      {!supabaseConfigured() && <p className="notice notice-error">Sign-in isn&apos;t set up yet: the Supabase keys are missing.</p>}
      <div className="landing-grid">
        <section className="card stack" id="student" aria-labelledby="student-title">
          <div className="stack-sm">
            <p className="eyebrow">Students</p>
            <h3 id="student-title">Student sign in</h3>
          </div>
          {error && as !== "teacher" && <p className="notice notice-error" role="alert">{error}</p>}
          <SignInForm as="student" username={as !== "teacher" ? username : ""} next={next} />
          <p className="small muted">Forgot your password? Ask your teacher to reset it.</p>
          <div className="landing-new">
            <span>New to the academy&apos;s tracker?</span>
            <Link className="btn btn-gold btn-block" href="/signup">Create a student account</Link>
          </div>
        </section>
        <section className="card stack" id="teacher" aria-labelledby="teacher-title">
          <div className="stack-sm">
            <p className="eyebrow">Teachers</p>
            <h3 id="teacher-title">Teacher sign in</h3>
          </div>
          {error && as === "teacher" && <p className="notice notice-error" role="alert">{error}</p>}
          <SignInForm as="teacher" username={as === "teacher" ? username : ""} next={next} />
          <p className="small muted">Teachers see every student&apos;s practice, manage the roster, practice plans and goals. Teacher accounts are added by another teacher.</p>
        </section>
      </div>
    </section>
  );

  return (
    <TanpuraProvider dock="when-playing" publicMode>
      <div className="home has-dock">
        <header className="home-bar">
          <div className="home-bar-inner">
            <Brand />
            <nav className="home-nav" aria-label="Main">
              <a href="#tanpura">Tanpura</a>
              <a href="#features">Features</a>
              <a href="#signin" className="btn btn-small btn-gold">Sign in</a>
            </nav>
          </div>
        </header>

        <main>
          <section className="hero">
            <div className="hero-inner">
              <div className="hero-copy">
                <p className="eyebrow">Sound of Muses Academy</p>
                <h1>Make riyaz a daily habit.</h1>
                <p className="hero-lead">Time every practice, sing with the academy&apos;s tanpura, follow the exercises your teacher sets, and earn stars and badges as you grow.</p>
                <div className="hero-ctas">
                  <Link className="btn btn-xl btn-gold" href="/signup">Create a student account</Link>
                  <a className="btn btn-xl btn-ghost-light" href="#signin">Sign in</a>
                </div>
                <a className="hero-free" href="#tanpura">🪕 Just need a tanpura? It&apos;s free for everyone, no account needed →</a>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="mock mock-timer">
                  <span className="mock-k">Now practising · Warmup</span>
                  <b className="mock-name">Om Riyaaz</b>
                  <span className="mock-clock num">12:40</span>
                </div>
                <div className="mock mock-week">
                  <span className="mock-k">This week</span>
                  <span className="mock-stars"><span>★</span><span>★</span><span className="off">★</span></span>
                  <span className="mock-days">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <i key={i} className={i < 4 && i !== 2 ? "on" : ""}>{d}</i>)}</span>
                </div>
                <div className="mock mock-badge"><span>🔥</span><b>Warm-up Champion</b><small>1st this week</small></div>
              </div>
            </div>
          </section>

          {signInFirst && signInSection}

          <section className="home-section" id="tanpura" aria-labelledby="tanpura-title">
            <div className="home-head">
              <p className="eyebrow">Free for everyone</p>
              <h2 id="tanpura-title">A tanpura for your riyaz</h2>
              <p className="muted">The academy&apos;s own tanpura recordings in all twelve scales. Pick your Sa, press play and practise. No account needed, and it keeps playing as you scroll. Want it full screen? Open the <Link href="/tanpura">tanpura page</Link>.</p>
            </div>
            <TanpuraStage />
            <ul className="tips">
              <li><b>Finding your Sa:</b> men often sing around C to D, women around G to A♯. Choose the one where your lower and upper Sa both feel easy.</li>
              <li><b>Headphones help:</b> you hear the drone clearly without it masking your own voice.</li>
              <li><b>On a phone:</b> turn off silent mode, and keep the screen on for long sessions.</li>
            </ul>
          </section>

          <section className="home-section" id="features" aria-labelledby="features-title">
            <div className="home-head">
              <p className="eyebrow">What it does</p>
              <h2 id="features-title">Everything for regular, purposeful practice</h2>
            </div>
            <div className="features">
              {FEATURES.map((f) => (
                <article key={f.title} className="feature">
                  <span className="feature-icon" aria-hidden="true">{f.icon}</span>
                  <h3>{f.title}</h3>
                  <p className="muted">{f.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="home-section" aria-labelledby="path-title">
            <div className="home-head">
              <p className="eyebrow">The riyaz path</p>
              <h2 id="path-title">Five parts of a complete riyaz</h2>
              <p className="muted">Each student sees only the exercises their teacher has assigned for their level.</p>
            </div>
            <div className="path">
              {CATEGORIES.map((c, i) => (
                <article key={c} className="path-step" style={{ "--c": `var(--cat-${c})` } as React.CSSProperties}>
                  <span className="path-n">{i + 1}</span>
                  <h3>{CATEGORY_LABEL[c]}</h3>
                  <ul>{exercisesIn(c).map((e) => <li key={e.id}>{e.label}</li>)}</ul>
                </article>
              ))}
            </div>
          </section>

          <section className="home-section home-band" aria-labelledby="levels-title">
            <div className="home-head">
              <p className="eyebrow">Grow together</p>
              <h2 id="levels-title">Levels, goals and friendly competition</h2>
              <p>Students practise in Beginner, Intermediate or Advanced batches and compete only with their own batch, week by week and month by month. Teachers set goals for a batch, and personal goals for Advanced students.</p>
            </div>
            <div className="levels">
              {[["Beginner", "Warm-ups, 7 Notes, Alankars and your first Sthayi"], ["Intermediate", "Antara, Swar Vistar, taans and song dynamics"], ["Advanced", "Every exercise, Taan with Tabla, and personal goals"]].map(([l, t], i) => (
                <div key={l} className="level-step"><span className="level-n">{"I".repeat(i + 1)}</span><b>{l}</b><span>{t}</span></div>
              ))}
            </div>
            <div className="board-chips">
              {BOARDS.map(([icon, title, what]) => <div key={title} className="board-chip"><span aria-hidden="true">{icon}</span><b>{title}</b><small>{what}</small></div>)}
            </div>
          </section>

          <section className="home-section" aria-labelledby="how-title">
            <div className="home-head">
              <p className="eyebrow">How it works</p>
              <h2 id="how-title">Three steps a day</h2>
            </div>
            <ol className="steps">
              <li><b>Sit down and press Start Riyaz</b><span>Turn on the tanpura and pick the exercise you&apos;re on. The timer follows you.</span></li>
              <li><b>Switch as you go</b><span>From Om Riyaaz to Alankars to your bandish: time goes to whatever you&apos;re practising.</span></li>
              <li><b>Finish and see your week</b><span>Stars, streaks, goals and your place on the boards update straight away.</span></li>
            </ol>
          </section>

          {!signInFirst && signInSection}
        </main>

        <footer className="home-foot">
          <Brand />
          <span className="muted small">Riyaz Tracker by Sound of Muses Academy · <Link href="/tanpura">Tanpura</Link> · <Link href="/signup">Create an account</Link></span>
        </footer>
      </div>
    </TanpuraProvider>
  );
}

function SignInForm({ as, username, next }: { as: "student" | "teacher"; username: string; next: string }) {
  return (
    <form action={signIn} className="stack">
      <input type="hidden" name="as" value={as} />
      {next && <input type="hidden" name="next" value={next} />}
      <div className="field">
        <label htmlFor={`${as}-username`}>Username</label>
        <input id={`${as}-username`} name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={username} required />
      </div>
      <div className="field">
        <label htmlFor={`${as}-password`}>Password</label>
        <input id={`${as}-password`} name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className={`btn btn-block${as === "teacher" ? " btn-ghost" : ""}`} type="submit">{as === "teacher" ? "Sign in as a teacher" : "Sign in"}</button>
    </form>
  );
}
