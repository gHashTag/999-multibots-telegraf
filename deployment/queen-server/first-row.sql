-- Run once by Postgres, on an empty volume. The Queen's round stops before it
-- reads GitHub while this table has no row ("no registry mirror"), and the
-- board then answers 503. The desktop app used to write the row; here it says
-- the truth of a new server: no task is running. The table is the one of
-- pg-migrate.ts, which leaves an existing table alone.
CREATE SCHEMA IF NOT EXISTS trios;
CREATE TABLE trios.queen_registry (
  variant text PRIMARY KEY,
  tasks jsonb NOT NULL,
  task_count int NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO trios.queen_registry (variant, tasks, task_count) VALUES ('prod', '[]', 0);
