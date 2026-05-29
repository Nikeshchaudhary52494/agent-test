--THIS MIGRATION WAS MANUALLY RUN IN SQL EDITOR -- 
ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'retry_scheduled';
ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'needs_retry';

ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'retry_scheduled';
ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'needs_retry';
