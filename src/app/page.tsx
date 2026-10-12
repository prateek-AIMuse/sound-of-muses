import Image from "next/image";
import Link from "next/link";
import "./landing/landing.css";
import { LandingClient } from "./landing/landing-client";

/* The public home page: founder hero, Shruti tanpura, founder story, raag clock, programmes,
   roadmap and contact. Photos of Himangi Vishwaroop are in public/images/founder.
   The interactive parts are wired up by LandingClient once the page is in the browser. */
export default function HomePage() {
  return (
    <div className="landing">
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#top"><b>Sound of Muses</b><span>Academy</span></a>
          <nav aria-label="Sections">
            <a href="#founder">Founder</a>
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
        <section className="hero-photo" aria-labelledby="hero-title">
          <div className="hero-media">
            <Image className="hero-img" src="/images/founder/hero-stage.webp" alt="Himangi Vishwaroop singing into a microphone on a stage lit in purple" fill priority sizes="100vw" />
            <div className="hero-shade" aria-hidden="true" />
          </div>
          <div className="hero-copy">
            <p className="eyebrow">Live 1:1 online classes · kids &amp; adults · worldwide</p>
            <h1 id="hero-title">Understand music. <em>Find your voice.</em></h1>
            <p className="hero-lede">Learn Hindustani classical, semi-classical, Bollywood, ghazals, bhajans and abhangs with award-winning vocalist and All India Radio artist Himangi Vishwaroop.</p>
            <div className="cta-row">
              <Link className="btn" href="/register">Book a free trial</Link>
              <a className="btn ghost on-dark" href="#programs">Explore courses</a>
            </div>
            <p className="hero-partner">Strategic partner <b>Radio Mirchi</b></p>
          </div>
        </section>

        <section id="riyaz">
          <div className="hero">
            <div className="copy">
              <p className="eyebrow">Shruti · try it now</p>
              <h2 className="riyaz-title">Every lesson starts by finding your <em>Sa</em>.</h2>
              <p className="deva" aria-hidden="true">सा रे ग म प ध नि सां</p>
              <p className="lede">Every riyaz begins by tuning in with the tanpura. Pick the key where your voice feels easy, press play and hum Sa with the drone. Our classes keep the old discipline of riyaz and listening, fit around your real schedule, and add AI practice tools that give feedback on pitch and shruti.</p>
              <div className="cta-row">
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

        <section id="founder" aria-labelledby="founder-title">
          <div className="founder-grid">
            <figure className="founder-photo">
              <Image src="/images/founder/portrait-green.webp" alt="Himangi Vishwaroop in a green dress, holding a microphone, among potted plants" width={900} height={1352} sizes="(max-width: 860px) 90vw, 420px" />
            </figure>
            <div className="founder-copy">
              <p className="eyebrow">Meet the founder</p>
              <h2 id="founder-title">Himangi Vishwaroop</h2>
              <p className="founder-role">Vocalist, composer and vocal coach · All India Radio artist</p>
              <p>Music has always been at the heart of Himangi&apos;s journey. She began learning Hindustani classical music as a child under her mother, Rucha Vishwaroop, and trained with the Shankar Mahadevan Academy from 2014, joining its faculty in 2018.</p>
              <p>She started out as an IT engineer before giving herself fully to teaching and performing. She has worked as an assistant to Marathi music director Shri Ashok Patki Ji and trained further under Shri Sanjay Vidyarthi Ji with T-Series.</p>
              <dl className="honours">
                <div><dt>CLEF Music Award</dt><dd>for her Marathi single <i>Mi Ek Ninavi Mavala</i></dd></div>
                <div><dt>Women Singer of the Year</dt><dd>2023</dd></div>
                <div><dt>All India Radio</dt><dd>award-winning artist</dd></div>
                <div><dt>Shankar Mahadevan Academy</dt><dd>faculty since 2018</dd></div>
              </dl>
              <blockquote>Every voice has a story waiting to be heard.</blockquote>
            </div>
          </div>

          <div className="gallery-head">
            <h3>On stage</h3>
            <p className="muted">Performances and recognition from Himangi&apos;s journey.</p>
          </div>
          <div className="gallery">
            <figure className="g-tall"><Image src="/images/founder/stage-harmonium.webp" alt="Himangi Vishwaroop singing on stage in a pink dupatta, with a harmonium player beside her" width={900} height={1350} sizes="(max-width: 720px) 45vw, 260px" /></figure>
            <figure className="g-tall"><Image src="/images/founder/stage-lehenga.webp" alt="Himangi Vishwaroop smiling on stage in a pink lehenga under green stage lights" width={853} height={1280} sizes="(max-width: 720px) 45vw, 260px" /></figure>
            <figure className="g-tall"><Image src="/images/founder/temple-saree.webp" alt="Himangi Vishwaroop in a blue silk saree beside carved stone pillars" width={719} height={1280} sizes="(max-width: 720px) 45vw, 260px" /></figure>
            <figure className="g-tall"><Image src="/images/founder/award-annual-global.webp" alt="Himangi Vishwaroop receiving a certificate on stage at an Annual Global awards event" width={900} height={1352} sizes="(max-width: 720px) 45vw, 260px" /></figure>
            <figure className="g-wide"><Image src="/images/founder/award-felicitation.webp" alt="Himangi Vishwaroop being felicitated with a gift on stage" width={1200} height={656} sizes="(max-width: 720px) 90vw, 530px" /></figure>
            <figure className="g-wide"><Image src="/images/founder/award-stage.webp" alt="Himangi Vishwaroop in a yellow silk saree receiving a certificate on stage as fellow musicians applaud" width={1200} height={674} sizes="(max-width: 720px) 90vw, 530px" /></figure>
          </div>

          <div className="why-block">
            <h3>Why Sound of Muses</h3>
            <ul className="why">
              <li>One-on-one and small-group classes built around your voice and goals</li>
              <li>Fundamentals first: vocal technique, musicality and riyaz discipline</li>
              <li>Performance opportunities that remove stage fear</li>
              <li>AI-assisted practice and progress tracking, with the warmth of a real guru</li>
            </ul>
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
            <h2>Five ways to begin</h2>
            <p className="lede">From a child&apos;s first song to a working professional&apos;s daily riyaz. Every programme is ₹5,000 or US$100 per 4 classes, depending on where you live.</p>
          </div>

          <div className="finder" id="finder">
            <h3>Not sure which one fits? Answer three questions.</h3>
            <div className="q">
              <span id="q0-label">Who is learning?</span>
              <div className="opts" role="group" aria-labelledby="q0-label">
                <button type="button" className="chip" data-q="0" data-v="kid" aria-pressed="false">A child, 6 to 12</button>
                <button type="button" className="chip" data-q="0" data-v="adult" aria-pressed="false">A teen or adult</button>
              </div>
            </div>
            <div className="q">
              <span id="q1-label">What draws you in?</span>
              <div className="opts" role="group" aria-labelledby="q1-label">
                <button type="button" className="chip" data-q="1" data-v="classical" aria-pressed="false">Raag and classical depth</button>
                <button type="button" className="chip" data-q="1" data-v="film" aria-pressed="false">Film and contemporary songs</button>
                <button type="button" className="chip" data-q="1" data-v="karaoke" aria-pressed="false">Singing popular songs with confidence</button>
                <button type="button" className="chip" data-q="1" data-v="both" aria-pressed="false">A bit of everything</button>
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
            <article className="program" data-p="karaoke">
              <span className="match-badge">Suggested for you</span>
              <p className="tag">Ages 7+ · 12 weeks · groups of 4–5</p>
              <h3>Karaoke Pro</h3>
              <p className="fit">Master the popular songs you love, and sing them with confidence.</p>
              <ul>
                <li>Songs chosen to suit your voice and range</li>
                <li>Breath, pitch and expression over a backing track</li>
                <li>Small group, so you get used to singing in front of others</li>
              </ul>
            </article>
            <article className="program" data-p="kids">
              <span className="match-badge">Suggested for you</span>
              <p className="tag">Ages 6–12 · 12 weeks · groups of 4–5</p>
              <h3>Kids Tune Factory</h3>
              <p className="fit">Fun, interactive singing that teaches the basics of music.</p>
              <ul>
                <li>Songs, games and rhythm activities</li>
                <li>Sa, sur and taal, explained for young learners</li>
                <li>A friendly small group to sing with</li>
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
                  <option>Karaoke Pro</option>
                  <option>Kids Tune Factory</option>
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
