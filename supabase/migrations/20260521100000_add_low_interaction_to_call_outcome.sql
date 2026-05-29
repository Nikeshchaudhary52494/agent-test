-- Migration to add 'low_interaction' to call_outcome enum
ALTER TYPE call_outcome ADD VALUE IF NOT EXISTS 'low_interaction';
