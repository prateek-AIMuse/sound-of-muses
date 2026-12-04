# Sound of Muses Riyaz Tracker

A standalone, phone-friendly site where students log riyaz, practise with the academy's tanpura and earn
weekly stars, and where the academy sees who practises regularly and what they practise.

It has its **own address** (its own Cloudflare Worker, `riyaz-tracker`), its **own sign-in** and its **own
database** (a separate Supabase project). It shares nothing at runtime with the academy website in the
folder above. The only things it reuses are the original tanpura recordings, copied into `public/tanpura/`.

Built with Next.js 16, Supabase (sign-in and Postgres with row-level security), deployed to Cloudflare
Workers through OpenNext by `.github/workflows/deploy-riyaz-tracker.yml`.

## What's where

| Path | Who | What |
| --- | --- | --- |
| `/` | everyone | Landing page: what the tracker does, a free tanpura player, the riyaz path, levels and leaderboards, student and teacher sign-in, *Create a student account*. Usernames and passwords; no emails are ever sent |
| `/tanpura` | everyone | A full-page tanpura, free and open without signing in (nothing is recorded) |
| `/signup` | new students | First and last name, email, optional phone, username, password |
| `/account` | everyone | Change password (required after a temporary password from a teacher) |
| `/student` | students | Level, this week's stars, **Start Riyaz**, **Log Past Practice**, goals (in progress and achieved), recognition and badges, earlier weeks |
| `/student/practice` | students | Live timer over the exercises in their plan: Start, Pause, Resume, switch exercise, Finish, review and save |
| `/student/log/new`, `/student/log/[id]` | students | Past practice (labelled *Manual*), and corrections to any of their own entries |
| `/student/history` | students | Every session, week by week, with stars |
| `/student/leaderboard` | students | This week's or month's boards for their own batch (first name and initial only) |
| `/admin` | admins | Week or date-range report: roster counts and percentages, category breakdown, searchable roster, CSV exports |
| `/admin/students` | teachers | Add students (with their level), import a CSV roster, correct names/emails/phones/levels, create logins and reset passwords, archive, demo data |
| `/admin/students/[id]` | admins | One student's record: level, practice plan (level's or custom), goals, badges, every activity, 12-week trend, time by category and exercise, CSV |
| `/admin/plans` | teachers | The exercises each level (Beginner, Intermediate, Advanced) practises |
| `/admin/goals` | teachers | Batch goals for a level, personal goals for Advanced students, progress per student |
| `/admin/leaderboards` | teachers | Every board, per level, this week or this month, full names |
| `/admin/settings` | teachers | Weekly star targets for future weeks |
| `/admin/teachers` | teachers | Add teachers, reset a teacher's password, remove a teacher |

## How it works

**Riyaz categories and exercises** (`src/lib/categories.ts`, and `public.exercise_category` in the database),
always in this order:

| Category | Exercises |
| --- | --- |
| Warmup | 7 Notes, Om Riyaaz, Hmm Riyaaz, Lip Trill, Alankars |
| Bandish | Sthayi, Antara |
| Alaap | Swar Vistar, Bandish Alaaps |
| Taan | Without Tabla, With Tabla |
| Song | Dynamics, Feeling, Breathing, Karaoke Practice |

Each activity is one exercise, with an optional detail (and a raag for Bandish, Alaap and Taan). Practice
logged before exercises existed keeps its category as a "general" activity; old 7 Notes and Alankars entries
became those Warmup exercises.

**Levels and practice plans.** Every student is Beginner, Intermediate or Advanced. Teachers choose which
exercises each level practises (*Plans*), or give one student a custom plan (their record). Students see and
log only the exercises in their plan; a correction still shows whatever an entry already had.

**Goals** (`src/lib/goals.ts`). Teachers set goals for a whole batch, or personal goals for Advanced students
only (a database trigger enforces this): *minutes every day*, *total minutes* or *practice days*, between two
dates, for all riyaz or one category or exercise. Progress is always worked out from the practice log. A daily
goal is missed as soon as a past day falls short. Students see their goals in progress and those achieved.

