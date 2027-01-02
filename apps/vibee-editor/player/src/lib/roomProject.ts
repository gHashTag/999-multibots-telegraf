/**
 * ONE PROJECT FOR ONE ROOM (automation/room-project.t27).
 *
 * A room chat has its own small app: files under the room's id, kept on the
 * server (`/api/rooms/<room>/project`). The sidebar preview opens THIS room's
 * entry file and never another room's project. Nothing is shared between
 * rooms: the server filters by membership and names the row by the room id.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/room-project.gen'

export interface RoomProject {
  files: Record<string, string>
  entry: string
  rev?: number
  updated_at?: string | null
}

export interface RoomApp {
  key: string
  route: string
}

export interface RoomProjectSeen {
  room: { id: string; name: string }
  project: RoomProject | null
  apps: readonly RoomApp[]
  history: { rev: number; saved_at: string }[]
  /** The newest revision somebody's browser has looked at. */
  looked?: number
}

/** Safe relative path: letters, digits, dot, dash, underscore and slash; no `..`, no leading `/`. */
export const projectPathOk = (path: string): boolean =>
  path.length >= 1 &&
  path.length <= SPEC.PATH_MAX &&
  /^[A-Za-z0-9._/-]+$/.test(path) &&
  !path.startsWith('/') &&
  !path.split('/').some(part => part === '' || part === '.' || part === '..')

/** Only a web text file of the T27 UI Kit pages, never a script or binary type. */
export const projectExtOk = (path: string): boolean => {
  const dot = path.lastIndexOf('.')
  if (dot < 1) return false
  const ext = path.slice(dot + 1).toLowerCase()
  return (SPEC.EXTS as readonly string[]).includes(ext)
}

/** A path that may enter a room project: safe path and an allowed web file ending. */
export const projectFileOk = (path: string): boolean =>
  projectPathOk(path) && projectExtOk(path)

export const projectBytes = (files: Record<string, string>): number =>
  Object.values(files).reduce((n, text) => n + text.length, 0)

/**
 * The start project of a room: one page that already wears the T27 UI Kit
 * tokens, so the preview shows a working app from the first second.
 */
