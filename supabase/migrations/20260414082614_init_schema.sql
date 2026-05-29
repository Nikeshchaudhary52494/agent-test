-- ============================================================
--  VoiceAI — Supabase PostgreSQL Schema
--  Multi-tenant outbound calling platform
--  ============================================================
--  Order: extensions → enums → tables → indexes → triggers →
--         RLS policies → seed data
-- ============================================================


-- ─────────────────────────────────────────────
-- 0. Extensions
-- ─────────────────────────────────────────────
create extension if not exists "pgcrypto";      -- gen_random_uuid()
create extension if not exists "moddatetime";   -- auto updated_at


-- ============================================================
-- 1. ENUMS
-- ============================================================

-- ── Integration status ────────────────────────────────────
--  provider is now text FK → integration_catalog (no enum needed)
create type integration_status as enum ('active', 'inactive', 'error');

-- ── Phone numbers ─────────────────────────────────────────
--  provider is now text + CHECK (no enum needed — easily extended)
create type phone_status as enum ('active', 'inactive', 'released');

-- ── Leads ─────────────────────────────────────────────────
create type lead_status as enum (
  'queued',       -- waiting to be called
  'calling',      -- call currently in progress
  'completed',    -- all steps finished
  'failed',       -- hard failure
  'pending',      -- post-call steps still running
  'qualified',    -- marked qualified by agent/AI
  'disqualified', -- not a fit
  'callback'      -- scheduled for follow-up
);

-- ── Lead Activities — stage ───────────────────────────────
create type activity_stage as enum (
  'pre_call',   -- setup, queueing, number assignment
  'call',       -- the live call event itself
  'post_call'   -- automations after the call
);

-- ── Lead Activities — event types ─────────────────────────
--  Event types are rows in event_type_catalog, not enums.
--  New events = INSERT there; no schema migration.

-- ── Lead Activities — execution status ────────────────────
create type activity_status as enum (
  'pending',      -- not yet started
  'queued',       -- queued by worker
  'in_progress',  -- currently executing
  'completed',    -- done successfully
  'failed',       -- error occurred
  'skipped'       -- intentionally bypassed (e.g. no_answer → skip crm_save)
);

-- ── Call-specific sub-types ───────────────────────────────
create type call_direction as enum ('outbound', 'inbound');
create type call_outcome   as enum (
  'interested', 'not_interested', 'callback',
  'voicemail', 'no_answer', 'failed'
);


-- ============================================================
-- 2. TABLES
-- ============================================================

-- ── Accounts (tenant root) ────────────────────────────────
create table accounts (
  id          uuid primary key default gen_random_uuid(),
  name        text        not null,
  slug        text        not null unique,
  website     text,
  logo_url    text,
  industry    text,
  agent_ids   jsonb       not null default '[]'::jsonb
              check (jsonb_typeof(agent_ids) = 'array'),
  timezone    text        not null default 'UTC',
  created_at  timestamptz not null default now()
);

comment on table accounts is 'Organisation / tenant root record.';
comment on column accounts.agent_ids is
  'List of all agent IDs linked to this account (JSON array). Source of truth for multi-agent setup.';


-- ── Profiles ──────────────────────────────────────────────
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  account_id  uuid      not null references accounts(id) on delete cascade,
  email       text,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now()
);

comment on table profiles is 'One profile per auth.users row; links the user to their tenant account.';
comment on column profiles.email is
  'Denormalized copy of auth.users.email for profile reads. auth.users remains source of truth.';


-- ── Integration Catalog ───────────────────────────────────
--
--  Reference / lookup table — the source of truth for which
--  integration providers the platform supports. Adding a new
--  integration is a single INSERT here; no enum migration needed.
--
create table integration_catalog (
  provider      text primary key,       -- canonical slug: 'gmail', 'outlook', …
  display_name  text not null,
  category      text not null,          -- 'Email' | 'CRM' | 'Messaging'
  description   text,
  icon_url      text,
  created_at    timestamptz not null default now()
);

comment on table integration_catalog is
  'Registry of all supported third-party integration providers. '
  'New providers are added as rows here — no schema changes required.';

comment on column integration_catalog.provider is 'Canonical slug used in integrations.provider FK.';
comment on column integration_catalog.category is 'UI grouping: Email | CRM | Messaging';


