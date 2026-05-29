-- ============================================================
--  Expand activity_status enum to support in-flight call states
--  and call outcomes that are distinct from generic failures.
-- ============================================================
--  PostgreSQL requires each ADD VALUE to appear in its own statement
--  and cannot run inside a transaction that also uses the type.
-- ============================================================

-- Calling state (live call in progress)
ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'calling';

-- Terminal non-failure states
ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'no_answer';
ALTER TYPE activity_status ADD VALUE IF NOT EXISTS 'voicemail';
