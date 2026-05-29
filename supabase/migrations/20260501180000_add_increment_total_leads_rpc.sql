--THIS MIGRATION WAS MANUALLY RUN IN SQL EDITOR -- 
create or replace function increment_total_leads(
  campaign_id uuid,
  amount int
) returns void language plpgsql as $$
begin
  update campaigns 
  set total_leads = total_leads + amount, updated_at = now() 
  where id = campaign_id;
end;
$$;
