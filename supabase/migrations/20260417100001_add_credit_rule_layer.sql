-- 1. Create credit_rule_config
CREATE TABLE public.credit_rule_config (
  account_id uuid PRIMARY KEY REFERENCES public.accounts(id) ON DELETE CASCADE,
  initial_usage_cap numeric NOT NULL DEFAULT 2000,
  restricted_alert_threshold numeric NOT NULL DEFAULT 500,
  global_alert_threshold numeric NOT NULL DEFAULT 500
);

ALTER TABLE public.credit_rule_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own credit rule config"
  ON public.credit_rule_config
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.account_id = credit_rule_config.account_id
    )
  );

-- Service role bypasses RLS inherently

-- 2. Extend accounts
ALTER TABLE public.accounts
  ADD COLUMN initial_restriction_active boolean NOT NULL DEFAULT false,
  ADD COLUMN restricted_limit numeric,
  ADD COLUMN restriction_started_at timestamptz,
  ADD COLUMN restricted_alert_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN global_alert_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN purchase_phase text NOT NULL DEFAULT 'none' CHECK (purchase_phase IN ('none', 'partial', 'completed'));

-- 3. Create credit_events
CREATE TABLE public.credit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.credit_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own credit events"
  ON public.credit_events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.account_id = credit_events.account_id
    )
  );

-- Service role bypasses RLS inherently

-- 4. Add index
CREATE INDEX idx_lead_activities_account_time
ON public.lead_activities (account_id, created_at);

-- 5. Set up replication for realtime if needed
ALTER PUBLICATION supabase_realtime ADD TABLE public.credit_events;
