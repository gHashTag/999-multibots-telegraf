/** The golden chain as the server gives it and the app draws it (automation/room-queen.t27). */
import type { REPOS } from './spec/room-queen.gen'

export interface ChainLink {
  repo: (typeof REPOS)[number]
  n: number
  title: string
  url: string
  /** Where it stands: an index into STAGES. */
  stage: number
  checks: number
  draft: boolean
  /** Only the owner may let it through. */
  owner: boolean
  weight: number
}
export interface Chain {
  at: string
  repos: {
    repo: (typeof REPOS)[number]
    /** null when it did not answer. */
    open: number | null
    red: boolean
    error?: string
  }[]
  links: ChainLink[]
}
