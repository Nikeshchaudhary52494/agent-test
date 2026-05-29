-- Migration to add no_answer and voicemail to lead_status and activity_status enums
-- to support final retry states.

ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'no_answer';
ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'voicemail';

ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'no_answer';
ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'voicemail';
