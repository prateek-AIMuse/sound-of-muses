-- Sound of Muses Riyaz Tracker: roster, practice sessions, weekly star targets.
-- Run once in the SQL editor of the tracker's own Supabase project (or `supabase db push`).
--
-- Access rules, enforced here with row-level security:
--   * A student sees and changes only the practice of the roster entries linked to their login.
--   * Admins (people in public.admins, filled from ADMIN_EMAILS at sign-in) see and change everything.
--   * Nobody can sign up into the roster: only admins add students.

-- ---------- Types ----------
create type public.riyaz_category as enum ('warmup', 'seven_notes', 'alankars', 'bandish', 'song');
create type public.session_source as enum ('live', 'manual');

-- The academy's day boundary: weeks run Monday to Sunday in India.
create function public.today_ist() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ---------- Admins ----------
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  email text not null,
  added_at timestamptz not null default now()
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Roster ----------
-- Each student has their own id (and a short code such as S0007), so two students with the same name,
-- or siblings who share a parent's email, are tracked separately.
create sequence public.student_code_seq;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('S' || lpad(nextval('public.student_code_seq')::text, 4, '0')),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  user_id uuid references auth.users on delete set null,     -- linked at the student's first sign-in
  enrolled_on date not null default public.today_ist(),      -- first week the student counts in reports
  archived_at timestamptz,                                   -- archived students keep their history
  is_demo boolean not null default false,
  invited_at timestamptz,
  created_at timestamptz not null default now()
);
create index students_email_idx on public.students (email);
create index students_user_idx on public.students (user_id);

-- ---------- Practice ----------
create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students on delete cascade,
  client_id uuid unique,                     -- set by the live timer, so a retried "Finish" saves once
  source public.session_source not null,
  practice_date date not null,               -- date in Asia/Kolkata
  started_at timestamptz,
  ended_at timestamptz,
  notes text check (length(notes) <= 2000),
  tanpura_scale text check (tanpura_scale in ('C','Csharp','D','Dsharp','E','F','Fsharp','G','Gsharp','A','Asharp','B')),
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create index practice_sessions_student_date_idx on public.practice_sessions (student_id, practice_date);
create index practice_sessions_date_idx on public.practice_sessions (practice_date);

-- A session's total is never stored: it is the sum of its activities.
create table public.practice_activities (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions on delete cascade,
  position smallint not null,
  category public.riyaz_category not null,
  detail text check (length(detail) <= 200),  -- exercise, swara pattern, alankar, bandish title or song title
  raag text check (length(raag) <= 80),       -- Bandish only
  seconds integer not null check (seconds between 1 and 86400),
  unique (session_id, position)
);
create index practice_activities_session_idx on public.practice_activities (session_id);

