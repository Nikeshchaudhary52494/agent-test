-- ============================================================
-- Unify Email Integration
-- Remove gmail/outlook from integration_catalog.
-- Add unified 'email' provider to allow notification_connections
-- rows with provider = 'email' to satisfy the FK constraint.
-- ============================================================

-- 1. Migrate any existing gmail/outlook connections to 'email'
--    so we don't lose data before dropping the old providers.
UPDATE public.notification_connections
SET provider = 'email'
WHERE provider IN ('gmail', 'outlook');

-- 2. Remove gmail and outlook from event_type_catalog
--    ('email' already exists as the unified event type)
DELETE FROM public.event_type_catalog
WHERE event_type IN ('outlook');

-- 3. Remove gmail and outlook from integration_catalog
--    (cascades to any remaining notification_connections rows)
DELETE FROM public.integration_catalog
WHERE provider IN ('gmail', 'outlook');

-- 4. Insert the unified 'email' provider
INSERT INTO public.integration_catalog (provider, display_name, category, description)
VALUES ('email', 'Email', 'Alerts', 'Receive Thinkly alert notifications directly to your inbox.')
ON CONFLICT (provider) DO NOTHING;
