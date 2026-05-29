-- Analytics RPCs (database-first aggregation)

create or replace function public.analytics_summary(
  p_account_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  total_leads bigint,
  calls_made bigint,
  completed_calls bigint,
  failed_calls bigint,
  needs_retry bigint,
  completion_rate numeric,
  avg_duration_seconds numeric,
  total_duration_seconds bigint
)
language sql
security definer
set search_path = public
as $$
with call_rows as (
  select *
  from lead_activities la
  where la.account_id = p_account_id
    and la.stage = 'call'
    and coalesce(la.started_at, la.created_at) >= p_from
    and coalesce(la.started_at, la.created_at) < p_to
),
lead_rows as (
  select *
  from leads l
  where l.account_id = p_account_id
    and l.created_at >= p_from
    and l.created_at < p_to
)
select
  (select count(*) from lead_rows) as total_leads,
  count(*) as calls_made,
  count(*) filter (where status = 'completed') as completed_calls,
  count(*) filter (where status = 'failed') as failed_calls,
  count(*) filter (where status = 'failed') as needs_retry,
  case
    when count(*) = 0 then 0
    else round((count(*) filter (where status = 'completed'))::numeric * 100 / count(*), 1)
  end as completion_rate,
  round(coalesce(avg(duration_seconds), 0)::numeric, 2) as avg_duration_seconds,
  coalesce(sum(duration_seconds), 0)::bigint as total_duration_seconds
from call_rows;
$$;

create or replace function public.analytics_call_outcomes(
  p_account_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  label text,
  count bigint
)
language sql
security definer
set search_path = public
as $$
select
  case
    when la.outcome = 'voicemail' then 'Voicemail'
    when la.outcome = 'no_answer' then 'No Answer'
    when la.status = 'failed' or la.outcome = 'failed' then 'Failed'
    else 'Completed'
  end as label,
  count(*)::bigint as count
from lead_activities la
where la.account_id = p_account_id
  and la.stage = 'call'
  and coalesce(la.started_at, la.created_at) >= p_from
  and coalesce(la.started_at, la.created_at) < p_to
group by 1
order by 2 desc;
$$;

create or replace function public.analytics_calls_by_day(
  p_account_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  day date,
  total_calls bigint,
  completed_calls bigint,
  failed_calls bigint
)
language sql
security definer
set search_path = public
as $$
select
  date_trunc('day', coalesce(la.started_at, la.created_at))::date as day,
  count(*)::bigint as total_calls,
  count(*) filter (where la.status = 'completed')::bigint as completed_calls,
  count(*) filter (where la.status = 'failed')::bigint as failed_calls
from lead_activities la
where la.account_id = p_account_id
  and la.stage = 'call'
  and coalesce(la.started_at, la.created_at) >= p_from
  and coalesce(la.started_at, la.created_at) < p_to
group by 1
order by 1;
$$;

create or replace function public.analytics_recent_activity(
  p_account_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 10
)
returns table (
  id uuid,
  name text,
  phone text,
  status text,
  last_updated text
)
language sql
security definer
set search_path = public
as $$
select
  la.id,
  c.full_name as name,
  c.phone,
  case
    when la.status = 'in_progress' then 'calling'
    else la.status::text
  end as status,
  case
    when extract(epoch from now() - coalesce(la.started_at, la.created_at)) < 60 then 'just now'
    when extract(epoch from now() - coalesce(la.started_at, la.created_at)) < 3600
      then floor(extract(epoch from now() - coalesce(la.started_at, la.created_at)) / 60)::int || ' min ago'
    when extract(epoch from now() - coalesce(la.started_at, la.created_at)) < 86400
      then floor(extract(epoch from now() - coalesce(la.started_at, la.created_at)) / 3600)::int || ' hr ago'
    else floor(extract(epoch from now() - coalesce(la.started_at, la.created_at)) / 86400)::int || ' day(s) ago'
  end as last_updated
from lead_activities la
join contacts c on c.id = la.contact_id
where la.account_id = p_account_id
  and la.stage = 'call'
  and coalesce(la.started_at, la.created_at) >= p_from
  and coalesce(la.started_at, la.created_at) < p_to
order by coalesce(la.started_at, la.created_at) desc
limit greatest(1, least(p_limit, 50));
$$;

grant execute on function public.analytics_summary(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.analytics_call_outcomes(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.analytics_calls_by_day(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.analytics_recent_activity(uuid, timestamptz, timestamptz, integer) to authenticated;
