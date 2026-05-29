--THIS MIGRATION WAS MANUALLY RUN IN SQL EDITOR -- 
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
  count(*) filter (where status in ('needs_retry', 'retry_scheduled')) as needs_retry,
  case
    when count(*) = 0 then 0
    else round((count(*) filter (where status = 'completed'))::numeric * 100 / count(*), 1)
  end as completion_rate,
  round(coalesce(avg(duration_seconds), 0)::numeric, 2) as avg_duration_seconds,
  coalesce(sum(duration_seconds), 0)::bigint as total_duration_seconds
from call_rows;
$$;