-- ── Event Type Catalog ────────────────────────────────────
--
--  Reference table defining all valid event types per lifecycle stage.
--  Adding a new event (e.g. a new post-call integration) is a single
--  INSERT — no enum migration, no schema change.
--
--  The composite UNIQUE (stage, event_type) enables a composite FK
--  from lead_activities, so the DB enforces stage ↔ event_type
--  consistency — impossible to create a 'crm_save' with stage='pre_call'.
--
create table event_type_catalog (
  event_type   text           not null,
  stage        activity_stage not null,
  display_name text           not null,
  description  text,
  created_at   timestamptz    not null default now(),
  primary key (event_type),
  unique (stage, event_type)
);

comment on table event_type_catalog is
  'Registry of all valid event types per lifecycle stage. '
  'New event types are added as rows — no schema changes required.';
comment on column event_type_catalog.event_type is 'Canonical slug used as FK in lead_activities.event_type.';
comment on column event_type_catalog.stage      is 'Which activity_stage this event belongs to. Enforced via composite FK.';


-- ── Integrations ──────────────────────────────────────────
--
--  One row per (account, provider) pair.
--  provider is a text FK → integration_catalog; never an enum.
--
create table integrations (
  id              uuid primary key default gen_random_uuid(),
  account_id      uuid               not null references accounts(id)            on delete cascade,
  provider        text               not null references integration_catalog(provider),
  status          integration_status not null default 'inactive',
  config          jsonb              not null default '{}',   -- API keys / tokens, encrypted at app level
  last_synced_at  timestamptz,
  created_at      timestamptz        not null default now(),
  unique (account_id, provider)
);

comment on table integrations is 'Third-party service connections enabled per account (one row per provider).';
comment on column integrations.provider is 'FK → integration_catalog.provider. Text — not an enum.';
comment on column integrations.config   is 'Provider-specific credentials / webhook URLs. Encrypted at the application layer.';


-- ── Phone Numbers ─────────────────────────────────────────
--
--  provider is text + CHECK — drop the phone_provider enum.
--  Each number is provisioned through exactly one provider.
--
create table phone_numbers (
  id            uuid         primary key default gen_random_uuid(),
  account_id    uuid         not null references accounts(id) on delete cascade,
  number        text         not null,   -- E.164 format e.g. +14155552671
  label         text,
  provider      text         not null default 'twilio'
                             check (provider in ('twilio', 'vonage', 'plivo', 'telnyx', 'custom')),
  status        phone_status not null default 'active',
  created_at    timestamptz  not null default now(),
  unique (account_id, number)
);

comment on table phone_numbers is 'Provisioned or imported phone numbers owned by an account.';
comment on column phone_numbers.provider is 'Telephony provider. Text + CHECK — add new providers by updating the CHECK.';
comment on column phone_numbers.number   is 'E.164 formatted phone number, e.g. +14155552671.';


-- ── Contacts ──────────────────────────────────────────────
--
--  source → sources text[]
--  A contact can originate from multiple places (e.g. CSV import
--  AND later synced from HubSpot). GIN index enables fast @> queries.
--  The CHECK keeps values in the allowed set; adding a new source
--  requires only an ALTER TABLE … USING expression, no enum type change.
--
create table contacts (
  id          uuid        primary key default gen_random_uuid(),
  account_id  uuid        not null references accounts(id) on delete cascade,
  full_name   text        not null,
  phone       text        not null,   -- E.164
  email       text,
  company     text,
  title       text,
  sources     text[]      not null default '{}'
              check (sources <@ array['manual','csv','crm','api','zapier','webhook']),
  tags        text[]      not null default '{}',
  metadata    jsonb       not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (account_id, phone)
);

comment on table contacts is 'People being called — the universal contact book.';
comment on column contacts.sources is
  'Multi-value origin tracking. text[] + GIN index. '
  'Allowed values: manual, csv, crm, api, zapier, webhook. '
  'Use @> for containment: WHERE sources @> ''{csv}''.';
comment on column contacts.tags     is 'Free-form tags for segmentation.';
comment on column contacts.metadata is 'Flexible bag for any extra import-time context.';