**Leaderboards** (`src/lib/leaderboard.ts`). Students compete only within their batch, this week or this month
(India time). Boards: Riyaz Ratna (most minutes), Warm-up Champion, Swara Sadhak (7 Notes, Alankars, Swar
Vistar), Nitya Riyazi (longest run of days in a row), Sarvagun (most different exercises), Taan Tez, Early
Riser (live sessions started before 7 am), Rising Star (biggest jump over the same days of the previous
period) and Star Collector. Ties share a place. Students see the top five as "First L." and their own place;
demo and archived students never appear for students. The boards are computed on the server with the service
key, which returns only names and figures.

**Badges** (`src/lib/badges.ts`) are milestones kept for good: First Riyaz, 3, 7 and 30 days in a row, 1, 10
and 50 hours, a Three-Star Week, Explorer (every exercise in the plan) and Brahma Muhurta (5 early sessions).

**Sessions.** One session holds one or more activities. The session total is never stored: it is the sum of
its activities. 5 min Om Riyaaz + 10 min 7 Notes + 15 min Alankars is one session, three activities, 30 minutes.

**Live timer** (`src/lib/timer.ts`). Time is worked out from timestamps, not ticks. Only the active exercise
accrues time; switching closes the current stretch and opens the next; paused stretches never count. The
timer is kept in the browser's storage, so a refresh or a closed tab brings it back. Each live session has a
client ID, and the database returns the already-saved session if Finish is retried, so it is saved once.
The session is dated by India time when it started.

**Past practice.** The student picks a date (today or earlier: future dates are refused by the form, the
server and a database trigger) and enters minutes per exercise in their plan. Students can correct or delete their own
entries; totals and stars are always recalculated from the saved activities.

**Tanpura** (`src/components/tanpura.tsx`). The academy's original recordings (`public/tanpura/*.mp3`, one per
Sa, same file-to-scale mapping as the academy site) loop gaplessly with Web Audio, from 0.5 s to 45.5 s.
Play, Pause, Stop, volume and scale. The player sits in the student layout, so it keeps playing while
students switch exercises and pages. It is independent of the timer: playing it adds no time and no
stars. If it plays while the timer runs, its Sa is saved with the session. Only scales whose files load are
listed. To change the recordings, replace the files in `public/tanpura/` (keep the names) and redeploy.

**Weekly stars** (`src/lib/stars.ts`). Monday to Sunday, India time. Practice days are distinct dates, so
several sessions on one day count once. Up to three stars a week: the first practice day, reaching the
practice-day target, reaching the minutes target. Targets start at 3 days and 45 minutes. Each change is
stored from a future Monday (`star_targets`), so past weeks keep the targets they had.

**Reports** (`src/lib/analytics.ts`). For a week, every number uses the same roster: students enrolled by
the end of that week and not archived before it started (plus anyone who practised in it). Students with no
practice are always listed. A date range adds up the stars of every week it touches.

**Sign-in.** Everyone signs in with a username and password; the tracker sends no email at all. Supabase needs an
address for each login, so a username maps to a placeholder address (`<username>@users.riyaztracker.com`,
`src/lib/accounts.ts`) that nothing is ever sent to. Logins are created only on the server with the service
key (`src/lib/logins.ts`): public sign-ups through the Supabase API are switched off. A password a teacher sets
is temporary: the student or teacher must choose their own at the next sign-in. Forgotten passwords are reset
by a teacher (students from *Students → Manage*, teachers from *Teachers*).

**Students and access.** Each student has a unique ID and code (S0001…), so students with the same name stay
separate. Students sign up themselves, or a teacher creates their login from the roster. A sign-up with the same
name and email as a roster entry that has no login yet joins that entry; otherwise it becomes a new one. Siblings
can share a parent's email: each child signs up with their own username. Row-level security
(`supabase/migrations/`) lets a signed-in student read and change only the practice of the roster entries linked
to their login; archived students can read but not add. Teachers (the rows of `admins`) read and change
everything. Archiving keeps all history.

