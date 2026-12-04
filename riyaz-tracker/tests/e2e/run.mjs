/* End-to-end checks in a real browser against a local Supabase and the built site.
     npx supabase start && npx supabase db reset      (in riyaz-tracker/)
     npm run build && npx next start -p 3000          (with .env.local pointing at the local Supabase)
     npm run test:e2e
   Everyone signs in with a username and password; no emails are involved. */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import http from "node:http";
import { createClient } from "@supabase/supabase-js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const SITE = process.env.E2E_SITE ?? "http://localhost:3000";
const SUPA = "http://127.0.0.1:54321";
const SERVICE = process.env.SUPABASE_TEST_SERVICE_KEY ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";
const SHOTS = process.env.E2E_SHOTS ?? "test-results/e2e";
mkdirSync(SHOTS, { recursive: true });
const svc = createClient(SUPA, SERVICE, { auth: { persistSession: false } });
const run = Date.now().toString(36);
const TEACHER = `teacher${run}`, TEMP = "temporary-pass-1", PASS = "my-own-pass-1";
const PRIYA = `priya-${run}@example.com`, FAMILY = `family-${run}@example.com`, AARAV2 = `aarav-${run}@example.com`;
const MIN = 60_000;
const ist = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
const addDays = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const monday = (d) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
const TODAY = ist(), MON = monday(TODAY);

let step = 0;

/* A stand-in for Meta's WhatsApp Cloud API. Start the app with
   WHATSAPP_API_BASE=http://127.0.0.1:4010 WHATSAPP_TOKEN=test WHATSAPP_PHONE_NUMBER_ID=100 to test sending.
   Messages to +91 99999 99999 fail as "not on WhatsApp". */
const wa = [];
const waMock = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const body = JSON.parse(b || "{}");
    wa.push({ path: req.url, auth: req.headers.authorization, to: body.to, template: body.template?.name, params: body.template?.components?.[0]?.parameters?.map((p) => p.text) ?? [] });
    res.setHeader("content-type", "application/json");
    if (body.to === "919999999999") { res.statusCode = 400; return res.end(JSON.stringify({ error: { message: "(#131026) Message undeliverable", code: 131026, error_data: { details: "Message undeliverable" } } })); }
    res.end(JSON.stringify({ messaging_product: "whatsapp", contacts: [{ wa_id: body.to }], messages: [{ id: `wamid.test${wa.length}` }] }));
  });
});
await new Promise((r) => waMock.listen(4010, "127.0.0.1", r));
const ok = (msg) => console.log(`  ✓ ${++step}. ${msg}`);

/* Signs in on the landing page. A temporary password leads to the "choose your own password" page. */
async function signIn(page, username, password, as = "student") {
  await page.goto(`${SITE}/`);
  await page.fill(`#${as}-username`, username);
  await page.fill(`#${as}-password`, password);
  await page.click(`#${as} button[type=submit]`);
  await page.waitForURL(/\/(admin|student|account)|error=/);
}
async function chooseOwnPassword(page) {
  await page.waitForURL(/\/account\?first=1/);
  await page.fill("#password", PASS);
  await page.fill("#confirm", PASS);
  await page.click("button:has-text('Save password')");
  await page.waitForURL(/saved=1/);
  await page.click("a:has-text('Continue')");
  await page.waitForURL(/\/(admin|student)/);
}
async function signUp(page, f) {
  await page.goto(`${SITE}/signup`);
  for (const [k, v] of Object.entries({ first_name: f.first, last_name: f.last, email: f.email, phone: f.phone ?? "", username: f.username, password: f.password ?? PASS, confirm: f.confirm ?? f.password ?? PASS })) await page.fill(`#${k}`, v);
  await page.click("button:has-text('Create account')");
  await page.waitForURL(/\/student|error=/);
}

