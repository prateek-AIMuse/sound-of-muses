-- Sound of Muses Academy: accounts, teacher onboarding and payments.
-- Run once in the Supabase SQL editor (or with `supabase db push`).

create type public.user_role as enum ('student', 'teacher', 'admin');
create type public.teacher_status as enum ('pending', 'approved', 'rejected');
create type public.payment_status as enum ('created', 'paid', 'expired', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text,
  role public.user_role not null default 'student',
  teacher_status public.teacher_status,
  country text,                                    -- ISO 3166-1 alpha-2, detected at sign-up
  region text check (region in ('IN', 'INTL')),    -- pricing region; only an admin can change it later
  region_source text,                              -- 'header' | 'ip' | 'timezone' | 'default' | 'admin'
  created_at timestamptz not null default now()
);

create table public.teacher_applications (
  user_id uuid primary key references public.profiles on delete cascade,
  phone text,
  specialisation text not null,
  experience_years integer,
  about text,
  sample_url text,
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles,
  reviewed_at timestamptz,
  review_note text
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  program text not null,
  region text not null,
  currency text not null,
  amount integer not null,                         -- smallest unit: paise for INR, cents for USD
  razorpay_link_id text unique,
  short_url text,
  razorpay_payment_id text,
  status public.payment_status not null default 'created',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index payments_user_idx on public.payments (user_id, created_at desc);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Every new sign-up gets a profile. Teachers start as pending; nobody can sign up as an admin.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wants_teacher boolean := coalesce(new.raw_user_meta_data ->> 'account_type', 'student') = 'teacher';
begin
  insert into public.profiles (id, email, full_name, role, teacher_status)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    case when wants_teacher then 'teacher'::public.user_role else 'student'::public.user_role end,
    case when wants_teacher then 'pending'::public.teacher_status else null end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row-level security: people read their own rows and admins read everything.
-- There are no write policies: every write goes through the server with the service role key,
-- so nobody can change their own role, approval status, pricing region or payment status.
alter table public.profiles enable row level security;
alter table public.teacher_applications enable row level security;
alter table public.payments enable row level security;

create policy "read own profile or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "read own application or admin" on public.teacher_applications
  for select using (user_id = auth.uid() or public.is_admin());
create policy "read own payments or admin" on public.payments
  for select using (user_id = auth.uid() or public.is_admin());

-- Make the first admin after they have signed up (replace the email):
-- update public.profiles set role = 'admin', teacher_status = null where email = 'you@example.com';
