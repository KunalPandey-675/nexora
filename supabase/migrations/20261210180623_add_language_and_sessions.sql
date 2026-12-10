-- Migration: Add language support to mentors and create sessions table
-- Purpose: Enable bilingual voice sessions (en-IN, hi-IN) with transcript persistence
-- Requirements: 1.3, 14.1-14.15

-- Add language column to mentors table
ALTER TABLE mentors
ADD COLUMN IF NOT EXISTS language VARCHAR(10) NOT NULL DEFAULT 'en-IN';

ALTER TABLE mentors
DROP CONSTRAINT IF EXISTS valid_language;

ALTER TABLE mentors
ADD CONSTRAINT valid_language
CHECK (language IN ('en-IN', 'hi-IN'));

-- Create sessions table for voice session transcript storage
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NOT NULL,
  language VARCHAR(10) NOT NULL CHECK (language IN ('en-IN', 'hi-IN')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_seconds INT,
  transcript JSONB NOT NULL DEFAULT '[]',
  provider VARCHAR(50) NOT NULL DEFAULT 'sarvam',
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_sessions_user_started
ON sessions(user_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_mentor_started
ON sessions(mentor_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_status
ON sessions(status);