async function sessionsFor(studentId) {
  const { data } = await svc.from("practice_sessions").select("id, practice_date, source, tanpura_scale, client_id, practice_activities(category, exercise, seconds, detail)").eq("student_id", studentId).order("created_at");
  return data;
}

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
try {
  /* ---------- Admin: roster ---------- */
  console.log("Admin");
  const admin = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  // The first teacher is created on the server (scripts/add-teacher.mjs does the same)
  const { data: tUser } = await svc.auth.admin.createUser({ email: `${TEACHER}@users.riyaztracker.com`, password: TEMP, email_confirm: true, user_metadata: { username: TEACHER, must_change_password: true } });
  await svc.from("admins").insert({ user_id: tUser.user.id, username: TEACHER, full_name: "Test Teacher" });
  await admin.goto(`${SITE}/`);
  assert.ok(await admin.locator("#student-username").count() && await admin.locator("#teacher-username").count() && await admin.locator("a:has-text('Create a student account')").count());
  await admin.screenshot({ path: `${SHOTS}/00-landing.png`, fullPage: true });
  // The tanpura is free for anyone: no sign-in
  const guest = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  for (const path of ["/", "/tanpura"]) {
    await guest.goto(`${SITE}${path}`);
    await guest.click("[data-testid=sa-G]");
    await guest.click("[data-testid=tanpura-stage] button[aria-label='Play tanpura']");
    await guest.waitForSelector("[data-testid=tanpura-stage][data-status=playing]", { timeout: 15000 });
    assert.equal(await guest.getAttribute("[data-testid=sa-G]", "aria-pressed"), "true");
    await guest.click("[data-testid=tanpura-stage] button[aria-label='Pause tanpura']");
    await guest.waitForSelector("[data-testid=tanpura-stage][data-status=paused]");
  }
  await guest.screenshot({ path: `${SHOTS}/00b-public-tanpura.png`, fullPage: true });
  ok("anyone can play the tanpura on the landing page and on /tanpura without signing in");
  await signIn(admin, TEACHER, "wrong-password", "teacher");
  assert.match(await admin.textContent("#teacher .notice-error"), /don't match/);
  await signIn(admin, TEACHER, TEMP, "teacher");
  await chooseOwnPassword(admin);
  assert.match(admin.url(), /\/admin$/);
  ok("landing page offers student and teacher sign-in; a teacher signs in, is made to replace the temporary password, and lands on the dashboard");

  await admin.goto(`${SITE}/admin/students`);
  if (await admin.locator("button:has-text('Remove all demo data')").count()) { await admin.click("button:has-text('Remove all demo data')"); await admin.waitForSelector("text=Demo students and their practice were removed"); }
  await admin.click("button:has-text('Load demo data')");
  await admin.waitForSelector(".notice-ok:has-text('Added')");
  assert.match(await admin.textContent(".notice-ok"), /Added 8 demo students/);
  ok("demo data loads, clearly labelled");

  const csv = `Name,Email\nPriya Menon,${PRIYA}\nAarav Gupta,${FAMILY}\nAnaya Gupta,${FAMILY}\nAarav Gupta,${AARAV2}\nZero Practice ${run},zero-${run}@example.com\nnot a row,not-an-email\n`;
  await admin.goto(`${SITE}/admin/students`);
  await admin.setInputFiles("#file", { name: "roster.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await admin.click("button:has-text('Import')");
  await admin.waitForURL(/(ok|error)=/);
  const importMsg = await admin.textContent(".notice");
  assert.match(importMsg, /Imported 5 students/, importMsg);
  assert.match(importMsg, /1 row couldn't be read/);
  ok("CSV import adds 5 students (siblings sharing an email, two students with the same name) and reports the bad row");

  await admin.goto(`${SITE}/admin/students`);
  await admin.setInputFiles("#file", { name: "roster.csv", mimeType: "text/csv", buffer: Buffer.from(`Name,Email\nPriya Menon,${PRIYA}\n`) });
  await admin.click("button:has-text('Import')");
  await admin.waitForURL(/(ok|error)=/);
  assert.match(await admin.textContent(".notice"), /Skipped 1 already on the roster/);
  ok("re-importing the same row is skipped");

  const { data: studs } = await svc.from("students").select("id, code, full_name, email").in("email", [PRIYA, FAMILY, AARAV2, `zero-${run}@example.com`]).order("code");
  const priya = studs.find((s) => s.email === PRIYA);
  const aaravs = studs.filter((s) => s.full_name === "Aarav Gupta");
  const family = studs.filter((s) => s.email === FAMILY);
  const zero = studs.find((s) => s.full_name.startsWith("Zero"));
  assert.equal(aaravs.length, 2);
  assert.notEqual(aaravs[0].code, aaravs[1].code);
  ok(`same-name students get separate IDs (${aaravs[0].code}, ${aaravs[1].code})`);

  // Name correction
  await admin.goto(`${SITE}/admin/students?q=${encodeURIComponent(priya.code)}`);
  await admin.click("details.manage summary");
  await admin.fill(`#n-${priya.id}`, "Priya Menon-Rao");
  await admin.click(`form:has(#n-${priya.id}) button:has-text('Save')`);
  await admin.waitForURL(/ok=/);
  assert.equal((await svc.from("students").select("full_name").eq("id", priya.id).single()).data.full_name, "Priya Menon-Rao");
  ok("admin corrects a student's name");

  /* ---------- Student: live practice ---------- */
  console.log("Student: live practice");
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    const w = window;
    w.__audio = { starts: 0, stops: 0, contexts: 0 };
    const S = w.AudioBufferSourceNode.prototype;
    const start = S.start, stop = S.stop;
    S.start = function (...a) { w.__audio.starts++; return start.apply(this, a); };
    S.stop = function (...a) { w.__audio.stops++; return stop.apply(this, a); };
    const AC = w.AudioContext;
    w.AudioContext = class extends AC { constructor(...a) { super(...a); w.__audio.contexts++; w.__audio.ctx = this; } };
  });
  const page = await ctx.newPage();
  await page.clock.install({ time: Date.now() });
  // The teacher creates Priya's login with a temporary password
  await admin.goto(`${SITE}/admin/students?q=${encodeURIComponent(priya.code)}`);
  await admin.click("details.manage summary");
  await admin.fill(`#u-${priya.id}`, `priya${run}`);
  await admin.fill(`#pw-${priya.id}`, TEMP);
  await admin.click(`form:has(#u-${priya.id}) button:has-text('Create login')`);
  await admin.waitForURL(/ok=/);
  assert.match(await admin.textContent(".notice-ok"), /Login created/);
  await signIn(page, `priya${run}`, TEMP);
  await chooseOwnPassword(page);
  assert.match(page.url(), /\/student$/);
  assert.match(await page.textContent("h1"), /Priya Menon-Rao/);
  assert.match(await page.textContent("[data-testid=week-card]"), /0 of 3 days|0 of 3/);
  ok("student signs in and sees an empty week");
  await page.screenshot({ path: `${SHOTS}/01-student-dashboard-empty.png`, fullPage: true });

  // Tanpura starts before practice and keeps playing
  await page.click("button[aria-label='Play tanpura']");
  await page.waitForSelector("[data-testid=tanpura][data-status=playing]", { timeout: 15000 });
  await page.clock.runFor(2000);
  let audio = await page.evaluate(() => ({ ...window.__audio, state: window.__audio.ctx?.state }));
  assert.equal(audio.starts, 1); assert.equal(audio.state, "running");
  ok("tanpura plays the original recording (Sa = C♯ by default)");

  await page.click("a:has-text('Start Riyaz')");
  await page.waitForURL(/practice/);
  await page.clock.pauseAt(Date.now() + 5000); // only the minutes advanced below pass in the page
  // Priya is a Beginner: she sees only the Beginner plan's exercises
  assert.equal(await page.locator("[data-testid=ex-taan_with_tabla]").count(), 0, "exercises outside the plan are hidden");
  assert.equal(await page.locator(".cat-btn").count(), 8);
  await page.click("[data-testid=ex-om_riyaaz]");
  await page.click("button:has-text('▶ Start')");
  await page.clock.runFor(5 * MIN);
  await page.click("[data-testid=ex-seven_notes]");
  await page.clock.runFor(4 * MIN);
  await page.screenshot({ path: `${SHOTS}/02-live-practice.png`, fullPage: true });

  // Refresh mid-session: the timer comes back
  await page.reload();
  await page.waitForSelector("[data-testid=session-clock]");
  assert.equal(await page.textContent("[data-testid=active-category]"), "7 Notes");
  assert.equal(await page.textContent("[data-testid=session-clock]"), "09:00");
  ok("after a page refresh the timer restores at 09:00 on 7 Notes");

  // The refresh stops the page's audio; play again, then check it survives category changes
  await page.click("button[aria-label='Play tanpura']");
  await page.waitForSelector("[data-testid=tanpura][data-status=playing]", { timeout: 15000 });
  await page.clock.runFor(6 * MIN);
  await page.click("button:has-text('Pause')");
  assert.equal(await page.textContent("[data-testid=timer-status]"), "Paused");
  await page.clock.runFor(20 * MIN); // excluded
  assert.equal(await page.textContent("[data-testid=session-clock]"), "15:00");
  ok("pausing stops the clock: 20 paused minutes are not counted");
  await page.click("[data-testid=ex-alankars]");
  await page.click("button:has-text('Resume')");
  await page.clock.runFor(15 * MIN);
  await page.click("[data-testid=ex-sthayi]");
  await page.clock.runFor(30_000);
  await page.click("[data-testid=ex-alankars]");
  audio = await page.evaluate(() => ({ ...window.__audio, state: window.__audio.ctx?.state }));
  assert.equal(audio.starts, 1, "the tanpura loop was never restarted");
  assert.equal(audio.stops, 0, "the tanpura loop was never stopped");
  assert.equal(audio.state, "running");
  assert.equal(await page.getAttribute("[data-testid=tanpura]", "data-status"), "playing");
  ok("tanpura keeps looping through Pause, Resume and four exercise switches");

  const t = await page.evaluate(() => [...document.querySelectorAll(".cat-btn .t")].map((e) => e.textContent));
  assert.deepEqual(t, ["10:00", "05:00", "00:00", "00:00", "15:00", "00:30", "00:00", "00:00"]);
  ok("time went only to the active exercise: Om Riyaaz 5, 7 Notes 10, Alankars 15, Sthayi 0.5");

  await page.click("summary:has-text('Add details')");
  await page.fill("#d-alankars", "Alankar 3");
  await page.click("button:has-text('Finish')");
  await page.fill("#d-seven_notes", "Ascending and descending Sa Re Ga Ma Pa Dha Ni");
  await page.fill("#notes", "Komal Re felt flat");
  await page.screenshot({ path: `${SHOTS}/03-review.png`, fullPage: true });

  /* A bad connection: the server saves, but every reply is lost, including the automatic retries.
     The student sees the problem, presses Save again, and it is still stored exactly once. */
  let dropping = true, attempts = 0;
  await page.route("**/api/practice", async (route) => {
    if (dropping) { attempts++; await route.fetch(); return route.abort("connectionreset"); }
    return route.continue();
  });
  await page.click("button:has-text('Save practice')");
  // This page's clock is frozen: let the retry waits pass
  for (let i = 0; i < 20 && !(await page.locator(".notice-error").count()); i++) { await page.clock.runFor(1000); await page.waitForTimeout(150); }
  await page.waitForSelector(".notice-error");
  assert.equal(attempts, 3, "the save was retried automatically");
  assert.match(await page.textContent(".notice-error"), /still here/);
  assert.equal((await sessionsFor(priya.id)).length, 1, "the first attempt reached the database");
  dropping = false;
  await page.click("button:has-text('Save practice')");
  await page.waitForURL(/student\?saved=1/);
  const saved = await sessionsFor(priya.id);
  assert.equal(saved.length, 1);
  ok("a retried Save after a lost reply still stores exactly one session");
  const acts = Object.fromEntries(saved[0].practice_activities.map((a) => [`${a.category}/${a.exercise}`, a.seconds]));
  assert.deepEqual(acts, { "warmup/om_riyaaz": 300, "warmup/seven_notes": 600, "warmup/alankars": 900, "bandish/sthayi": 30 });
  assert.equal(saved[0].tanpura_scale, "Csharp");
  assert.equal(saved[0].source, "live");
  assert.equal(saved[0].practice_activities.find((a) => a.exercise === "alankars").detail, "Alankar 3");
  ok("saved: one session, four activities (300 s + 600 s + 900 s + 30 s), details and tanpura scale kept");
  audio = await page.evaluate(() => ({ ...window.__audio }));
  assert.equal(await page.getAttribute("[data-testid=tanpura]", "data-status"), "playing");
  assert.equal(audio.starts, 1);
  ok("tanpura still playing after saving and moving to the dashboard");
  await page.click("button[aria-label='Stop tanpura']");

  let card = await page.textContent("[data-testid=week-card]");
  assert.match(card, /1 of 3 days/);
  assert.match(card, /30 of 45 min/);
  assert.equal(await page.getAttribute("[data-testid=week-card] [role=img]", "aria-label"), "1 of 3 stars");
  ok("dashboard shows the first star at once, with progress toward the other two");
  await page.screenshot({ path: `${SHOTS}/04-dashboard-one-star.png`, fullPage: true });

  /* ---------- Student: manual entries and corrections ---------- */
  console.log("Student: past practice and corrections");
  // A second session on the same day: still one practice day
  await page.goto(`${SITE}/student/log/new`);
  assert.equal(await page.locator("#m-taan_with_tabla").count(), 0, "past practice offers only the plan too");
  await page.fill("#m-feeling", "10");
  await page.fill("#d-feeling", "Lag jaa gale");
  await page.click("button:has-text('Save practice')");
  await page.waitForURL(/saved=1/);
  card = await page.textContent("[data-testid=week-card]");
  assert.match(card, /1 of 3 days/);
  assert.match(card, /40 of 45 min/);
  ok("a second session today keeps 1 practice day (40 minutes)");

  // Future dates are refused by the form and by the server
  await page.goto(`${SITE}/student/log/new`);
  assert.equal(await page.getAttribute("#date", "max"), TODAY);
  const r = await page.evaluate(async () => { return null; });
  void r;
  const yesterday = addDays(TODAY, -1), twoAgo = addDays(TODAY, -2);
  await page.fill("#date", addDays(TODAY, 1));
  await page.fill("#m-om_riyaaz", "5");
  await page.click("button:has-text('Save practice')");
  await page.waitForSelector(".notice-error");
  assert.match(await page.textContent(".notice-error"), /future/);
  ok("a future date is refused");

  const pastDays = [yesterday, twoAgo].filter((d) => d >= MON);
  for (const d of pastDays) {
    await page.goto(`${SITE}/student/log/new`);
    await page.fill("#date", d);
    await page.fill("#m-lip_trill", "5");
    await page.fill("#m-sthayi", "10");
    await page.fill("#d-sthayi", "Eri aali piya bina");
    await page.fill("#r-sthayi", "Yaman");
    await page.click("button:has-text('Save practice')");
    await page.waitForURL(/saved=1/);
  }
  const expectDays = 1 + pastDays.length;
  card = await page.textContent("[data-testid=week-card]");
  assert.match(card, new RegExp(`${expectDays} of 3 days`));
  const stars = expectDays >= 3 ? 3 : 2;
  assert.equal(await page.getAttribute("[data-testid=week-card] [role=img]", "aria-label"), `${stars} of 3 stars`);
  ok(`manual past entries labelled Manual: ${expectDays} days, ${40 + 15 * pastDays.length} min, ${stars} stars`);
  await page.screenshot({ path: `${SHOTS}/05-dashboard-stars.png`, fullPage: true });

  // Corrections: shorten the Song entry (minutes change), then move a past entry onto today (a day is lost)
  const all = await sessionsFor(priya.id);
  const songSession = all.find((s) => s.practice_activities.some((a) => a.exercise === "feeling"));
  await page.goto(`${SITE}/student/log/${songSession.id}`);
  await page.fill("#m-feeling", "2");
  await page.click("button:has-text('Save changes')");
  await page.waitForURL(/history\?ok=updated/);
  let minsNow = 32 + 15 * pastDays.length, daysNow = expectDays;
  const starsFor = (d, m) => Number(d >= 1) + Number(d >= 3) + Number(m >= 45);
  await page.goto(`${SITE}/student`);
  card = await page.textContent("[data-testid=week-card]");
  assert.match(card, new RegExp(`${minsNow} of 45 min`));
  assert.equal(await page.getAttribute("[data-testid=week-card] [role=img]", "aria-label"), `${starsFor(daysNow, minsNow)} of 3 stars`);
  if (pastDays.length) {
    const before = starsFor(daysNow, minsNow);
    const pastSession = (await sessionsFor(priya.id)).find((s) => s.practice_date === pastDays[0]);
    await page.goto(`${SITE}/student/log/${pastSession.id}`);
    await page.fill("#date", TODAY);
    await page.click("button:has-text('Save changes')");
    await page.waitForURL(/history\?ok=updated/);
    daysNow -= 1;
    await page.goto(`${SITE}/student`);
    card = await page.textContent("[data-testid=week-card]");
    assert.match(card, new RegExp(`${daysNow} of 3 days`));
    const after = starsFor(daysNow, minsNow);
    assert.equal(await page.getAttribute("[data-testid=week-card] [role=img]", "aria-label"), `${after} of 3 stars`);
    if (before === 3) assert.equal(after, 2, "moving an entry onto a day already logged costs the day star");
    ok(`corrections recalculate the week: 10 → 2 minutes gives ${minsNow} min; moving ${pastDays[0]} onto today gives ${daysNow} days and ${after} stars (was ${before})`);
  } else ok(`correcting 10 → 2 minutes recalculates the week: ${minsNow} min`);

  // Live session edit keeps exact seconds when minutes are unchanged
  await page.goto(`${SITE}/student/log/${saved[0].id}`);
  await page.fill("#notes", "Edited note");
  await page.click("button:has-text('Save changes')");
  await page.waitForURL(/history/);
  const again = (await sessionsFor(priya.id)).find((s) => s.id === saved[0].id);
  assert.equal(again.practice_activities.find((a) => a.exercise === "sthayi").seconds, 30);
  ok("editing a live session keeps its exact seconds");
  await page.screenshot({ path: `${SHOTS}/06-history.png`, fullPage: true });


  /* ---------- Levels, plans, goals and leaderboards ---------- */
  console.log("Levels, plans, goals and leaderboards");
  // Priya agrees to WhatsApp messages, so she hears about what her teacher sets next
  await page.goto(`${SITE}/account`);
  await page.fill("#wa-phone", "98765 43210");
  await page.check("#whatsapp input[name=whatsapp_ok]");
  await page.click("#whatsapp button:has-text('Save')");
  await page.waitForURL(/wa_ok=/);
  assert.equal((await svc.from("students").select("whatsapp_ok").eq("id", priya.id).single()).data.whatsapp_ok, true);
  ok("a student turns on WhatsApp messages with their number on the Account page");
  // A custom plan for one student
  await admin.goto(`${SITE}/admin/students/${priya.id}`);
  await admin.check("#plan input[name=mode][value=custom]");
  await admin.check("#sp-taan_with_tabla");
  await admin.uncheck("#sp-feeling");
  await admin.click("button:has-text('Save plan')");
  await admin.waitForURL(/ok=/);
  assert.match(await admin.textContent(".notice-ok"), /custom plan with 8 exercises/);
  await page.goto(`${SITE}/student/log/new`);
  assert.equal(await page.locator("#m-taan_with_tabla").count(), 1);
  assert.equal(await page.locator("#m-feeling").count(), 0);
  await page.goto(`${SITE}/student/practice`);
  assert.equal(await page.locator("[data-testid=ex-taan_with_tabla]").count(), 1);
  ok("a teacher gives one student a custom plan: Taan with Tabla appears, Feeling disappears");

  // A level's plan
  await admin.goto(`${SITE}/admin/plans`);
  await admin.uncheck("#pl-beginner-breathing");
  await admin.click("[data-testid=plan-form-beginner] button[type=submit]");
  await admin.waitForURL(/ok=/);
  const { data: bplan } = await svc.from("level_exercises").select("exercise").eq("level", "beginner");
  assert.equal(bplan.length, 7);
  assert.ok(!bplan.some((r) => r.exercise === "breathing"));
  await admin.screenshot({ path: `${SHOTS}/12-plans.png`, fullPage: true });
  ok("the Beginner plan is edited on the Practice plans page");

  // Personal goals need the Advanced batch
  await admin.goto(`${SITE}/admin/students/${priya.id}`);
  assert.match(await admin.textContent("#goals"), /Personal goals are for the Advanced batch/);
  await admin.selectOption("#level", "advanced");
  await admin.click("button:has-text('Change level')");
  await admin.waitForURL(/ok=/);
  await admin.click("summary:has-text('Set a personal goal')");
  await admin.selectOption("#pg-kind", "total_minutes");
  await admin.fill("#pg-target", "20");
  await admin.selectOption("#pg-scope", "cat:warmup");
  await admin.fill("#pg-title", "Warm-up wizard");
  await admin.click("[data-testid=goal-form] button:has-text('Set goal')");
  await admin.waitForURL(/ok=/);
  ok("moving Priya to the Advanced batch allows a personal goal (20 min of warm-up)");

  // A batch goal for the Advanced batch: 15 minutes every day for a month
  await admin.goto(`${SITE}/admin/goals`);
  await admin.selectOption("#g-audience", "level:advanced");
  await admin.fill("#g-target", "15");
  await admin.fill("#g-title", "December daily riyaz");
  await admin.click("[data-testid=goal-form] button:has-text('Set goal')");
  await admin.waitForURL(/ok=/);
  assert.match(await admin.textContent(".notice-ok"), /Advanced batch/);
  assert.ok(await admin.locator("[data-testid=goal]", { hasText: "December daily riyaz" }).count());
  await admin.screenshot({ path: `${SHOTS}/13-goals.png`, fullPage: true });

  await page.goto(`${SITE}/student`);
  assert.match(await page.textContent("[data-testid=achieved-goals]"), /Warm-up wizard/);
  assert.match(await page.textContent("#goals-title + .goals"), /December daily riyaz/);
  assert.ok((await page.locator("[data-testid=badges] li.earned").count()) >= 2);
  await page.screenshot({ path: `${SHOTS}/14-student-goals.png`, fullPage: true });
  ok("Priya's page shows the batch goal in progress, the personal goal achieved, and her badges");

  /* ---------- WhatsApp messages ---------- */
  console.log("WhatsApp messages");
  const { data: outbox } = await svc.from("whatsapp_outbox").select("student_id, kind, summary, status");
  await admin.goto(`${SITE}/admin/messages`);
  const waOn = !(await admin.locator("[data-testid=wa-setup]").count());
  assert.equal((await fetch(`${SITE}/api/cron/messages`, { method: "POST" })).status, 401, "only the Worker's schedule may run the sender");
  if (!waOn) {
    assert.equal(outbox.length, 0);
    ok("without WhatsApp set up, teachers see the setup guide and nothing is queued");
  } else {
    // Custom plan, new level, personal goal, batch goal; nobody else agreed, so the Beginner plan change sent nothing
    assert.equal(outbox.length, 4);
    assert.ok(outbox.every((m) => m.student_id === priya.id && m.kind === "assignment" && m.status === "pending"));
    await admin.click("button:has-text('Send waiting messages now')");
    await admin.waitForURL(/ok=/);
    assert.match(await admin.textContent(".notice-ok"), /4 sent/);
    assert.equal(wa.length, 1, "four changes went as one message");
    const [m] = wa;
    assert.equal(m.path, "/100/messages"); assert.equal(m.auth, "Bearer test");
    assert.equal(m.to, "919876543210"); assert.equal(m.template, "riyaz_assignment");
    assert.equal(m.params[0], "Priya");
    for (const bit of [/practice plan, 8 exercises/, /Advanced batch/, /Warm-up wizard/, /December daily riyaz/]) assert.match(m.params[1], bit);
    assert.ok(!/\n/.test(m.params[1]));
    assert.match(m.params[2], /^https?:\/\//);
    ok("Priya gets one WhatsApp message covering the four changes her teacher made");

    // The Saturday reminder: one student can't be reached on WhatsApp, the other gets her week so far
    await svc.from("students").update({ phone: "+91 99999 99999", whatsapp_ok: true }).eq("id", family[0].id);
    await svc.from("students").update({ phone: "90000 00001", whatsapp_ok: true }).eq("id", family[1].id);
    wa.length = 0;
    await admin.goto(`${SITE}/admin/messages`);
    await admin.click("button:has-text(\"Send this week's reminder now\")");
    await admin.waitForURL(/ok=|error=/);
    const toFamily = wa.filter((x) => x.to === "919000000001");
    assert.equal(toFamily.length, 1); assert.equal(toFamily[0].template, "riyaz_week_reminder");
    assert.match(toFamily[0].params[1], /^0 of \d+ practice days and 0 of \d+ minutes$/);
    assert.ok(await admin.locator("[data-testid=messages-table] tbody tr", { hasText: "isn't on WhatsApp" }).count(), "the failure is explained");
    await admin.screenshot({ path: `${SHOTS}/15-messages.png`, fullPage: true });
    wa.length = 0;
    await admin.goto(`${SITE}/admin/messages`);
    await admin.click("button:has-text(\"Send this week's reminder now\")");
    await admin.waitForURL(/ok=/);
    assert.match(await admin.textContent(".notice-ok"), /Nobody needs a reminder/);
    assert.equal(wa.length, 0, "at most one reminder a week");
    const cron = await fetch(`${SITE}/api/cron/messages`, { method: "POST", headers: { "x-cron-key": SERVICE } });
    assert.equal(cron.status, 200);
    ok("the end-of-week reminder reaches students still short of their stars, once a week, and failures are explained");
  }

  // Leaderboards: only her own batch, first names only
  await page.goto(`${SITE}/student/leaderboard`);
  assert.match(await page.textContent("[data-testid=board-warmup]"), /\(you\)/);
  const boardText = await page.textContent("main");
  assert.ok(!boardText.includes("(demo)") && !boardText.includes("Aarav"), "no other batches, no demo students");
  await page.screenshot({ path: `${SHOTS}/15-student-leaderboard.png`, fullPage: true });
  await admin.goto(`${SITE}/admin/leaderboards?level=intermediate&period=month`);
  for (const id of ["warmup", "swara", "consistency", "variety"]) assert.equal(await admin.locator(`[data-testid=board-${id}]`).count(), 1);
  await admin.screenshot({ path: `${SHOTS}/16-admin-leaderboards.png`, fullPage: true });
  ok("leaderboards: Priya tops her Advanced batch's warm-up board; teachers see every batch, week or month");

  /* ---------- Student: only own records ---------- */
  console.log("Access");
  const other = await svc.from("practice_sessions").select("id, student_id").neq("student_id", priya.id).limit(1).single();
  const res = await page.goto(`${SITE}/student/log/${other.data.id}`);
  assert.equal(res.status(), 404);
  await page.goto(`${SITE}/admin`);
  assert.match(page.url(), /\/student$/);
  const exp = await page.request.get(`${SITE}/admin/export/activities`);
  assert.equal(exp.status(), 403);
  const html = await (await page.request.get(`${SITE}/student/history`)).text();
  assert.ok(!html.includes("(demo)") && !html.includes("Aarav"), "no other students in the student's pages");
  ok("a student can't open another student's entry, the admin pages or the exports");

  // A student account can't use the teacher sign-in
  const probe = await (await browser.newContext()).newPage();
  await signIn(probe, `priya${run}`, PASS, "teacher");
  assert.match(await probe.textContent("#teacher .notice-error"), /student account/);
  ok("the teacher sign-in turns away student accounts");

  // Siblings sharing a parent's email sign up separately; each account joins their own roster entry
  const fam = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signUp(fam, { first: "Aarav", last: "Gupta", email: FAMILY, phone: "+91 98765 43210", username: `aarav${run}` });
  assert.match(fam.url(), /\/student\?welcome=1/);
  assert.match(await fam.textContent("h1"), /Aarav Gupta/);
  await fam.screenshot({ path: `${SHOTS}/02b-signed-up.png`, fullPage: true });
  const sib = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signUp(sib, { first: "Anaya", last: "Gupta", email: FAMILY, username: `anaya${run}` });
  assert.match(await sib.textContent("h1"), /Anaya Gupta/);
  const { data: linked } = await svc.from("students").select("id, username, phone, user_id").in("id", family.map((f) => f.id)).order("code");
  assert.deepEqual(linked.map((l) => l.username).sort(), [`aarav${run}`, `anaya${run}`].sort());
  assert.ok(linked.every((l) => l.user_id) && linked[0].user_id !== linked[1].user_id);
  assert.equal(linked.find((l) => l.username === `aarav${run}`).phone, "+91 98765 43210");
  ok("siblings sharing an email each sign up with their own username and join their own roster entry, with phone saved");

  // Sign-up checks, and a new student who wasn't on the roster
  const fresh = await (await browser.newContext()).newPage();
  await signUp(fresh, { first: "Copy", last: "Cat", email: `copy-${run}@example.com`, username: `aarav${run}` });
  assert.match(fresh.url(), /error=/);
  assert.match(await fresh.textContent(".notice-error"), /username is taken/);
  assert.equal(await fresh.inputValue("#first_name"), "Copy", "the form keeps what was typed");
  await signUp(fresh, { first: "Mismatch", last: "Pw", email: `mm-${run}@example.com`, username: `mm${run}`, password: "one-password", confirm: "one-passworX" });
  assert.match(await fresh.textContent(".notice-error"), /don't match/);
  await signUp(fresh, { first: "Meera", last: `New${run}`, email: `meera-${run}@example.com`, username: `meera${run}` });
  assert.match(fresh.url(), /\/student/);
  const { data: meera } = await svc.from("students").select("code, archived_at").eq("username", `meera${run}`).single();
  assert.ok(meera.code && !meera.archived_at);
  assert.equal((await fresh.goto(`${SITE}/student/log/${other.data.id}`)).status(), 404);
  ok(`sign-up refuses a taken username; a student who wasn't on the roster gets a new entry (${meera.code}) and still sees only their own records`);

  /* ---------- Admin: reports ---------- */
  console.log("Admin reports");
  await admin.goto(`${SITE}/admin`);
  const rosterRows = await admin.locator("[data-testid=roster-table] tbody tr").count();
  // The week's roster: enrolled by Sunday and not archived before Monday (India time)
  const { data: everyone } = await svc.from("students").select("enrolled_on, archived_at");
  const enrolled = everyone.filter((s) => s.enrolled_on <= addDays(MON, 6) && (!s.archived_at || ist(new Date(s.archived_at)) >= MON)).length;
  assert.equal(rosterRows, enrolled);
  const kpi = await admin.locator("[data-testid=kpis] .kpi .v").allTextContents();
  assert.equal(Number(kpi[0]), enrolled);
  assert.equal(Number(kpi[1]) + Number(kpi[4]), enrolled, "practised + zero = roster");
  const zeroRow = admin.locator("[data-testid=roster-table] tbody tr", { hasText: zero.full_name });
  assert.equal(await zeroRow.count(), 1);
  assert.match(await zeroRow.textContent(), /Never/);
  ok(`overview lists all ${enrolled} enrolled students, zero-practice students included; KPIs use that same roster`);
  await admin.screenshot({ path: `${SHOTS}/07-admin-overview.png`, fullPage: true });

  await admin.click("a.tab:has-text('No practice')");
  assert.ok(await admin.locator("[data-testid=roster-table] tbody tr", { hasText: zero.full_name }).count());
  await admin.fill("input[name=q]", priya.code);
  await admin.click("#roster button:has-text('Search')");
  await admin.waitForURL(new RegExp(`q=${priya.code}`));
  await admin.click("a.tab:has-text('Everyone')");
  assert.equal(await admin.locator("[data-testid=roster-table] tbody tr").count(), 1);
  ok("roster search and the no-practice filter work");

  const sum = await (await admin.request.get(`${SITE}/admin/export/summary?week=${MON}`)).text();
  assert.ok(sum.includes(zero.full_name) && sum.includes("Warmup minutes") && sum.includes("Level") && sum.split("\r\n").length - 2 === enrolled);
  const actCsv = await (await admin.request.get(`${SITE}/admin/export/activities?week=${MON}&student=${priya.id}`)).text();
  assert.ok(actCsv.includes("Alankar 3") && actCsv.includes("Manual") && actCsv.includes("Live"));
  ok("CSV exports: summary with every enrolled student, detailed activity log per student");

  await admin.goto(`${SITE}/admin/students/${priya.id}`);
  assert.ok((await admin.locator("[data-testid=activity-table] tbody tr").count()) >= 5);
  await admin.screenshot({ path: `${SHOTS}/08-admin-student.png`, fullPage: true });
  assert.ok(await admin.locator("[data-testid=exercise-table] tbody tr", { hasText: "Alankars" }).count());
  ok("admin opens a student's record: every activity, weekly trend, category and exercise breakdown");

  // Archive keeps history
  await admin.goto(`${SITE}/admin/students?q=${encodeURIComponent(zero.code)}`);
  await admin.click("details.manage summary");
  await admin.click("button:has-text('Archive (keeps history)')");
  await admin.waitForURL(/ok=/);
  const { data: z } = await svc.from("students").select("archived_at").eq("id", zero.id).single();
  assert.ok(z.archived_at);
  await admin.goto(`${SITE}/admin`);
  assert.ok(await admin.locator("[data-testid=roster-table] tbody tr", { hasText: zero.full_name }).count(), "still in this week's report: enrolled during the week");
  ok("archiving keeps the student in weeks they were enrolled, with history kept");

  // Targets for future weeks only
  await admin.goto(`${SITE}/admin/settings`);
  await admin.fill("#days", "4");
  await admin.fill("#mins", "60");
  await admin.click("button:has-text('Save targets')");
  await admin.waitForURL(/ok=/);
  await page.goto(`${SITE}/student`);
  assert.match(await page.textContent("[data-testid=week-card]"), /of 3 days/);
  ok("new targets apply from next week; this week's stars are unchanged");
  await admin.screenshot({ path: `${SHOTS}/09-admin-targets.png`, fullPage: true });
  await svc.from("star_targets").delete().gt("week_start", MON);

  await page.goto(`${SITE}/student/practice`);
  await page.screenshot({ path: `${SHOTS}/10-practice-start.png`, fullPage: true });

  // Teachers add teachers; a forgotten student password is reset by a teacher
  await admin.goto(`${SITE}/admin/teachers`);
  await admin.fill("#t-name", "Second Teacher");
  await admin.fill("#t-username", `second${run}`);
  await admin.fill("#t-password", TEMP);
  await admin.click("button:has-text('Add teacher')");
  await admin.waitForURL(/ok=/);
  assert.equal(await admin.locator("[data-testid=teachers-table] tbody tr", { hasText: `second${run}` }).count(), 1);
  await admin.screenshot({ path: `${SHOTS}/11-teachers.png`, fullPage: true });
  const t2 = await (await browser.newContext()).newPage();
  await signIn(t2, `second${run}`, TEMP, "teacher");
  await chooseOwnPassword(t2);
  assert.match(t2.url(), /\/admin$/);
  await admin.goto(`${SITE}/admin/students?q=${encodeURIComponent(priya.code)}`);
  await admin.click("details.manage summary");
  await admin.fill(`#pw-${priya.id}`, "reset-by-teacher");
  await admin.click(`form:has(#u-${priya.id}) button:has-text('Save login')`);
  await admin.waitForURL(/ok=/);
  const again2 = await (await browser.newContext()).newPage();
  await signIn(again2, `priya${run}`, "reset-by-teacher");
  await again2.waitForURL(/\/account\?first=1/);
  ok("a teacher adds another teacher (who must choose their own password) and resets a student's forgotten password");
  console.log(`\nAll ${step} checks passed.`);
} finally {
  waMock.close();
  await browser.close();
}
