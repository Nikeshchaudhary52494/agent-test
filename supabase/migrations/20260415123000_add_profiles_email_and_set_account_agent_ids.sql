-- Add denormalized email on profiles for easier app reads.
alter table public.profiles
  add column if not exists email text;

-- Backfill profile emails from auth.users (source of truth).
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and (p.email is distinct from u.email);

-- Set multi-agent IDs for the provided account.
update public.accounts
set agent_ids = '[134214, 133396, 50345, 122924]'::jsonb
where id = 'f10ed43c-3ccd-4c77-a2d5-30d9d7fbb638';
