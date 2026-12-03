# Sound of Muses Academy

The academy's website: a public home page with the Shruti tanpura and raag clock, plus logins for
students, teachers and admins, and fee payments through Razorpay in INR or USD.

The **Riyaz Tracker** (practice logging, tanpura and weekly stars) is a separate site with its own address,
sign-in and database, in [`riyaz-tracker/`](riyaz-tracker/README.md).

Built with Next.js 16 (App Router), Supabase (sign-in and Postgres) and Razorpay Payment Links.
Hosted on Cloudflare Workers (free plan) through the OpenNext adapter, deployed by
`.github/workflows/deploy-cloudflare.yml` on every push to `main`.
`vercel.json` switches off Vercel's automatic deployments for this repository: Vercel's free plan
doesn't allow commercial use, and the site lives on Cloudflare.

## What's where

| Path | What it is |
| --- | --- |
| `/` | Home page: Shruti tanpura (recorded loops in `public/tanpura/`), raag clock, programmes, contact |
| `/register` | Student sign-up. Any personal email works (Gmail, Outlook, iCloud…) |
| `/register/teacher` | Teacher application. The account stays **pending** until an admin approves it |
| `/login`, `/forgot-password` | Log in and password reset for everyone |
| `/student` | Fees in the student's regional currency, Pay button, payment history |
| `/teacher` | Application status; the teacher space once approved |
| `/admin` | Approve or reject teachers, change a student's pricing region, see payments |
| `/api/razorpay/webhook` | Marks payments as paid, expired or cancelled |

## How access works

- **Students** sign up at `/register` with any email (Gmail, Outlook, iCloud…), confirm it from the
  link Supabase sends, and land in `/student`.
- **Teachers** use an academy address on `@soundofmusesacademy.com`, which the academy creates for them.
  Either an admin invites them from `/admin` (approved straight away; they choose a password from the
  email), or they apply at `/register/teacher` and stay **pending** until an admin approves them.
  A teacher sign-up from any other domain is refused by the form, and the database turns it into a
  student account anyway (`supabase/migrations/0002_teacher_domain.sql`).
- **Admins** log in at `/login` like everyone else. Put their emails, comma-separated, in the
  `ADMIN_EMAILS` secret: those accounts become admins on their first confirmed login. Nobody can sign
  up as an admin. (Without `ADMIN_EMAILS`, make one in the Supabase SQL editor:
  `update public.profiles set role = 'admin', teacher_status = null where email = 'you@example.com';`)
- **Admin powers** (`/admin` → All accounts → Manage): change anyone's role, approve or revoke a
  teacher, email a password reset link, suspend or restore login, and delete an account. Accounts with
  paid fees can't be deleted (suspend them instead), and admins can't change, suspend or delete their
  own account. An email in `ADMIN_EMAILS` is made admin again at its next login.
- Row-level security lets people read only their own rows (admins read everything). All writes go
  through the server with the service role key, so nobody can change their own role, approval,
  pricing region or payment status.

## How regional pricing works

At sign-up the server works out the student's country, in this order: Cloudflare's geolocation of the
request (`request.cf.country`), a country header, an IP lookup (ipapi.co), then the browser's time zone. India gets INR pricing; everywhere else gets USD. The region is stored on the
profile and does not change with later visits or VPNs; an admin can override it from `/admin`.

Fees live in `src/lib/pricing.ts`: every programme costs ₹5,000 per 4 classes in India and
US$100 per 4 classes everywhere else.

When a student clicks Pay, the server creates a Razorpay Payment Link for that student, programme and
currency, and sends them to it. The result is recorded twice: when Razorpay sends the student back to
`/student/payment-complete` (signature checked), and by the webhook (signature checked).

## Setup

1. **Supabase.** Create a project at supabase.com. In the SQL editor run
   `supabase/migrations/0001_accounts_and_payments.sql`, then `0002_teacher_domain.sql` and
   `0003_sso_names.sql`.
   Under Authentication → URL Configuration, set
   the Site URL to your domain and add `https://<your-domain>/**` to the redirect URLs (covers
   `/auth/callback` for sign-up and resets, and `/auth/update-password` for teacher invitations).
   For real email volume, set up custom SMTP (Authentication → Emails); the built-in sender is rate-limited.
2. **Razorpay.** Create API keys. Enable international payments (Account & Settings) so USD links work.
   Add a webhook to `https://<your-domain>/api/razorpay/webhook` for `payment_link.paid`,
   `payment_link.expired` and `payment_link.cancelled`, with a secret.
3. **Google and Microsoft sign-in (optional).** The login and student sign-up pages offer
   "Continue with Google" and "Continue with Microsoft" (Outlook, Hotmail and Live accounts). A first
   sign-in creates a student account; teachers are invited or apply as before. Until a provider is
   switched on, its button shows "sign-in isn't available right now".
   - **Google:** in Google Cloud Console create an OAuth client (type *Web application*) with the
     redirect URI `https://<your-project>.supabase.co/auth/v1/callback`. Paste its client ID and secret
     into Supabase → Authentication → Sign In / Providers → Google, and enable it.
   - **Microsoft:** in Azure portal → App registrations → New registration, choose *Accounts in any
     organizational directory and personal Microsoft accounts*, and add the same Supabase callback as a
     Web redirect URI. Create a client secret, then in Supabase → Providers → Azure paste the
     Application (client) ID and the secret *value*, keep the tenant URL as
     `https://login.microsoftonline.com/common`, and enable it.
   - Run `supabase/migrations/0003_sso_names.sql` so names from Google and Microsoft are saved.
4. **Cloudflare.** Create a free account at dash.cloudflare.com and open Workers & Pages once so your
   `*.workers.dev` subdomain is set up. Create an API token from the **Edit Cloudflare Workers**
   template and note your Account ID.
5. **Keys.** Copy `.env.example` to `.env.local` for `npm run dev`, or `.dev.vars.example` to `.dev.vars`
   for `npm run preview`. For production:
   - GitHub → Settings → Secrets and variables → Actions: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
     `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`
     (the `NEXT_PUBLIC_` values are built into the site, so the workflow needs them).
   - Cloudflare → Workers & Pages → soundofmuses → Settings → Variables and Secrets (as **Secrets**):
     `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
     and `ADMIN_EMAILS` (the admins' emails, comma-separated). Add them as **Secret** (encrypted).
     `wrangler.jsonc` sets `keep_vars` so plain-text variables added in the dashboard also survive deploys.
     The Worker exists after the first deploy; or set them earlier with `npx wrangler secret put NAME`.
6. **Domain (optional).** In the Worker's Settings → Domains & Routes, add a custom domain such as
   `soundofmusesacademy.com` (the domain must be on Cloudflare DNS). Update `NEXT_PUBLIC_SITE_URL`
   and the Supabase redirect URLs to match.

Until the keys are set the site still builds and the home page works; the login forms say sign-in
isn't set up yet.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run preview  # Cloudflare build, served by Wrangler at http://localhost:8787
npm run deploy   # build and deploy to Cloudflare from your machine (after `npx wrangler login`)
```
