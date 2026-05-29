-- Multi-agent foundation: store all linked agent IDs per account.
alter table public.accounts
  add column if not exists agent_ids jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'accounts_agent_ids_array_check'
  ) then
    alter table public.accounts
      add constraint accounts_agent_ids_array_check
      check (jsonb_typeof(agent_ids) = 'array');
  end if;
end
$$;

comment on column public.accounts.agent_ids is
  'List of all agent IDs linked to this account (JSON array). Source of truth for multi-agent setup.';
