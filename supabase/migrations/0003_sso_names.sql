-- Google and Microsoft sign-ins store the person's name as "full_name" or "name".
-- Keep the profile's name filled in whichever they send; everything else is unchanged from 0002.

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
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    case when wants_teacher then 'teacher'::public.user_role else 'student'::public.user_role end,
    case when wants_teacher then 'pending'::public.teacher_status else null end
  );
  return new;
end;
$$;
