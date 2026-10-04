import Link from "next/link";
import "./landing/landing.css";
import { LandingClient } from "./landing/landing-client";

/* The public home page: Shruti tanpura, raag clock, programmes, roadmap and contact.
   The interactive parts are wired up by LandingClient once the page is in the browser. */
export default function HomePage() {
  return (
    <div className="landing">
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#top"><b>Sound of Muses</b><span>Academy</span></a>
          <nav aria-label="Sections">
            <a href="#clock">Raag clock</a>
            <a href="#programs">Programmes</a>
            <a href="#road">Road ahead</a>
            <a href="#contact">Contact</a>
            <Link href="/register/teacher">Teach with us</Link>
          </nav>
          <div className="top-actions"><Link className="login-link" href="/login">Log in</Link><Link className="btn small" href="/register">Join as a student</Link></div>
        </div>
      </header>

      <main className="wrap" id="top">
        <section>
          <div className="hero">
            <div className="copy">
              <p className="eyebrow">Indian music academy · online, worldwide</p>
              <h1>Every lesson starts by finding your <em>Sa</em>.</h1>
              <p className="deva" aria-hidden="true">सा रे ग म प ध नि सां</p>
              <p className="lede">Sound of Muses Academy teaches Hindustani and contemporary Indian vocals to students, working professionals and music lovers anywhere in the world. We keep the old discipline of riyaz and listening, fit it around your real schedule, and are building AI practice tools that give feedback on pitch and shruti.</p>
              <div className="cta-row">
                <a className="btn" href="#programs">Find your programme</a>
                <a className="btn ghost" href="#clock">Explore the raag clock</a>
              </div>
            </div>

            <div className="tanpura" id="shruti" aria-label="Shruti tanpura for riyaz">
              <div className="shruti-head">
                <div>
                  <p className="label">Shruti · Tanpura for riyaz</p>
                  <h3>Tune in before you sing</h3>
                </div>
                <div className="sa-read" aria-live="polite"><span className="sa-dv">सा</span> <span id="sa-name">Kali 1 · C♯</span></div>
              </div>

              <div className="strings" aria-hidden="true">
                <div className="string" data-s="0"></div>
                <div className="string thin" data-s="1"></div>
                <div className="string thin" data-s="2"></div>
                <div className="string" data-s="3"></div>
              </div>
              <div className="string-names" aria-hidden="true">
                <div>प<small>mandra Pa</small></div>
                <div>सा<small>Sa</small></div>
                <div>सा<small>Sa</small></div>
                <div>सा<small>kharaj Sa</small></div>
              </div>

              <div>
                <p className="ctl-label" id="kb-label">Choose your Sa</p>
                <div className="kb" id="kb" role="group" aria-labelledby="kb-label"></div>
              </div>

              <div className="transport">
                <button className="play" id="drone" type="button" aria-pressed="false" aria-label="Play tanpura">
                  <svg className="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>
                  <svg className="i-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>
                </button>
                <div className="sliders">
                  <label className="slider" htmlFor="vol"><span>Volume</span><input id="vol" type="range" min="0" max="100" defaultValue={80} /></label>
                  <label className="slider" htmlFor="cents"><span>Fine tune <output id="cents-out">0 ¢</output></span><input id="cents" type="range" min="-50" max="50" step="1" defaultValue={0} /></label>
                </div>
              </div>

              <div className="timer">
                <div className="timer-chips" role="group" aria-label="Riyaz timer">
                  <button type="button" className="tchip" data-min="0" aria-pressed="true">Open</button>
                  <button type="button" className="tchip" data-min="10" aria-pressed="false">10 min</button>
                  <button type="button" className="tchip" data-min="20" aria-pressed="false">20 min</button>
                  <button type="button" className="tchip" data-min="30" aria-pressed="false">30 min</button>
                </div>
                <span className="clock-read" id="riyaz-time">00:00</span>
              </div>

              <p className="note" id="sound-status" aria-live="polite"></p>
              <p className="note">Pick the key where your voice feels easy, then hum Sa with the drone. Most male voices sit near Safed 1 to Kali 2, most female voices near Safed 4 to Safed 5. Use fine tune to match a harmonium or another instrument.</p>
            </div>
          </div>
        </section>

        <section id="clock">
          <div className="sec-head">
            <p className="eyebrow">The raag clock</p>
            <h2>What would you sing right now?</h2>
            <p className="lede">Hindustani tradition divides the day into eight prahars of three hours, and each raag belongs to its own time. The needle shows your local time. Tap any prahar, pick a raag, and hear its aaroh over the drone.</p>
          </div>
          <div className="clock-grid">
            <div className="clock-box"><svg id="clock-svg" viewBox="-170 -170 340 340" role="img" aria-label="Raag clock with eight prahars"></svg></div>
            <div className="prahar-info">
              <div>
                <p className="when" id="prahar-when"></p>
                <h3 id="prahar-name" style={{ fontSize: "var(--step-2)" }}></h3>
              </div>
              <div className="raag-list" id="raag-list" role="group" aria-label="Raags for this prahar"></div>
              <div className="raag-card">
                <div className="meta" id="raag-meta"></div>
                <div className="aaroh" id="raag-aaroh"></div>
                <div className="keys" id="keys"></div>
                <p className="key-legend">Underlined swaras are komal (flat). The tick above Ma marks tivra (sharp). Dim keys are not used in this raag. Tap any key to hear it.</p>
                <div className="cta-row">
                  <button className="btn small" id="play-aaroh" type="button">Play aaroh</button>
                </div>
                <p className="status" id="note-status" aria-live="polite"></p>
              </div>
            </div>
          </div>
        </section>

        <section id="programs">
          <div className="sec-head">
            <p className="eyebrow">Programmes</p>
            <h2>Three ways to begin</h2>
            <p className="lede">We are starting with a few focused programmes and will add more genres, instruments and specialisations over time.</p>
          </div>

          <div className="finder" id="finder">
            <h3>Not sure which one fits? Answer two questions.</h3>
            <div className="q">
              <span id="q1-label">What draws you in?</span>
              <div className="opts" role="group" aria-labelledby="q1-label">
                <button type="button" className="chip" data-q="1" data-v="classical" aria-pressed="false">Raag and classical depth</button>
                <button type="button" className="chip" data-q="1" data-v="film" aria-pressed="false">Film and contemporary songs</button>
                <button type="button" className="chip" data-q="1" data-v="both" aria-pressed="false">A bit of both</button>
              </div>
            </div>
            <div className="q">
              <span id="q2-label">How much time can you give each week?</span>
              <div className="opts" role="group" aria-labelledby="q2-label">
                <button type="button" className="chip" data-q="2" data-v="little" aria-pressed="false">15 minutes a day, if I&apos;m lucky</button>
                <button type="button" className="chip" data-q="2" data-v="steady" aria-pressed="false">A class plus regular riyaz</button>
              </div>
            </div>
            <p className="result" id="finder-result" aria-live="polite">Pick an answer to each question and we&apos;ll mark a programme.</p>
          </div>

          <div className="programs">
            <article className="program" data-p="hindustani">
              <span className="match-badge">Suggested for you</span>
              <p className="tag">Beginner · 12 weeks</p>
              <h3>Foundations of Hindustani Vocals</h3>
              <p className="fit">For anyone starting their Indian classical journey.</p>
              <ul>
                <li>Voice culture, breathing and the basics of swaras</li>
                <li>Alankars, sargam and your first bandish</li>
                <li>Weekly live class with guided practice routines</li>
              </ul>
            </article>
            <article className="program" data-p="bollywood">
              <span className="match-badge">Suggested for you</span>
              <p className="tag">Beginner to intermediate · 10 weeks</p>
              <h3>Bollywood &amp; Contemporary Vocals</h3>
              <p className="fit">For singers who want modern songs to sound polished.</p>
              <ul>
                <li>Song selection matched to your vocal range</li>
                <li>Expression, feel and mic-friendly delivery</li>
                <li>Practice tracks and performance tips</li>
              </ul>
            </article>
            <article className="program" data-p="riyaz">
              <span className="match-badge">Suggested for you</span>
              <p className="tag">All levels · ongoing</p>
              <h3>Riyaz for Working Professionals</h3>
              <p className="fit">For busy schedules that still want steady progress.</p>
              <ul>
                <li>Short, focused daily practice plans</li>
                <li>Weekend check-ins and guided corrections</li>
                <li>First in line for AI pitch feedback</li>
              </ul>
            </article>
          </div>
          <p className="fine">All programmes run online. Offline and hybrid batches will be announced later. Founding batches are kept small. <Link href="/register">Register as a student</Link> to see fees in your currency and pay online.</p>
        </section>

        <section id="road">
          <div className="sec-head">
            <p className="eyebrow">The road ahead</p>
            <h2>From a classroom to a global platform</h2>
            <p className="lede">The academy is growing in stages. Each one builds on the last.</p>
          </div>
          <ol className="road">
            <li><span className="state now">Now</span><div><h3>Founding online batches</h3><p>Live classes in Hindustani vocals, contemporary vocals and professional riyaz, with small groups and personal correction.</p></div></li>
            <li><span className="state">Next</span><div><h3>Hybrid and offline batches</h3><p>In-person sessions alongside online classes, for students who learn best in the room.</p></div></li>
            <li><span className="state">Building</span><div><h3>AI-assisted riyaz</h3><p>Sing into the practice tool and see real-time feedback on pitch, shruti and stability, tuned for Indian music rather than Western scales.</p></div></li>
            <li><span className="state">Planned</span><div><h3>Student and teacher portal</h3><p>Lesson plans, recordings, practice analytics and performance preparation in one place for students and their teachers.</p></div></li>
            <li><span className="state">Vision</span><div><h3>A home for academies everywhere</h3><p>A shared platform where academies, teachers and performers run their own spaces and collaborate across borders.</p></div></li>
          </ol>
        </section>

        <section id="founder">
          <div className="founder">
            <div style={{ display: "grid", gap: 18, minWidth: 0 }}>
              <p className="eyebrow">From the founder</p>
              <blockquote>The discipline of riyaz and the power of technology can change how the world learns Indian music.</blockquote>
              <p className="lede">The academy is led by a technologist and lifelong music learner who wants structured lessons, honest feedback and a global community to sit together, for people who treat music as both a serious craft and a lifelong companion.</p>
            </div>
            <div style={{ display: "grid", gap: 14, alignContent: "start", minWidth: 0 }}>
              <h3>Why Sound of Muses</h3>
              <ul className="why">
                <li>Deep respect for Indian traditions, gharanas and regional styles</li>
                <li>A practical approach that fits work, study and family</li>
                <li>Fundamentals first, not only song covers</li>
                <li>AI-assisted practice and feedback on the roadmap</li>
                <li>A safe, encouraging space to experiment and grow</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="contact">
          <div className="contact">
            <div className="copy">
              <p className="eyebrow">Get in touch</p>
              <h2>Tell us where you are in your music</h2>
              <p className="lede">Interested in a class, the upcoming portal, or partnering as a teacher or academy? Fill in the slip and we&apos;ll turn it into an email you can send us.</p>
              <div className="mail"><code id="mail-addr">info@soundofmusesacademy.com</code><button className="btn ghost small" type="button" id="copy-mail">Copy address</button></div>
            </div>
            <form id="interest" noValidate>
              <div className="two">
                <div className="field"><label htmlFor="f-name">Name</label><input id="f-name" type="text" autoComplete="name" placeholder="Your name" required /></div>
                <div className="field"><label htmlFor="f-where">City or time zone</label><input id="f-where" type="text" placeholder="e.g. Toronto, GMT+5:30" /></div>
              </div>
              <div className="field"><label htmlFor="f-interest">I&apos;m interested in</label>
                <select id="f-interest">
                  <option>Foundations of Hindustani Vocals</option>
                  <option>Bollywood &amp; Contemporary Vocals</option>
                  <option>Riyaz for Working Professionals</option>
                  <option>Teacher or academy partnership</option>
                  <option>Early access to the AI practice portal</option>
                  <option>Something else</option>
                </select>
              </div>
              <div className="field"><label htmlFor="f-msg">Your musical journey so far</label><textarea id="f-msg" rows={4} placeholder="What you've learned, what you love to sing, what you'd like to work on" /></div>
              <button className="btn" type="submit">Prepare my email</button>
              <p className="status" id="form-status">Nothing is sent from this page. You&apos;ll get a ready-to-send message to copy into your own email.</p>
              <div className="draft" id="draft" hidden>
                <pre id="draft-text" />
                <div className="cta-row"><button className="btn small" type="button" id="copy-draft">Copy message</button></div>
              </div>
            </form>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <span>© {new Date().getFullYear()} Sound of Muses Academy</span>
          <span>Built for a world where music is a universal language.</span>
        </div>
      </footer>
      <LandingClient />
    </div>
  );
}