-- ── Leads ─────────────────────────────────────────────────
create table leads (
  id                  uuid        primary key default gen_random_uuid(),
  account_id          uuid        not null references accounts(id)      on delete cascade,
  contact_id          uuid        not null references contacts(id)      on delete cascade,
  assigned_number_id  uuid                 references phone_numbers(id) on delete set null,
  status              lead_status not null default 'queued',
  agent_name          text,
  qualification_score int         check (qualification_score between 0 and 100),
  notes               text,
  metadata            jsonb       not null default '{}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (account_id, contact_id)
);

comment on table leads is 'A contact that has been queued for outbound outreach.';


-- ── Lead Activities (unified pre/during/post-call log) ────
--
--  Every significant event in a lead's lifecycle is a row here.
--  Multiple events per stage per lead are expected (one-to-many).
--
--  EVENT TYPE DESIGN
--  ─────────────────
--  A single event_type text column (FK → event_type_catalog) replaces
--  the old three sparse enum columns. A composite FK on (stage, event_type)
--  enforces stage ↔ event_type consistency at the database level.
--
--  Adding a new post-call workflow (e.g. a new CRM) = INSERT into
--  event_type_catalog. Zero schema changes.
--
--  CALL-SPECIFIC COLUMNS
--  ─────────────────────
--  direction, duration_seconds, recording_url, transcript, outcome are
--  meaningful only when stage = 'call'. All remain nullable; application
--  code populates them on call rows.
--
create table lead_activities (
  id               uuid            primary key default gen_random_uuid(),
  account_id       uuid            not null references accounts(id)      on delete cascade,
  lead_id          uuid            not null references leads(id)          on delete cascade,
  contact_id       uuid            not null references contacts(id)       on delete cascade,

  -- What happened
  stage            activity_stage  not null,
  event_type       text            not null,

  -- Composite FK: DB enforces that event_type is valid for the given stage
  foreign key (stage, event_type) references event_type_catalog(stage, event_type),

  -- Execution status of this activity step
  status           activity_status not null default 'pending',

  -- Call-specific fields (null for pre/post-call rows)
  phone_number_id  uuid            references phone_numbers(id) on delete set null,
  direction        call_direction,
  duration_seconds int,
  recording_url    text,
  transcript       text,
  outcome          call_outcome,

  -- Failure info (used by call and post-call steps)
  error            text,

  -- Flexible extra data (provider response, message body, worker job IDs, etc.)
  metadata         jsonb           not null default '{}',

  -- Timing
  started_at       timestamptz,
  ended_at         timestamptz,
  created_at       timestamptz     not null default now()
);

comment on table lead_activities is
  'Unified timeline of every pre-call, call, and post-call event for a lead. '
  'Multiple events per stage per lead (one-to-many). Extensible via event_type_catalog.';

comment on column lead_activities.stage      is 'Lifecycle stage: pre_call | call | post_call.';
comment on column lead_activities.event_type is 'FK → event_type_catalog. Text — not an enum. Stage consistency enforced by composite FK.';
comment on column lead_activities.status     is 'Execution status of this activity step.';
comment on column lead_activities.metadata   is 'Flexible bag: provider API response, message content, job IDs, etc.';


-- ── Metrics (daily roll-ups) ──────────────────────────────
create table metrics (
  id                    uuid primary key default gen_random_uuid(),
  account_id            uuid         not null references accounts(id) on delete cascade,
  date                  date         not null,
  total_leads           int          not null default 0,
  calls_made            int          not null default 0,
  calls_connected       int          not null default 0,
  calls_failed          int          not null default 0,
  qualified             int          not null default 0,
  disqualified          int          not null default 0,
  avg_duration_seconds  numeric(8,2) not null default 0,
  created_at            timestamptz  not null default now(),
  unique (account_id, date)
);

comment on table metrics is 'Pre-aggregated daily stats per account for fast dashboard queries.';


-- ============================================================
-- 3. INDEXES
-- ============================================================

-- ── Tenant isolation (every query filters by account_id) ──
create index idx_profiles_account        on profiles        (account_id);
create index idx_integrations_account    on integrations    (account_id);
create index idx_phone_numbers_account   on phone_numbers   (account_id);
create index idx_contacts_account        on contacts        (account_id);
create index idx_leads_account           on leads           (account_id);
create index idx_lead_activities_account on lead_activities (account_id);
create index idx_metrics_account         on metrics         (account_id);

