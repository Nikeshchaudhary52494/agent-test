--THIS MIGRATION WAS RUN MANUALLY THROUGH SUPABASE SQL EDITOR AND THEREFORE DOES NOT APPEAR IN MIGRATION HISTORY--

-- ── campaign_status enum ──────────────────────────────────────────────────────
create type campaign_status as enum (
  'draft',       -- configuring
  'scheduled',   -- submitted to omnidim as scheduled
  'running',     -- submitted to omnidim, currently active
  'completed',   -- all calls finished
  'failed'       -- API submission failed
);

-- ── campaigns ────────────────────────────────────────────────────────────────
create table campaigns (
  id                  uuid        primary key default gen_random_uuid(),
  account_id          uuid        not null references accounts(id) on delete cascade,
  name                text        not null,
  omnidim_agent_id    text        not null,
  omnidim_agent_name  text,
  phone_number_id     uuid        references phone_numbers(id) on delete set null,
  omnidim_phone_id    int         not null,
  omnidim_bulk_id     text,       -- returned by Omnidim on /execute; used as idempotency check

  -- Execution
  concurrency_limit   int         not null default 1,

  -- Retry (must always be set; Omnidim requires retry_limit even when auto_retry=false)
  auto_retry          boolean     not null default false,
  auto_retry_schedule text        not null default 'immediately', -- immediately | next_day | scheduled_time
  retry_limit         int         not null default 1,             -- 1–10
  retry_days          int         not null default 0,
  retry_hours         int         not null default 0,

  -- Scheduling
  is_scheduled        boolean     not null default false,
  scheduled_datetime  timestamptz,
  timezone            text,

  status              campaign_status not null default 'draft',
  column_mapping      jsonb       not null default '{}',

  -- Aggregate stats (increment atomically in SQL, not application code)
  total_leads         int         not null default 0,
  leads_called        int         not null default 0,
  leads_completed     int         not null default 0,
  leads_failed        int         not null default 0,

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ── campaign_leads ───────────────────────────────────────────────────────────
create table campaign_leads (
  id            uuid        primary key default gen_random_uuid(),
  campaign_id   uuid        not null references campaigns(id) on delete cascade,
  lead_id       uuid        not null references leads(id) on delete cascade,
  account_id    uuid        not null references accounts(id) on delete cascade,

  -- Exact payload sent to Omnidim for this row
  -- Always includes phone_number, internal_lead_id, and any mapped prompt variables
  variables     jsonb       not null default '{}',

  status        lead_status not null default 'queued',
  activity_id   uuid        references lead_activities(id) on delete set null,
  error_message text,       -- populated from webhook on failure

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  unique (campaign_id, lead_id)
);

-- ── Indexes ──────────────────────────────────────────────────────────────────
create index idx_campaigns_account     on campaigns      (account_id);
create index idx_campaigns_status      on campaigns      (status);
create index idx_campaign_leads_camp   on campaign_leads (campaign_id);
create index idx_campaign_leads_status on campaign_leads (campaign_id, status);

-- ── RPC: increment_campaign_counter ──────────────────────────────────────────
create or replace function increment_campaign_counter(
  p_campaign_id uuid,
  p_field text
) returns void language plpgsql as $$
begin
  execute format(
    'update campaigns set %I = %I + 1, updated_at = now() where id = $1',
    p_field, p_field
  ) using p_campaign_id;
end;
$$;

-- ── RLS Policies ─────────────────────────────────────────────────────────────
alter table campaigns enable row level security;
alter table campaign_leads enable row level security;

create policy "campaigns_select_tenant" on campaigns for select using (account_id = (select account_id from profiles where id = auth.uid()));
create policy "campaigns_insert_tenant" on campaigns for insert with check (account_id = (select account_id from profiles where id = auth.uid()));
create policy "campaigns_update_tenant" on campaigns for update using (account_id = (select account_id from profiles where id = auth.uid()));
create policy "campaigns_delete_tenant" on campaigns for delete using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "campaign_leads_select_tenant" on campaign_leads for select using (account_id = (select account_id from profiles where id = auth.uid()));
create policy "campaign_leads_insert_tenant" on campaign_leads for insert with check (account_id = (select account_id from profiles where id = auth.uid()));
create policy "campaign_leads_update_tenant" on campaign_leads for update using (account_id = (select account_id from profiles where id = auth.uid()));
create policy "campaign_leads_delete_tenant" on campaign_leads for delete using (account_id = (select account_id from profiles where id = auth.uid()));
