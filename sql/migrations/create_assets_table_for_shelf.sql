-- Migration: Create assets table for shelf (2026-12-27)
-- This table was missing and causing "relation assets does not exist" error

-- Create assets table if it doesn't exist
CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    size BIGINT NOT NULL,
    made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    file_path TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS assets_owner ON assets (owner, made_at DESC);
CREATE INDEX IF NOT EXISTS assets_type ON assets (type);
CREATE INDEX IF NOT EXISTS assets_active ON assets (is_active);

-- Grant necessary permissions (adjust based on your database user)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON assets TO your_database_user;