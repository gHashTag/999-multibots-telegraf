/**
 * HER REELS AS STORIES (plan-reel.t27 v4): the screen of stories is made of
 * the reels that came out, from the jobs the widget already carries -- no
 * server read, no table: a story on this screen is her finished reel.
 *
 * The rules are the spec's: only a reel that came out, with its video, is a
 * story (story_shown); at most STORIES_MAX, oldest first, so the screen
 * advances the way her reels were made; each plays for STORY_PLAY_MS.
 */
import type { StoryGroup } from '@/components/Stories/Stories'
import { STORY_PLAY_MS } from '@/spec/plan-reel.gen'
import type { StoryJob } from './crm'
import { storyShown, storiesShown } from './planReel'

/**
 * The one group the screen shows: her reels, oldest first, newest last.
 * Returns null when nothing came out -- an empty ring is a broken promise.
 */
export function herStory(
  jobs: StoryJob[],
  who: { name?: string; avatarUrl?: string }
): StoryGroup | null {
  const done = jobs.filter(j => storyShown(j.status, !!j.url))
  const out = done
    .slice(0, storiesShown(done.length))
    .reverse()
    .map(j => ({
      id: String(j.id),
      userId: 0, // the screen is her own; the ring names her by the group
      username: who.name || '',
      mediaUrl: j.url as string,
      mediaType: 'video' as const,
      createdAt: j.createdAt,
      isViewed: false,
      duration: STORY_PLAY_MS,
    }))
  if (out.length === 0) return null
  return {
    userId: 0,
    username: who.name || '',
    ...(who.avatarUrl ? { avatarUrl: who.avatarUrl } : {}),
    stories: out,
    hasUnviewed: true,
  }
}
