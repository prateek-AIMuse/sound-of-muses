-- Teachers must use an academy email address (@soundofmusesacademy.com), which the academy creates.
-- A sign-up that asks for a teacher account from any other address becomes a student account.
-- If the academy's domain changes, update it here and in NEXT_PUBLIC_TEACHER_EMAIL_DOMAIN.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wants_teacher boolean :=
    coalesce(new.raw_user_meta_data ->> 'account_type', 'student') = 'teacher'
    and lower(new.email) like '%@soundofmusesacademy.com';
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
