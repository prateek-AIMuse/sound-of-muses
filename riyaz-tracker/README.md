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
| `/` | everyone | Landing page: student sign-in, teacher sign-in and *Create a student account*. Usernames and passwords; no emails are ever sent |
| `/signup` | new students | First and last name, email, optional phone, username, password |
| `/account` | everyone | Change password (required after a temporary password from a teacher) |
| `/student` | students | This week's stars and progress, **Start Riyaz**, **Log Past Practice**, this week's sessions, earlier weeks |
| `/student/practice` | students | Live timer: Start, Pause, Resume, switch category, Finish, review and save |
| `/student/log/new`, `/student/log/[id]` | students | Past practice (labelled *Manual*), and corrections to any of their own entries |
| `/student/history` | students | Every session, week by week, with stars |
| `/admin` | admins | Week or date-range report: roster counts and percentages, category breakdown, searchable roster, CSV exports |
| `/admin/students` | teachers | Add students, import a CSV roster, correct names/emails/phones, create logins and reset passwords, archive, demo data |
| `/admin/students/[id]` | admins | One student's full record: every activity, 12-week trend, category breakdown, CSV |
| `/admin/settings` | teachers | Weekly star targets for future weeks |
| `/admin/teachers` | teachers | Add teachers, reset a teacher's password, remove a teacher |

## How it works

**Riyaz categories**, always in this order: Warmup, 7 Notes, Alankars, Bandish, Song (`src/lib/categories.ts`).
Each activity can carry an optional detail (exercise, swara pattern, alankar, bandish title + raag, song title).

**Sessions.** One session holds one or more activities. The session total is never stored: it is the sum of
its activities. 5 min Warmup + 10 min 7 Notes + 15 min Alankars is one session, three activities, 30 minutes.

**Live timer** (`src/lib/timer.ts`). Time is worked out from timestamps, not ticks. Only the active category
accrues time; switching closes the current stretch and opens the next; paused stretches never count. The
timer is kept in the browser's storage, so a refresh or a closed tab brings it back. Each live session has a
client ID, and the database returns the already-saved session if Finish is retried, so it is saved once.
The session is dated by India time when it started.

**Past practice.** The student picks a date (today or earlier: future dates are refused by the form, the
server and a database trigger) and enters minutes per category. Students can correct or delete their own
entries; totals and stars are always recalculated from the saved activities.

**Tanpura** (`src/components/tanpura.tsx`). The academy's original recordings (`public/tanpura/*.mp3`, one per
Sa, same file-to-scale mapping as the academy site) loop gaplessly with Web Audio, from 0.5 s to 45.5 s.
Play, Pause, Stop, volume and scale. The player sits in the student layout, so it keeps playing while
students switch categories and pages. It is independent of the timer: playing it adds no time and no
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
6. **Custom domain:** once the domain's nameservers point to Cloudflare, add it under the Worker's
   Settings → Domains & Routes.
7. Sign in as a teacher, import the roster CSV (a `name` and an `email` column) under **Students**, and tell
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
| `npm run test:e2e` | In a real browser against `npm run build && npx next start` with local Supabase: landing page, teacher and student sign-in, temporary passwords, sign-up and roster linking, teachers, roster import, live practice with refresh, pause and switching, tanpura looping across category changes, lost-reply retry, manual entries, corrections, access checks, reports and exports |
