/**
 * A FINISHED FILE REACHES THE PERSON. Hermes and DSH leave their files in a
 * folder of the server, and an answer that names a path is of no use in a
 * chat. Every path of the workplace that an answer names is read through the
 * gate, put on the owner's own shelf, and its address is written under the
 * answer. The gate gives nothing from outside of that folder.
 */
import {
  FILE_MB,
  FILES_OF_ANSWER,
  WORKPLACE,
} from '../../../packages/vibee-atoms/src/spec/agent-run.gen'
import { TYPES } from '../../../packages/vibee-atoms/src/spec/file-shelf.gen'
import type { CrewAnswer, CrewDoor } from './routes'

type Door = (
  ...args: Parameters<CrewDoor>
) => Promise<CrewAnswer & { data?: string }>
type Keep = (owner: string, name: string, body: Buffer) => Promise<string>

/** The files an answer names, the last ones first: what was made at the end is the result. */
export const filesNamed = (text: string): string[] => {
  const path = new RegExp(
    `${WORKPLACE}/[^\\s"'\`<>()\\[\\]]+\\.(?:${TYPES.join('|')})(?![\\w.-]*\\w)`,
    'g'
  )
  return [...new Set((text.match(path) ?? []).reverse())].slice(
    0,
    FILES_OF_ANSWER
  )
}

export function withShelf(door: Door, keep: Keep): Door {
  return async (raw, onEvent) => {
    const said = await door(raw, onEvent)
    const line = raw as { do?: string; owner?: string }
    if (line.do !== 'ask' || !line.owner || !said.ok || !said.text) return said
    const links: string[] = []
    for (const path of filesNamed(said.text)) {
      try {
        const got = await door({ do: 'file', path, most: FILE_MB })
        if (!got.ok || !got.data) continue
        const body = Buffer.from(got.data, 'base64')
        links.push(
          await keep(line.owner, path.split('/').pop() ?? 'file', body)
        )
      } catch {
        // The shelf is full or does not take this type: the path is still named.
      }
    }
    return links.length
      ? { ...said, text: `${said.text}\n\n${links.join('\n')}` }
      : said
  }
}
