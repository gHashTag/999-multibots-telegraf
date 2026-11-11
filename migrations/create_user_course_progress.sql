-- THE AGENT'S MEMORY: course progress per user, per lesson.
-- 27 lessons ("t27 basics"), tracked in Postgres next to the rest of the bot.
-- Idempotent: safe to run twice.
-- attempts + last_source + solution_sha + verdict_at: the analytics quad --
-- how many tries, what the pupil sent, the hash of exactly what was graded,
-- and when the compiler said it.

CREATE TABLE IF NOT EXISTS user_course_progress (
  user_id     BIGINT  NOT NULL,            -- telegram user id (per-bot scope is one club bot)
  lesson_no   SMALLINT NOT NULL CHECK (lesson_no BETWEEN 1 AND 27),
  status      TEXT    NOT NULL DEFAULT 'started'
              CHECK (status IN ('started', 'task_given', 'submitted', 'passed', 'failed')),
  attempts    SMALLINT NOT NULL DEFAULT 0,
  last_source TEXT,                        -- the user's last submitted .t27 snippet (for the critic)
  solution_sha TEXT,                       -- sha256 of the graded submission
  verdict_at  TIMESTAMPTZ,                 -- when the compiler said it
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_no)
);

CREATE INDEX IF NOT EXISTS idx_user_course_progress_user
  ON user_course_progress (user_id, updated_at DESC);