-- ── contacts — sources GIN (containment queries) ──────────
--  Enables: WHERE sources @> '{csv}' or sources && '{crm, api}'
create index idx_contacts_sources         on contacts using gin(sources);

-- ── Hot-path query indexes ─────────────────────────────────
create index idx_contacts_phone           on contacts (phone);
create index idx_contacts_account_created on contacts (account_id, created_at desc);

create index idx_leads_status             on leads (status);
create index idx_leads_contact            on leads (contact_id);
create index idx_leads_account_updated    on leads (account_id, updated_at desc);

-- ── lead_activities — timeline queries ────────────────────
create index idx_activities_lead          on lead_activities (lead_id);
create index idx_activities_lead_stage    on lead_activities (lead_id, stage);
-- event_type queries (covers "find all crm_save rows for a lead", etc.)
create index idx_activities_event_type    on lead_activities (lead_id, event_type);
create index idx_activities_stage_type    on lead_activities (lead_id, stage, event_type);
create index idx_activities_status        on lead_activities (status);
create index idx_activities_created       on lead_activities (account_id, created_at desc);

-- ── Metrics ───────────────────────────────────────────────
create index idx_metrics_account_date on metrics (account_id, date desc);


-- ============================================================
-- 4. TRIGGERS
-- ============================================================

-- Keep profiles.email synced with auth.users.email.
create or replace function public.sync_profile_email_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id
    and (email is distinct from new.email);

  return new;
end;
$$;

create trigger trg_sync_profile_email_from_auth
  after insert or update of email on auth.users
  for each row execute function public.sync_profile_email_from_auth();

create trigger trg_contacts_updated_at
  before update on contacts
  for each row execute function moddatetime(updated_at);

create trigger trg_leads_updated_at
  before update on leads
  for each row execute function moddatetime(updated_at);


-- ============================================================
-- 5. ROW-LEVEL SECURITY
-- ============================================================

-- ── Enable RLS ────────────────────────────────────────────
alter table integration_catalog enable row level security;
alter table event_type_catalog  enable row level security;
alter table accounts            enable row level security;
alter table profiles            enable row level security;
alter table integrations        enable row level security;
alter table phone_numbers       enable row level security;
alter table contacts            enable row level security;
alter table leads               enable row level security;
alter table lead_activities     enable row level security;
alter table metrics             enable row level security;

-- ── catalog tables: readable by all authenticated users ───
create policy "integration_catalog_select_authenticated"
  on integration_catalog for select
  using (auth.uid() is not null);

create policy "event_type_catalog_select_authenticated"
  on event_type_catalog for select
  using (auth.uid() is not null);

-- ── profiles ──────────────────────────────────────────────
create policy "profiles_select_own"
  on profiles for select
  using (id = auth.uid());

create policy "profiles_update_own"
  on profiles for update
  using (id = auth.uid());

-- ── accounts ──────────────────────────────────────────────
create policy "accounts_select_tenant"
  on accounts for select
  using (id = (select account_id from profiles where id = auth.uid()));

-- ── integrations ──────────────────────────────────────────
create policy "integrations_select_tenant"
  on integrations for select
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "integrations_insert_tenant"
  on integrations for insert
  with check (account_id = (select account_id from profiles where id = auth.uid()));

create policy "integrations_update_tenant"
  on integrations for update
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "integrations_delete_tenant"
  on integrations for delete
  using (account_id = (select account_id from profiles where id = auth.uid()));

-- ── phone_numbers ─────────────────────────────────────────
create policy "phone_numbers_select_tenant"
  on phone_numbers for select
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "phone_numbers_insert_tenant"
  on phone_numbers for insert
  with check (account_id = (select account_id from profiles where id = auth.uid()));

create policy "phone_numbers_update_tenant"
  on phone_numbers for update
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "phone_numbers_delete_tenant"
  on phone_numbers for delete
  using (account_id = (select account_id from profiles where id = auth.uid()));

-- ── contacts ──────────────────────────────────────────────
create policy "contacts_select_tenant"
  on contacts for select
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "contacts_insert_tenant"
  on contacts for insert
  with check (account_id = (select account_id from profiles where id = auth.uid()));

