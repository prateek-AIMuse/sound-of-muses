-- Faster row-level security. The rules are unchanged; only how they are evaluated changes.
-- Before, every row of practice called is_admin() (a lookup in admins) and can_read_student() again, so a
-- teacher's report over ten weeks of a 120-student academy took about 6 s instead of 0.2 s, and kept
-- slowing down as practice accumulated. Now:
--   * (select public.is_admin()) and (select auth.uid()) are worked out once per query, not once per row;
--   * a student's own roster entries are looked up once (my_student_ids) and matched by id.

create function public.my_student_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.students where user_id = auth.uid();
$$;
create function public.my_active_student_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.students where user_id = auth.uid() and archived_at is null;
$$;
grant execute on function public.my_student_ids() to authenticated;
grant execute on function public.my_active_student_ids() to authenticated;

-- admins and students
drop policy "admins read admins" on public.admins;
create policy "admins read admins" on public.admins for select using ((select public.is_admin()));

drop policy "students read own roster entries" on public.students;
create policy "students read own roster entries" on public.students
  for select using ((select public.is_admin()) or user_id = (select auth.uid()));
drop policy "admins manage roster" on public.students;
create policy "admins manage roster" on public.students
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- practice sessions: archived students can read but not write
drop policy "read own sessions" on public.practice_sessions;
create policy "read own sessions" on public.practice_sessions
  for select using ((select public.is_admin()) or student_id in (select public.my_student_ids()));
drop policy "add own sessions" on public.practice_sessions;
create policy "add own sessions" on public.practice_sessions
  for insert with check ((select public.is_admin()) or student_id in (select public.my_active_student_ids()));
drop policy "correct own sessions" on public.practice_sessions;
create policy "correct own sessions" on public.practice_sessions
  for update using ((select public.is_admin()) or student_id in (select public.my_active_student_ids()))
  with check ((select public.is_admin()) or student_id in (select public.my_active_student_ids()));
drop policy "delete own sessions" on public.practice_sessions;
create policy "delete own sessions" on public.practice_sessions
  for delete using ((select public.is_admin()) or student_id in (select public.my_active_student_ids()));

-- practice activities follow their session
drop policy "read own activities" on public.practice_activities;
create policy "read own activities" on public.practice_activities
  for select using ((select public.is_admin()) or exists (
    select 1 from public.practice_sessions s where s.id = session_id and s.student_id in (select public.my_student_ids())));
drop policy "write own activities" on public.practice_activities;
create policy "write own activities" on public.practice_activities
  for all using ((select public.is_admin()) or exists (
    select 1 from public.practice_sessions s where s.id = session_id and s.student_id in (select public.my_active_student_ids())))
  with check ((select public.is_admin()) or exists (
    select 1 from public.practice_sessions s where s.id = session_id and s.student_id in (select public.my_active_student_ids())));

-- targets, plans and goals
drop policy "everyone signed in reads targets" on public.star_targets;
create policy "everyone signed in reads targets" on public.star_targets for select using ((select auth.uid()) is not null);
drop policy "admins set targets" on public.star_targets;
create policy "admins set targets" on public.star_targets for all using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy "admins manage level plans" on public.level_exercises;
create policy "admins manage level plans" on public.level_exercises for all using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy "students read their own plan" on public.student_exercises;
create policy "students read their own plan" on public.student_exercises
  for select using ((select public.is_admin()) or student_id in (select public.my_student_ids()));
drop policy "admins manage student plans" on public.student_exercises;
create policy "admins manage student plans" on public.student_exercises for all using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy "read own and batch goals" on public.goals;
create policy "read own and batch goals" on public.goals for select using (
  (select public.is_admin())
  or student_id in (select public.my_student_ids())
  or level in (select s.level from public.students s where s.id in (select public.my_active_student_ids()))
);
drop policy "admins manage goals" on public.goals;
create policy "admins manage goals" on public.goals for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- Reports page through practice by date
create index if not exists practice_sessions_date_created_idx on public.practice_sessions (practice_date desc, created_at desc, id);
