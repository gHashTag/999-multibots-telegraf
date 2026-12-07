import { describe, expect, it } from 'vitest'

import { AI_PIPELINE_STAGES } from '@/lib/aiPipeline'
import { PRIMARY_NAV_ITEMS } from '@/lib/primaryNavigation'

describe('AI pipeline primary navigation', () => {
  it('keeps the editor inside AI and starts from the script', () => {
    // TEMP-HIDE (owner, 2026-12-07): the "Game" (hive) and "Tasks" (tasks)
    // tabs are hidden from the web tab bar for now -- render/src/navigation.json
    // no longer lists them for the web platform. Deep links /game and
    // /game/kanban keep working (TAB_ROUTE_PATTERNS keeps both ids); to
    // bring the tabs back, add "web" back to their platforms and re-run
    // node scripts/sync-navigation.cjs.
    expect(PRIMARY_NAV_ITEMS.map(tab => tab.id)).toEqual([
      'feed',
      'chat',
      'browser',
      'ai',
      'profile',
    ])

    expect(PRIMARY_NAV_ITEMS.find(tab => tab.id === 'ai')?.route).toBe(
      '/generate/script'
    )

    expect(AI_PIPELINE_STAGES.map(stage => stage.id)).toEqual([
      'script',
      'audio',
      'image',
      'avatar',
      'video',
      'editor',
    ])
  })
})
