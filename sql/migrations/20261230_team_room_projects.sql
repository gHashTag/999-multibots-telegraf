-- SPDX-License-Identifier: Apache-2.0
-- team_room_projects: one app project per team chat (automation/room-project.t27).
-- Idempotent: safe to run more than once. Rollback: 20261230_team_room_projects.down.sql.
--
-- The render service also creates these tables on first use (src/rooms/rooms.ts),
-- with the same columns. This file is the migration record for the gate.
-- Apply: node scripts/apply-sql.cjs sql/migrations/20261230_team_room_projects.sql

CREATE TABLE IF NOT EXISTS public.team_rooms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    owner TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_room_projects (
    room TEXT PRIMARY KEY REFERENCES public.team_rooms(id) ON DELETE CASCADE,
    files JSONB NOT NULL DEFAULT '{}'::jsonb,
    entry TEXT NOT NULL DEFAULT 'index.html',
    rev INT NOT NULL DEFAULT 1,
    updated_by BIGINT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_room_project_versions (
    id BIGSERIAL PRIMARY KEY,
    room TEXT NOT NULL REFERENCES public.team_rooms(id) ON DELETE CASCADE,
    rev INT NOT NULL,
    files JSONB NOT NULL,
    entry TEXT NOT NULL DEFAULT 'index.html',
    saved_by BIGINT,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS team_room_project_versions_room
    ON public.team_room_project_versions (room, id DESC);