create policy "contacts_update_tenant"
  on contacts for update
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "contacts_delete_tenant"
  on contacts for delete
  using (account_id = (select account_id from profiles where id = auth.uid()));

-- ── leads ─────────────────────────────────────────────────
create policy "leads_select_tenant"
  on leads for select
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "leads_insert_tenant"
  on leads for insert
  with check (account_id = (select account_id from profiles where id = auth.uid()));

create policy "leads_update_tenant"
  on leads for update
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "leads_delete_tenant"
  on leads for delete
  using (account_id = (select account_id from profiles where id = auth.uid()));

-- ── lead_activities ───────────────────────────────────────
create policy "lead_activities_select_tenant"
  on lead_activities for select
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "lead_activities_insert_tenant"
  on lead_activities for insert
  with check (account_id = (select account_id from profiles where id = auth.uid()));

create policy "lead_activities_update_tenant"
  on lead_activities for update
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "lead_activities_delete_tenant"
  on lead_activities for delete
  using (account_id = (select account_id from profiles where id = auth.uid()));

-- ── metrics ───────────────────────────────────────────────
create policy "metrics_select_tenant"
  on metrics for select
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "metrics_insert_tenant"
  on metrics for insert
  with check (account_id = (select account_id from profiles where id = auth.uid()));

create policy "metrics_update_tenant"
  on metrics for update
  using (account_id = (select account_id from profiles where id = auth.uid()));

create policy "metrics_delete_tenant"
  on metrics for delete
  using (account_id = (select account_id from profiles where id = auth.uid()));


-- ============================================================
-- 6. SEED DATA
-- ============================================================

-- ── integration_catalog ───────────────────────────────────
--  All six supported integration providers.
insert into integration_catalog (provider, display_name, category, description) values
  ('gmail',      'Gmail',             'Email',     'Send follow-up emails via Google Gmail'),
  ('outlook',    'Microsoft Outlook', 'Email',     'Send follow-up emails via Microsoft Outlook / Office 365'),
  ('salesforce', 'Salesforce',        'CRM',       'Push leads and call data to Salesforce CRM'),
  ('hubspot',    'HubSpot',           'CRM',       'Push leads and call data to HubSpot CRM'),
  ('slack',      'Slack',             'Messaging', 'Send call outcome notifications to Slack channels'),
  ('teams',      'Microsoft Teams',   'Messaging', 'Send call outcome notifications to Microsoft Teams channels');

-- ── event_type_catalog ────────────────────────────────────
--  All event types grouped by stage. Adding a new event = INSERT here only.
insert into event_type_catalog (event_type, stage, display_name, description) values
  -- Pre-call events
  ('lead_queued',      'pre_call',  'Lead Queued',      'Lead placed in the dial queue'),
  ('number_assigned',  'pre_call',  'Number Assigned',  'Outbound number chosen for this lead'),
  -- Call events
  ('call_initiated',   'call',      'Call Initiated',   'Dial request sent to provider'),
  ('call_ringing',     'call',      'Call Ringing',     'Recipient phone is ringing'),
  ('call_in_progress', 'call',      'Call In Progress', 'Call answered, conversation active'),
  ('call_completed',   'call',      'Call Completed',   'Call ended normally'),
  ('call_failed',      'call',      'Call Failed',      'Call could not connect'),
  ('call_no_answer',   'call',      'No Answer',        'Rang out / not picked up'),
  ('call_voicemail',   'call',      'Voicemail',        'Voicemail detected or left'),
  -- Post-call events
  ('crm_save',         'post_call', 'CRM Save',         'Lead/call data pushed to CRM'),
  ('whatsapp',         'post_call', 'WhatsApp',          'WhatsApp follow-up message sent'),
  ('email',            'post_call', 'Email',             'Follow-up email sent'),
  ('slack',            'post_call', 'Slack',             'Slack notification sent'),
  ('teams',            'post_call', 'Microsoft Teams',   'Teams notification sent'),
  ('outlook',          'post_call', 'Outlook Email',     'Outlook email sent'),
  ('hubspot',          'post_call', 'HubSpot Sync',      'HubSpot CRM sync'),
  ('salesforce',       'post_call', 'Salesforce Sync',   'Salesforce CRM sync');