-- No practice in the future (by the academy's clock).
create function public.practice_not_in_future() returns trigger
language plpgsql as $$
begin
  if new.practice_date > public.today_ist() then
    raise exception 'Practice can''t be logged for a future date' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger practice_sessions_not_future before insert or update on public.practice_sessions
  for each row execute function public.practice_not_in_future();

-- ---------- Weekly star targets ----------
-- One row per change. The target for a week is the latest row whose week_start is on or before it,
-- so changing the targets never rewrites the stars of weeks already gone.
create table public.star_targets (
  week_start date primary key check (extract(isodow from week_start) = 1),
  practice_days integer not null check (practice_days between 1 and 7),
  weekly_minutes integer not null check (weekly_minutes between 1 and 10080),
  set_by uuid references auth.users on delete set null,
  set_at timestamptz not null default now()
);
insert into public.star_targets (week_start, practice_days, weekly_minutes) values ('2020-01-06', 3, 45);

create function public.star_targets_future_only() returns trigger
language plpgsql as $$
declare this_week date := public.today_ist() - (extract(isodow from public.today_ist())::int - 1);
begin
  if (tg_op = 'DELETE' and old.week_start <= this_week) or (tg_op <> 'DELETE' and new.week_start <= this_week) then
    raise exception 'Targets can only change for future weeks' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger star_targets_future_only before insert or update or delete on public.star_targets
  for each row execute function public.star_targets_future_only();

-- ---------- Row-level security ----------
alter table public.admins enable row level security;
alter table public.students enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.practice_activities enable row level security;
alter table public.star_targets enable row level security;

create policy "admins read admins" on public.admins for select using (public.is_admin());

create policy "students read own roster entries" on public.students
  for select using (user_id = auth.uid() or public.is_admin());
create policy "admins manage roster" on public.students
  for all using (public.is_admin()) with check (public.is_admin());

-- Practice belongs to a roster entry linked to the signed-in login; archived students can read but not write.
create function public.can_write_student(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.students where id = sid and user_id = auth.uid() and archived_at is null);
$$;
create function public.can_read_student(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.students where id = sid and user_id = auth.uid());
$$;

create policy "read own sessions" on public.practice_sessions
  for select using (public.can_read_student(student_id));
create policy "add own sessions" on public.practice_sessions
  for insert with check (public.can_write_student(student_id));
create policy "correct own sessions" on public.practice_sessions
  for update using (public.can_write_student(student_id)) with check (public.can_write_student(student_id));
create policy "delete own sessions" on public.practice_sessions
  for delete using (public.can_write_student(student_id));

create policy "read own activities" on public.practice_activities
  for select using (exists (select 1 from public.practice_sessions s where s.id = session_id and public.can_read_student(s.student_id)));
create policy "write own activities" on public.practice_activities
  for all using (exists (select 1 from public.practice_sessions s where s.id = session_id and public.can_write_student(s.student_id)))
  with check (exists (select 1 from public.practice_sessions s where s.id = session_id and public.can_write_student(s.student_id)));

create policy "everyone signed in reads targets" on public.star_targets
  for select using (auth.uid() is not null);
create policy "admins set targets" on public.star_targets
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Saving a session ----------
-- Saves a session and its activities in one transaction, as the signed-in person (row-level security applies).
--   p = { id?, client_id?, student_id, source, practice_date, started_at?, ended_at?, notes?, tanpura_scale?,
--         activities: [{ category, detail?, raag?, seconds }] }
-- With "id" it replaces that session's activities (a correction). With a "client_id" that was already saved
-- it returns the saved session unchanged, so retrying "Finish" never saves twice.
create function public.save_practice_session(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  sid uuid := nullif(p ->> 'id', '')::uuid;
  cid uuid := nullif(p ->> 'client_id', '')::uuid;
  existing uuid;
begin
  if jsonb_typeof(p -> 'activities') <> 'array' or jsonb_array_length(p -> 'activities') = 0 then
    raise exception 'Add at least one activity with some time' using errcode = 'check_violation';
  end if;

  if sid is null and cid is not null then
    select id into existing from practice_sessions where client_id = cid;
    if existing is not null then return existing; end if;
  end if;

  if sid is null then
    begin
      insert into practice_sessions (student_id, client_id, source, practice_date, started_at, ended_at, notes, tanpura_scale)
      values ((p ->> 'student_id')::uuid, cid, (p ->> 'source')::session_source, (p ->> 'practice_date')::date,
              nullif(p ->> 'started_at', '')::timestamptz, nullif(p ->> 'ended_at', '')::timestamptz,
              nullif(btrim(p ->> 'notes'), ''), nullif(p ->> 'tanpura_scale', ''))
      returning id into sid;
    exception when unique_violation then
      -- Another copy of the same "Finish" got there first
      select id into existing from practice_sessions where client_id = cid;
      if existing is not null then return existing; end if;
      raise;
    end;
  else
    update practice_sessions set
      practice_date = (p ->> 'practice_date')::date,
      notes = nullif(btrim(p ->> 'notes'), ''),
      tanpura_scale = nullif(p ->> 'tanpura_scale', ''),
      edited_at = now()
    where id = sid;
    if not found then
      raise exception 'That practice entry wasn''t found' using errcode = 'no_data_found';
    end if;
    delete from practice_activities where session_id = sid;
  end if;

  insert into practice_activities (session_id, position, category, detail, raag, seconds)
  select sid, (t.ord - 1)::smallint, (t.a ->> 'category')::riyaz_category,
         nullif(btrim(t.a ->> 'detail'), ''), nullif(btrim(t.a ->> 'raag'), ''), (t.a ->> 'seconds')::int
  from jsonb_array_elements(p -> 'activities') with ordinality as t(a, ord);

  return sid;
end;
$$;

revoke all on function public.save_practice_session(jsonb) from anon;
grant execute on function public.save_practice_session(jsonb) to authenticated;

-- Each student's most recent practice date, for the admin roster (row-level security still applies)
create view public.student_last_practice with (security_invoker = true) as
  select student_id, max(practice_date) as last_practice from public.practice_sessions group by student_id;
grant select on public.student_last_practice to authenticated;
