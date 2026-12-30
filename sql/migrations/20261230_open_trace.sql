-- SPDX-License-Identifier: Apache-2.0
-- OPEN TRACE: one row per agent tool call in a team chat (automation/room-tools.t27).
-- Idempotent: safe to run more than once. Rollback: 20261230_open_trace.down.sql.
--
-- The render service also creates this table on first use (src/rooms/room-tools.ts),
-- with the same columns. This file is the migration record for the gate.
-- Apply: node scripts/apply-sql.cjs sql/migrations/20261230_open_trace.sql

CREATE TABLE IF NOT EXISTS public.open_trace (
    id BIGSERIAL PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT now(),
    agent_name TEXT NOT NULL,
    tool TEXT NOT NULL,
    room TEXT,
    actor TEXT,
    ok BOOLEAN NOT NULL,
    error TEXT,
    ms INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS open_trace_agent_at
    ON public.open_trace (agent_name, at DESC);

CREATE INDEX IF NOT EXISTS open_trace_room_at
    ON public.open_trace (room, at DESC);
