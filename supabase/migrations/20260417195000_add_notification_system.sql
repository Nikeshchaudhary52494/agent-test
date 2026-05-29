-- ============================================================
-- Notification System migration
-- Scalable design for Slack, Gmail, Outlook, etc.
-- ============================================================

-- 1. Notification Preferences
-- Stores which channels are enabled for which alerts and their specific configs.
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  alert_type text NOT NULL, -- 'restricted_low_credit' | 'global_low_credit'
  channel_type text NOT NULL, -- 'slack', 'gmail', 'outlook', etc.
  enabled boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb, -- store channel ids of slack etc
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(account_id, alert_type, channel_type)
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_preferences_select_tenant"
  ON public.notification_preferences FOR SELECT
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "notification_preferences_all_tenant"
  ON public.notification_preferences FOR ALL
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

-- 2. Notification Connections
-- Stores Composio connection mappings for the account.
CREATE TABLE IF NOT EXISTS public.notification_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  provider text NOT NULL, -- 'slack', 'gmail', 'outlook', etc.
  composio_user_id text NOT NULL,
  connected_account_id text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(account_id, provider)
);

ALTER TABLE public.notification_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_connections_select_tenant"
  ON public.notification_connections FOR SELECT
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "notification_connections_all_tenant"
  ON public.notification_connections FOR ALL
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

-- 3. Notification Deliveries
-- Logs of every notification attempt.
CREATE TABLE IF NOT EXISTS public.notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  alert_type text NOT NULL,
  channel_type text NOT NULL,
  destination text NOT NULL,
  status text NOT NULL, -- 'sent' | 'failed'
  error text,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_deliveries_select_tenant"
  ON public.notification_deliveries FOR SELECT
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

-- 4. Automatically update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_notification_connections_updated_at
  BEFORE UPDATE ON public.notification_connections
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
