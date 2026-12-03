-- Username and password sign-in. The tracker sends no emails.
--   * Each login is a Supabase user whose address is a placeholder made from the username
--     (<username>@users.riyaztracker.com). Nothing is ever sent to it.
--   * Students sign up themselves (first and last name, email, optional phone, username, password), or a
--     teacher creates their login from the roster. Accounts are created on the server with the service key;
--     public sign-ups through the API are switched off in the project's auth settings.
--   * Teachers are the rows of public.admins. A teacher adds other teachers from the Teachers page.

alter table public.students
  add column username text unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  add column phone text check (phone is null or char_length(phone) between 1 and 30),
  drop column invited_at;

alter table public.admins
  add column username text unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  add column full_name text,
  alter column email drop not null;
