// app/page.tsx
"use client";

const navigation = [
  { label: "About", href: "#about" },
  { label: "Mission", href: "#mission" },
  { label: "Courses", href: "#courses" },
  { label: "Founder", href: "#founder" },
  { label: "Portal", href: "#portal" },
  { label: "Contact", href: "#contact" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Nav */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-full border border-amber-400/60 bg-gradient-to-br from-amber-400/80 to-rose-500/80 shadow-md shadow-amber-500/30" />
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-[0.18em] text-amber-300 uppercase">
                Sound of Muses
              </div>
              <div className="text-xs text-slate-300">
                Indian Music Academy
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm">
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-slate-200/80 hover:text-amber-200 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <a
            href="#contact"
            className="hidden md:inline-flex items-center rounded-full border border-amber-400/70 bg-amber-400/10 px-4 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 transition-colors"
          >
            Start your journey
          </a>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1">
        {/* Hero */}
        <section className="relative border-b border-slate-900 bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900">
          <div className="pointer-events-none absolute inset-0 opacity-60">
            <div className="absolute -top-32 -left-16 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
            <div className="absolute -bottom-32 -right-16 h-72 w-72 rounded-full bg-rose-500/10 blur-3xl" />
          </div>

          <div className="relative mx-auto flex max-w-6xl flex-col gap-12 px-4 py-16 md:flex-row md:items-center md:py-24">
            <div className="flex-1 space-y-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-amber-400/60 bg-slate-950/60 px-3 py-1 text-[11px] font-medium text-amber-100 shadow shadow-amber-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Tradition × Technology × Global Community
              </p>

              <h1 className="text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-50">
                Discover the{" "}
                <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-rose-300 bg-clip-text text-transparent">
                  true soul of Indian music
                </span>{" "}
                with a modern learning experience.
              </h1>

              <p className="max-w-xl text-sm md:text-base text-slate-300">
                Sound of Muses Academy is a global platform dedicated to helping
                students, professionals, and music lovers explore authentic
                Indian music—across cultures, gharanas, and genres—through
                structured learning and upcoming AI-powered practice tools.
              </p>

              <div className="flex flex-wrap gap-3">
                <a
                  href="#contact"
                  className="inline-flex items-center rounded-full bg-amber-400 px-5 py-2 text-xs md:text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/40 hover:bg-amber-300 transition-colors"
                >
                  Book a discovery call
                </a>
                <a
                  href="#courses"
                  className="inline-flex items-center rounded-full border border-slate-600 px-5 py-2 text-xs md:text-sm font-medium text-slate-100 hover:border-amber-300 hover:text-amber-100 transition-colors"
                >
                  View programs
                </a>
              </div>
            </div>

            <div className="flex-1">
              <div className="relative mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900/60 p-5 shadow-2xl shadow-slate-900/70">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">
                      Riyaz Session • Live + AI
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Tailored practice for your voice and schedule.
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold text-emerald-300">
                    Coming Soon
                  </span>
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>Alankars • Kharaj • Sargam</span>
                    <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-200">
                      Guided
                    </span>
                  </div>
                  <div className="h-20 rounded-xl border border-slate-800 bg-gradient-to-r from-amber-400/10 via-rose-500/10 to-emerald-400/10 p-2">
                    <div className="flex h-full items-center gap-1">
                      {Array.from({ length: 32 }).map((_, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-full bg-amber-300/50"
                          style={{
                            height: `${20 + (i % 8) * 6}px`,
                            opacity: 0.3 + ((i % 5) * 0.12),
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Soon, students will be able to practice vocally and receive
                    real-time feedback on pitch, shruti, and stability—powered
                    by intelligent tools built for Indian music.
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Designed for Hindustani & Bollywood vocals</span>
                  <span className="text-slate-500">Sound of Muses Academy</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About */}
        <section
          id="about"
          className="border-b border-slate-900 bg-slate-950 py-12 md:py-16"
        >
          <div className="mx-auto max-w-5xl px-4">
            <div className="grid gap-10 md:grid-cols-[1.4fr,1fr] md:items-start">
              <div>
                <h2 className="text-xl md:text-2xl font-semibold text-slate-50 mb-3">
                  About Sound of Muses Academy
                </h2>
                <p className="text-sm md:text-base text-slate-300 mb-4">
                  Sound of Muses Academy is built on a simple belief:{" "}
                  <span className="font-medium text-amber-200">
                    anyone, anywhere in the world, can experience the depth and
                    joy of Indian music
                  </span>{" "}
                  with the right guidance, structure, and tools.
                </p>
                <p className="text-sm md:text-base text-slate-300 mb-4">
                  We blend traditional teaching methods—rooted in riyaz,
                  discipline, and listening—with modern approaches that respect
                  your work, family, and study commitments. Whether you&apos;re
                  a beginner, a returning learner, or a performer looking to
                  refine your craft, we create a pathway that matches your pace.
                </p>
                <p className="text-sm md:text-base text-slate-300">
                  Over time, Sound of Muses Academy will evolve into a{" "}
                  <span className="font-medium text-amber-200">
                    multi-tenant, global music platform
                  </span>{" "}
                  where academies, teachers, and students can collaborate,
                  perform, and grow—powered by Indian music and augmented by AI.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                <h3 className="text-sm font-semibold text-slate-100 mb-3">
                  What you can expect
                </h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  <li>• Structured learning paths tailored to your level</li>
                  <li>• Focus on voice culture, pitching, and musicality</li>
                  <li>• Blend of classical roots and modern repertoire</li>
                  <li>• Respect for regional styles and musical diversity</li>
                  <li>• A safe, encouraging space to experiment and grow</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Mission */}
        <section
          id="mission"
          className="border-b border-slate-900 bg-slate-900/70 py-12 md:py-16"
        >
          <div className="mx-auto max-w-4xl px-4 text-center">
            <h2 className="text-xl md:text-2xl font-semibold text-slate-50 mb-4">
              Our Mission
            </h2>
            <p className="text-sm md:text-base text-slate-200 leading-relaxed">
              At Sound of Muses Academy, we envision a world where music is a
              universal language that brings people together. Our goal is to
              create a platform that allows people from all over the world to
              discover true Indian music from different cultures and genres.
            </p>
          </div>
        </section>

        {/* Courses */}
        <section
          id="courses"
          className="border-b border-slate-900 bg-slate-950 py-12 md:py-16"
        >
          <div className="mx-auto max-w-5xl px-4">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
              <div>
                <h2 className="text-xl md:text-2xl font-semibold text-slate-50">
                  Programs &amp; Learning Paths
                </h2>
                <p className="text-sm md:text-base text-slate-300 mt-2 max-w-xl">
                  We are starting with focused, high-impact programs and will
                  gradually expand into more genres, instruments, and
                  specializations.
                </p>
              </div>
              <p className="text-[11px] md:text-xs text-slate-400">
                *All programs are available online. Offline / hybrid batches
                will be announced soon.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <CourseCard
                title="Foundations of Hindustani Vocals"
                level="Beginner • 12 weeks"
                highlight="Perfect for those starting their Indian classical journey."
                points={[
                  "Voice culture, breathing, and basics of swaras",
                  "Intro to alankars, sargam, and simple bandish",
                  "Weekly live class + guided practice routines",
                ]}
              />
              <CourseCard
                title="Bollywood & Contemporary Vocals"
                level="Beginner–Intermediate • 10 weeks"
                highlight="For singers who want to sound polished on modern songs."
                points={[
                  "Song selection based on your vocal range",
                  "Expression, feel, and mic-friendly delivery",
                  "Practice tracks & performance tips",
                ]}
              />
              <CourseCard
                title="Riyaz for Working Professionals"
                level="All Levels • Ongoing"
                highlight="Designed for busy schedules without losing consistency."
                points={[
                  "Short, focused daily practice plans",
                  "Weekend check-ins & guided corrections",
                  "Future integration with AI-based pitch feedback",
                ]}
              />
            </div>
          </div>
        </section>

        {/* Founder */}
        <section
          id="founder"
          className="border-b border-slate-900 bg-slate-900/80 py-12 md:py-16"
        >
          <div className="mx-auto max-w-4xl px-4 grid gap-8 md:grid-cols-[1.1fr,1.2fr] md:items-center">
            <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-6">
              <div className="h-20 w-20 rounded-2xl border border-amber-400/60 bg-gradient-to-br from-amber-400/70 to-rose-500/80 shadow-lg shadow-amber-500/40 mb-4" />
              <h3 className="text-lg font-semibold text-slate-50 mb-1">
                Founder&apos;s Note
              </h3>
              <p className="text-sm text-slate-300 mb-3">
                Sound of Muses Academy is led by a technologist and music
                enthusiast who believes that the discipline of riyaz and the
                power of technology can meaningfully reshape how we learn
                music—especially Indian music.
              </p>
              <p className="text-sm text-slate-300">
                The academy will gradually bring together structured lessons,
                real-time feedback, and a global community of learners who treat
                music as both a serious craft and a lifelong companion.
              </p>
            </div>

            <div>
              <h2 className="text-xl md:text-2xl font-semibold text-slate-50 mb-3">
                Why Sound of Muses?
              </h2>
              <ul className="space-y-2 text-sm md:text-base text-slate-300">
                <li>• Deep respect for Indian musical traditions and gharanas</li>
                <li>• Practical, modern approach for today&apos;s lifestyles</li>
                <li>• Focus on fundamentals, not just song covers</li>
                <li>
                  • Roadmap towards AI-assisted vocal practice &amp; feedback
                </li>
                <li>
                  • Vision to become a hub for academies, teachers, and
                  performers globally
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Portal Coming Soon */}
        <section
          id="portal"
          className="border-b border-slate-900 bg-slate-950 py-12 md:py-16"
        >
          <div className="mx-auto max-w-5xl px-4 grid gap-8 md:grid-cols-[1.3fr,1fr] md:items-center">
            <div>
              <h2 className="text-xl md:text-2xl font-semibold text-slate-50 mb-3">
                Student &amp; Teacher Portal (Coming Soon)
              </h2>
              <p className="text-sm md:text-base text-slate-300 mb-3">
                Over the next phases, Sound of Muses Academy will evolve into a
                full-fledged digital platform with separate spaces for students,
                teachers, and partnering academies.
              </p>
              <p className="text-sm md:text-base text-slate-300 mb-3">
                From structured lesson plans and recordings to AI-powered vocal
                pitch correction, practice analytics, and performance
                preparation tools, the portal will help you stay consistent and
                inspired in your musical journey.
              </p>
              <p className="text-sm md:text-base text-slate-300">
                If you&apos;re a{" "}
                <span className="font-medium text-amber-200">
                  music teacher or academy owner
                </span>
                , we&apos;d love to hear from you as we shape the multi-tenant
                platform.
              </p>
            </div>

            <div className="rounded-3xl border border-amber-400/40 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-5 shadow-xl shadow-amber-500/20">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-200 mb-2">
                Early Interest
              </p>
              <p className="text-sm text-slate-100 mb-4">
                Are you interested in being an early student, mentor, or partner
                academy?
              </p>
              <p className="text-xs text-slate-200 mb-4">
                Share your details through the contact form below and mention
                &quot;Portal Interest&quot; in your message. We&apos;ll reach
                out as we open our first private beta cohorts.
              </p>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section
          id="contact"
          className="border-b border-slate-900 bg-slate-900 py-12 md:py-16"
        >
          <div className="mx-auto max-w-5xl px-4 grid gap-10 md:grid-cols-[1.1fr,1fr]">
            <div>
              <h2 className="text-xl md:text-2xl font-semibold text-slate-50 mb-3">
                Get in touch
              </h2>
              <p className="text-sm md:text-base text-slate-300 mb-4">
                If you&apos;d like to explore classes, collaborate, or learn
                more about the upcoming platform, share a few details and we&apos;ll
                get back to you.
              </p>
              <p className="text-sm text-slate-300 mb-2">
                📧 Email:{" "}
                <a
                  href="mailto:info@soundofmusesacademy.com"
                  className="text-amber-200 hover:text-amber-100 underline decoration-amber-400/60"
                >
                  info@soundofmusesacademy.com
                </a>
              </p>
              <p className="text-sm text-slate-300 mb-6">
                📷 Instagram &amp; social links can be added here once ready.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5">
              <form
                className="space-y-4 text-sm"
                onSubmit={(e) => e.preventDefault()}
              >
                <div>
                  <label className="mb-1 block text-slate-200 text-xs">
                    Name
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                    placeholder="Your full name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-200 text-xs">
                    Email
                  </label>
                  <input
                    type="email"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-200 text-xs">
                    What are you interested in?
                  </label>
                  <select className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-amber-300 focus:outline-none">
                    <option>Foundation Hindustani Vocals</option>
                    <option>Bollywood &amp; Contemporary Vocals</option>
                    <option>Riyaz for Working Professionals</option>
                    <option>Teacher / Academy Partnership</option>
                    <option>Upcoming AI-powered Portal</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-200 text-xs">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                    placeholder="Tell us a bit about your musical journey or what you’re looking for..."
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow shadow-amber-500/40 hover:bg-amber-300 transition-colors"
                >
                  Submit (demo only – hook to your backend or form tool)
                </button>
                <p className="text-[10px] text-slate-500">
                  This form is currently a visual placeholder. You can connect
                  it to your own backend, Formspree, or any form service.
                </p>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 py-4 border-t border-slate-900">
        <div className="mx-auto max-w-5xl px-4 flex flex-col md:flex-row items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            © {new Date().getFullYear()} Sound of Muses Academy. All rights
            reserved.
          </p>
          <p className="text-[11px] text-slate-500">
            Built for a world where music is a universal language.
          </p>
        </div>
      </footer>
    </div>
  );
}

type CourseCardProps = {
  title: string;
  level: string;
  highlight: string;
  points: string[];
};

function CourseCard({ title, level, highlight, points }: CourseCardProps) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm shadow-slate-950/40">
      <h3 className="text-sm font-semibold text-slate-50 mb-1">{title}</h3>
      <p className="text-[11px] text-amber-200 mb-2">{level}</p>
      <p className="text-xs text-slate-300 mb-3">{highlight}</p>
      <ul className="mb-4 space-y-1.5 text-xs text-slate-300">
        {points.map((point) => (
          <li key={point}>• {point}</li>
        ))}
      </ul>
      <span className="mt-auto inline-flex w-fit rounded-full border border-slate-700 px-3 py-1 text-[10px] text-slate-300">
        Limited founding batches
      </span>
    </div>
  );
}

