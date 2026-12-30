-- SPDX-License-Identifier: Apache-2.0
-- Rollback for 20261230_open_trace.sql. Drops only what that migration added.

DROP TABLE IF EXISTS public.open_trace;
