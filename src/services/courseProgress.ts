/**
 * THE AGENT'S COURSE MEMORY (user_course_progress in Neon).
 * One row per user per lesson; the agent reads it before every answer, so a
 * person resumes where they stopped instead of starting over.
 */
import { queryNeon } from '../core/neon/client'

export type ProgressStatus =
  | 'started'
  | 'task_given'
  | 'submitted'
  | 'passed'
  | 'failed'

export interface CourseProgress {
  lesson_no: number
  status: ProgressStatus
  attempts: number
  last_source: string | null
}

export async function getProgress(userId: number): Promise<CourseProgress[]> {
  const r = await queryNeon(
    `SELECT lesson_no, status, attempts, last_source
       FROM user_course_progress WHERE user_id = $1
       ORDER BY lesson_no`,
    [userId]
  )
  return r.rows as CourseProgress[]
}

export async function currentLesson(
  userId: number
): Promise<CourseProgress | null> {
  const r = await queryNeon(
    `SELECT lesson_no, status, attempts, last_source
       FROM user_course_progress
      WHERE user_id = $1 AND status <> 'passed'
      ORDER BY lesson_no LIMIT 1`,
    [userId]
  )
  return (r.rows[0] as CourseProgress) ?? null
}

export async function mark(
  userId: number,
  lessonNo: number,
  status: ProgressStatus,
  source?: string,
  solutionSha?: string
): Promise<void> {
  await queryNeon(
    `INSERT INTO user_course_progress
       (user_id, lesson_no, status, attempts, last_source, solution_sha, verdict_at)
     VALUES ($1, $2, $3, 1, $4, $5, now())
     ON CONFLICT (user_id, lesson_no)
     DO UPDATE SET status = $3,
                   attempts = user_course_progress.attempts + 1,
                   last_source = COALESCE($4, user_course_progress.last_source),
                   solution_sha = COALESCE($5, user_course_progress.solution_sha),
                   verdict_at = now(),
                   updated_at = now()`,
    [userId, lessonNo, status, source ?? null, solutionSha ?? null]
  )
}