**Demo data.** *Students → Load demo data* adds eight sample students, about six weeks of practice, two
sharing a name and one who never practises. They show a *Demo* badge everywhere, have "(demo)" in their
names and `example.invalid` emails, and *Remove all demo data* deletes them in one click.

## Setup

**Live setup:** Supabase project `yudhcvhjftnknlyhfutd` (Riyaz Tracker, Mumbai), Worker `riyaz-tracker` at
`https://riyaz-tracker.soundofmuses.workers.dev`, planned domain `riyaztracker.com`.

1. **Supabase: a separate project for the tracker** (not the academy site's). In the SQL editor run every file in
   `supabase/migrations/`, oldest first.
   - Authentication → Sign In / Providers: **Allow new users to sign up: off** (the server still creates logins);
     Email provider: on, **Confirm email: off**; minimum password length 8. No SMTP or email templates are needed.
2. **Public build settings** live in `.env.production` (Supabase URL and anon key: public by design).
3. **Worker secret** (Cloudflare → Workers & Pages → riyaz-tracker → Settings → Variables and Secrets):
   `SUPABASE_SERVICE_ROLE_KEY`.
4. **Deploy:** push to `main`. The workflow uses the same `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   repository secrets as the academy site.
5. **First teacher:** `NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/add-teacher.mjs <username> "<Name>"`
   prints a temporary password. That teacher adds the others from **Teachers**.
6. **WhatsApp messages (optional):** follow the steps on the teacher's **Messages** page: a Meta Business account,
   the academy's number on the WhatsApp Cloud API, two Utility templates (`riyaz_assignment`,
   `riyaz_week_reminder`, text in `src/lib/whatsapp.ts`), and a permanent system-user token. Then add Worker
   variables `WHATSAPP_TOKEN` (secret) and `WHATSAPP_PHONE_NUMBER_ID`. Optional: `SITE_URL` (the link in messages),
   `WHATSAPP_TEMPLATE_ASSIGNMENT`, `WHATSAPP_TEMPLATE_REMINDER`, `WHATSAPP_TEMPLATE_LANGUAGE` (default `en`).
   The Worker's schedule (`custom-worker.ts`, every 15 minutes) sends what's waiting and, from 6 pm on Saturday
   (India time), the week's reminders to students still short of three stars.
7. **Custom domain:** once the domain's nameservers point to Cloudflare, add it under the Worker's
   Settings → Domains & Routes.
8. Sign in as a teacher, import the roster CSV (a `name` and an `email` column) under **Students**, and tell
   students to create their accounts on the front page with the same name and email.

## Development and tests

```bash
cd riyaz-tracker
npm install
npx supabase start            # local Supabase in Docker
cp .env.example .env.local    # fill in the local URL and keys that `supabase start` prints
npm run dev                   # http://localhost:3000
```

| Command | What it checks |
| --- | --- |
| `npm test` | Timer (category switching, pauses, refresh), stars (same-day sessions, targets, corrections), reports (roster per week, zero-practice students), CSV, validation |
| `npm run test:db` | Against local Supabase: students reach only their own records, retried saves store once, no future dates, targets only for future weeks |
| `npm run test:e2e` | In a real browser against `npm run build && npx next start` with local Supabase: landing page, teacher and student sign-in, temporary passwords, sign-up and roster linking, teachers, roster import, live practice with refresh, pause and switching, tanpura looping across category changes, lost-reply retry, manual entries, corrections, access checks, reports and exports, WhatsApp messages (start the app with `WHATSAPP_API_BASE=http://127.0.0.1:4010 WHATSAPP_TOKEN=test WHATSAPP_PHONE_NUMBER_ID=100` to test sending against the test's stand-in for Meta's API) |