export function defaultProject(roomName: string): RoomProject {
  const name = roomName.replace(/[<>&]/g, '')
  return {
    entry: SPEC.ENTRY,
    files: {
      [SPEC.ENTRY]: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} - T27</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: ${SPEC.BG}; color: ${SPEC.TEXT};
    font-family: Outfit, system-ui, sans-serif; }
  main { box-sizing: border-box; width: min(560px, calc(100vw - 32px)); padding: 28px;
    border: 1px solid ${SPEC.LINE}; border-radius: 16px; background: ${SPEC.SURFACE}; }
  h1 { margin: 0 0 8px; font-size: 28px; font-weight: 600; letter-spacing: -0.02em; }
  p { margin: 0 0 18px; color: ${SPEC.MUTED}; line-height: 1.5; }
  button { min-height: ${SPEC.TOUCH_PX}px; padding: 0 20px; border-radius: ${SPEC.PILL_PX}px;
    border: 1px solid ${SPEC.TEXT}; background: ${SPEC.TEXT}; color: ${SPEC.BG};
    font: inherit; cursor: pointer; }
</style>
</head>
<body>
<main>
  <h1>${name}</h1>
  <p>This page belongs to this room only. Ask Builder in the chat to change it.</p>
  <button id="go">T27 UI Kit</button>
</main>
<script>
  document.getElementById('go').addEventListener('click', function () {
    this.textContent = 'Ready';
  });
</script>
</body>
</html>
`,
    },
  }
}

/** Inline the room's own css and js so the preview iframe needs no network. */
/** The CSP meta the preview wears: no network, no app origin, only its own inline code. */
const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${SPEC.PREVIEW_CSP}">`

/** One page of the project as one file: its own styles and scripts inside. */
export function pageOf(project: RoomProject, page = project.entry): string {
  const entry = project.files[page]
  if (entry === undefined) return ''
  return entry
    .replace(
      /<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,
      (tag, href: string) =>
        /rel=["']?stylesheet/i.test(tag) && project.files[href] !== undefined
          ? `<style>${project.files[href]}</style>`
          : tag
    )
    .replace(
      /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
      (tag, src: string) =>
        project.files[src] !== undefined
          ? `<script>${project.files[src]}</script>`
          : tag
    )
}

/** The page as a frame gets it: sealed from the network, `first` runs before its own code. */
export function documentFor(
  project: RoomProject,
  page = project.entry,
  first = ''
): string {
  const inlined = pageOf(project, page)
  if (!inlined) return ''
  const head = cspMeta + first
  return /<head\b[^>]*>/i.test(inlined)
    ? inlined.replace(/<head\b[^>]*>/i, m => `${m}\n${head}`)
    : `${head}\n${inlined}`
}

const ask = async <T>(room: string, body?: unknown): Promise<T | string> => {
  try {
    const r = await fetch(
      `${API_BASE}/api/rooms/${encodeURIComponent(room)}/${SPEC.ROUTE}`,
      {
        method: body ? 'POST' : 'GET',
        headers: authHeaders(),
        ...(body ? { body: JSON.stringify(body) } : {}),
      }
    )
    const a = (await r.json()) as { ok?: boolean; error?: string }
    return a.ok ? (a as T) : (a.error ?? String(r.status))
  } catch {
    return 'network'
  }
}

export function useRoomProject(roomId: string) {
  const [seen, setSeen] = useState<RoomProjectSeen | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  /** The server has a newer revision than the one that is being edited here. */
  const [newer, setNewer] = useState(false)
  const live = useRef(true)
  const editing = useRef(false)
  useEffect(() => {
    editing.current = dirty
  }, [dirty])
  useEffect(() => {
    live.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a room switch must drop the previous room's project at once
    setSeen(null)
    setDirty(false)
    return () => {
      live.current = false
    }
  }, [roomId])

  const load = useCallback(async () => {
    const a = await ask<RoomProjectSeen>(roomId)
    if (!live.current) return
    if (typeof a === 'string') {
      setError(a)
      return
    }
    setError('')
    // Somebody is typing: their words stay, and the newer revision is announced.
    setSeen(old => {
      if (!old || !editing.current) return a
      setNewer(a.project?.rev !== old.project?.rev)
      return { ...a, project: old.project }
    })
  }, [roomId])

  /** Drop what was typed and take the revision of the server. */
  const takeNewer = useCallback(async () => {
    editing.current = false
    setDirty(false)
    setNewer(false)
    await load()
  }, [load])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fills state when the fetch resolves
    void load()
  }, [load])

  const project = useMemo(
    () =>
      seen
        ? (seen.project ?? defaultProject(seen.room.name))
        : defaultProject(roomId),
    [seen, roomId]
  )

  const edit = useCallback((path: string, text: string) => {
    if (!projectFileOk(path)) return
    setSeen(old =>
      old
        ? {
            ...old,
            project: {
              ...(old.project ?? defaultProject(old.room.name)),
              files: {
                ...(old.project ?? defaultProject(old.room.name)).files,
                [path]: text,
              },
            },
          }
        : old
    )
    setDirty(true)
  }, [])

  const add = useCallback(
    (path: string) => {
      if (!projectFileOk(path)) return false
      const files = project.files
      if (Object.keys(files).length >= SPEC.FILES_MAX) return false
      edit(path, files[path] ?? '')
      return true
    },
    [project, edit]
  )

  const change = useCallback(
    (next: RoomProject) => {
      setSeen(old => (old ? { ...old, project: next } : old))
      setDirty(true)
    },
    [setSeen]
  )
  /** The entry stays: a project without its first page does not open. */
  const remove = useCallback(
    (path: string) => {
      if (path === project.entry) return
      const files = { ...project.files }
      delete files[path]
      change({ ...project, files })
    },
    [project, change]
  )
  const open = useCallback(
    (path: string) => change({ ...project, entry: path }),
    [project, change]
  )

  const save = useCallback(
    async (next?: RoomProject) => {
      const send = next ?? project
      if (projectBytes(send.files) > SPEC.TOTAL_BYTES_MAX) {
        setError('too_large')
        return false
      }
      setBusy(true)
      const a = await ask<{ project: RoomProject }>(roomId, {
        files: send.files,
        entry: send.entry,
        rev: project.rev ?? 0,
      })
      setBusy(false)
      if (a === 'newer') {
        setNewer(true)
        return false
      }
      if (typeof a === 'string') {
        setError(a)
        return false
      }
      setError('')
      editing.current = false
      setDirty(false)
      setNewer(false)
      setSeen(old => (old ? { ...old, project: a.project } : old))
      await load()
      return true
    },
    [roomId, project, load]
  )

  const reset = useCallback(() => {
    if (!seen) return
    setSeen({
      ...seen,
      // The same revision, or the server would take this for an old page.
      project: { ...defaultProject(seen.room.name), rev: seen.project?.rev },
    })
    setDirty(true)
  }, [seen])

  /** Restore an old revision as a brand-new revision (history is never deleted). */
  const rollback = useCallback(
    async (rev: number) => {
      setBusy(true)
      const a = await ask<{
        project: RoomProject
        history: { rev: number; saved_at: string }[]
      }>(roomId, {
        do: 'rollback',
        rev,
      })
      setBusy(false)
      if (typeof a === 'string') {
        setError(a)
        return false
      }
      setError('')
      editing.current = false
      setDirty(false)
      setNewer(false)
      setSeen(old => (old ? { ...old, project: a.project } : old))
      await load()
      return true
    },
    [roomId, load]
  )

  return {
    seen,
    project,
    apps: seen?.apps ?? [],
    history: seen?.history ?? [],
    looked: seen?.looked ?? 0,
    error,
    busy,
    dirty,
    newer,
    takeNewer,
    remove,
    openWith: open,
    edit,
    add,
    save,
    reset,
    rollback,
    reload: load,
  }
}
