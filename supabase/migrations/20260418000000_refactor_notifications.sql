-- ============================================================
-- Notification System Refactoring
-- Simplifying the architecture by tying configs to connections
-- ============================================================

-- 1. Add config JSONB to notification_connections
ALTER TABLE public.notification_connections
ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Migrate existing channel_id or emails from preferences to connections?
-- Since the user stated we don't need preferences and we are removing it, we'll try to migrate any existing data if it exists just in case.
UPDATE public.notification_connections nc
SET config = (
  SELECT np.config
  FROM public.notification_preferences np
  WHERE np.account_id = nc.account_id 
    AND np.channel_type = nc.provider
  LIMIT 1
)
WHERE EXISTS (
  SELECT 1
  FROM public.notification_preferences np
  WHERE np.account_id = nc.account_id 
    AND np.channel_type = nc.provider
);

-- Ensure fallback to empty object if null
UPDATE public.notification_connections
SET config = '{}'::jsonb
WHERE config IS NULL;

-- 3. Drop notification_preferences view components like triggers and policies
DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;

-- Drop the notification_preferences table
DROP TABLE IF EXISTS public.notification_preferences;
