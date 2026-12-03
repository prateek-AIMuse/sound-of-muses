-- Riyaz exercises (sub-categories), student levels, practice plans assigned by teachers, and goals.
--   * Categories: Warmup, Bandish, Alaap, Taan, Song. Each activity is one exercise within a category.
--     Practice logged before exercises existed keeps its category with no exercise ("general").
--   * Students are Beginner, Intermediate or Advanced. Each level has a practice plan (its exercises);
--     a teacher can give one student a custom plan instead. Students see only their plan's exercises.
--   * Goals are set by teachers for a whole level (batch goals) or, for Advanced students only, for one
--     student (personal goals). Progress is worked out from practice, never stored.

-- ---------- Exercises ----------
create function public.exercise_category(ex text) returns text
language sql immutable as $$
  select case ex
    when 'seven_notes' then 'warmup' when 'om_riyaaz' then 'warmup' when 'hmm_riyaaz' then 'warmup'
    when 'lip_trill' then 'warmup' when 'alankars' then 'warmup'
    when 'sthayi' then 'bandish' when 'antara' then 'bandish'
    when 'swar_vistar' then 'alaap' when 'bandish_alaap' then 'alaap'
    when 'taan_without_tabla' then 'taan' when 'taan_with_tabla' then 'taan'
    when 'dynamics' then 'song' when 'feeling' then 'song' when 'breathing' then 'song' when 'karaoke' then 'song'
  end;
$$;

alter table public.practice_activities add column exercise text;
alter table public.practice_activities alter column category type text using category::text;
-- 7 Notes and Alankars were categories; they are now Warmup exercises
update public.practice_activities set exercise = category, category = 'warmup' where category in ('seven_notes', 'alankars');
alter table public.practice_activities
  add constraint practice_activities_category_check check (category in ('warmup', 'bandish', 'alaap', 'taan', 'song')),
  add constraint practice_activities_exercise_check check (exercise is null or public.exercise_category(exercise) = category);
create unique index practice_activities_once_per_session on public.practice_activities (session_id, category, coalesce(exercise, ''));

-- Saving now takes { category?, exercise?, detail?, raag?, seconds } per activity; the category follows the exercise
create or replace function public.save_practice_session(p jsonb) returns uuid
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

  insert into practice_activities (session_id, position, category, exercise, detail, raag, seconds)
  select sid, (t.ord - 1)::smallint,
         coalesce(exercise_category(nullif(t.a ->> 'exercise', '')), t.a ->> 'category'),
         nullif(t.a ->> 'exercise', ''),
         nullif(btrim(t.a ->> 'detail'), ''), nullif(btrim(t.a ->> 'raag'), ''), (t.a ->> 'seconds')::int
  from jsonb_array_elements(p -> 'activities') with ordinality as t(a, ord);

  return sid;
end;
$$;

drop type public.riyaz_category;

-- ---------- Levels and practice plans ----------
create type public.student_level as enum ('beginner', 'intermediate', 'advanced');
alter table public.students
  add column level public.student_level not null default 'beginner',
  add column custom_plan boolean not null default false;  -- true: student_exercises, not the level's plan

create table public.level_exercises (
  level public.student_level not null,
  exercise text not null check (public.exercise_category(exercise) is not null),
  primary key (level, exercise)
);
create table public.student_exercises (
  student_id uuid not null references public.students on delete cascade,
  exercise text not null check (public.exercise_category(exercise) is not null),
  primary key (student_id, exercise)
);

insert into public.level_exercises (level, exercise)
select 'beginner'::public.student_level, unnest(array['seven_notes','om_riyaaz','hmm_riyaaz','lip_trill','alankars','sthayi','breathing','feeling'])
union all
select 'intermediate'::public.student_level, unnest(array['seven_notes','om_riyaaz','hmm_riyaaz','lip_trill','alankars','sthayi','antara','swar_vistar','taan_without_tabla','dynamics','feeling','breathing','karaoke'])
union all
select 'advanced'::public.student_level, unnest(array['seven_notes','om_riyaaz','hmm_riyaaz','lip_trill','alankars','sthayi','antara','swar_vistar','bandish_alaap','taan_without_tabla','taan_with_tabla','dynamics','feeling','breathing','karaoke']);

alter table public.level_exercises enable row level security;
alter table public.student_exercises enable row level security;
create policy "signed-in people read level plans" on public.level_exercises for select to authenticated using (true);
create policy "admins manage level plans" on public.level_exercises for all using (public.is_admin()) with check (public.is_admin());
create policy "students read their own plan" on public.student_exercises for select using (public.can_read_student(student_id));
create policy "admins manage student plans" on public.student_exercises for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Goals ----------
create type public.goal_kind as enum ('daily_minutes', 'total_minutes', 'practice_days');

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  level public.student_level,                                        -- a batch goal for everyone at this level
  student_id uuid references public.students on delete cascade,      -- or a personal goal (Advanced students)
  kind public.goal_kind not null,
  target integer not null check (target between 1 and 100000),       -- minutes, or days for practice_days
  category text check (category in ('warmup', 'bandish', 'alaap', 'taan', 'song')),
  exercise text check (exercise is null or public.exercise_category(exercise) is not null),
  starts_on date not null,
  ends_on date not null,
  title text check (length(title) <= 120),
  note text check (length(note) <= 500),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  constraint goals_for_one check ((level is null) <> (student_id is null)),
  constraint goals_dates check (ends_on >= starts_on and ends_on - starts_on <= 366)
);
create index goals_student_idx on public.goals (student_id);
create index goals_level_idx on public.goals (level);

-- Personal goals are for the Advanced batch
create function public.personal_goals_advanced_only() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.student_id is not null and (select level from students where id = new.student_id) is distinct from 'advanced' then
    raise exception 'Personal goals are for Advanced students' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger goals_personal_advanced before insert or update on public.goals
  for each row execute function public.personal_goals_advanced_only();

alter table public.goals enable row level security;
create policy "read own and batch goals" on public.goals for select using (
  public.is_admin()
  or (student_id is not null and public.can_read_student(student_id))
  or (level is not null and exists (select 1 from public.students s where s.user_id = auth.uid() and s.archived_at is null and s.level = goals.level))
);
create policy "admins manage goals" on public.goals for all using (public.is_admin()) with check (public.is_admin());
