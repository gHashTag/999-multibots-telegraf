-- SPDX-License-Identifier: Apache-2.0
-- Rollback for 20261230_team_room_projects.sql. Drops only what that migration added.
-- Does NOT drop team_rooms (it belongs to team-rooms.t27 and may predate this change).

DROP TABLE IF EXISTS public.team_room_project_versions;
DROP TABLE IF EXISTS public.team_room_projects;
