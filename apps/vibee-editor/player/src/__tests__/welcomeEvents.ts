import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'

/**
 * EVERY EVENT OF THE WELCOME SCREEN WITH THE FIELDS IT CARRIES. The React page
 * was held to this table (commit history), the generated page is held to it.
 */
export const EVENTS = [
  { step: 'shown' },
  { step: 'lang' },
  { step: 'skip' },
  { step: 'gift' },
  ...MARKETPLACE_AGENTS.filter(a => a.status === 'live').flatMap(a => [
    { step: 'agent_open', item: a.id },
    { step: 'agent_talk', item: a.id },
  ]),
  { step: 'packages_seen' },
  { step: 'package_buy', item: 'blogger' },
  { step: 'package_try', item: 'blogger' },
  { step: 'package_order', item: 'blogger' },
  { step: 'pinned_gift' },
  { step: 'pinned_order', item: 'blogger' },
  { step: 'market' },
]
export const byName = (list: object[]) =>
  list.map(e => JSON.stringify(e)).sort()
