-- WhatsApp messages to students: when a teacher sets new riyaz (a goal, a practice plan, a new level),
-- and a reminder near the end of the week. Messages wait in an outbox and are sent every few minutes by
-- the server, which merges several changes for the same student into one message.

-- A student agrees to WhatsApp messages on the number on their record (WhatsApp requires an opt-in)
alter table public.students add column whatsapp_ok boolean not null default false;

create type public.message_kind as enum ('assignment', 'reminder');
create type public.message_status as enum ('pending', 'sending', 'sent', 'failed', 'skipped');

create table public.whatsapp_outbox (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students on delete cascade,
  kind public.message_kind not null,
  summary text not null check (length(summary) <= 500),   -- what's new, or the week so far
  week_start date not null,
  status public.message_status not null default 'pending',
  error text check (length(error) <= 500),
  wa_message_id text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,                                    -- when a sending run took it
  sent_at timestamptz
);
create index whatsapp_outbox_pending_idx on public.whatsapp_outbox (created_at) where status in ('pending', 'sending');
create index whatsapp_outbox_recent_idx on public.whatsapp_outbox (created_at desc);
create index whatsapp_outbox_student_idx on public.whatsapp_outbox (student_id);
-- One end-of-week reminder per student per week
create unique index whatsapp_outbox_one_reminder on public.whatsapp_outbox (student_id, week_start) where kind = 'reminder';

-- On and off switches, one row
create table public.messaging_settings (
  id boolean primary key default true check (id),
  assignments boolean not null default true,
  reminders boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.messaging_settings default values;

alter table public.whatsapp_outbox enable row level security;
alter table public.messaging_settings enable row level security;
-- Teachers see what was sent; only the server (service role) queues and sends
create policy "admins read messages" on public.whatsapp_outbox for select using ((select public.is_admin()));
create policy "admins read messaging settings" on public.messaging_settings for select using ((select public.is_admin()));
create policy "admins change messaging settings" on public.messaging_settings for update using ((select public.is_admin())) with check ((select public.is_admin()));
