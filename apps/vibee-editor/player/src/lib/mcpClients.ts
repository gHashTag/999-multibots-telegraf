/**
 * HOW EACH AGENT IS TOLD ABOUT OUR MCP SERVER.
 *
 * Every client writes the same two facts, an address and a header, in its own
 * file. A new client is one more entry here; the page draws whatever is listed.
 */
export const MCP_KEY_HEADER = 'X-Agent-Key'
/** Stands in the snippet until a key is issued, so nobody pastes a blank. */
export const MCP_KEY_BLANK = 'YOUR_KEY'

export interface McpClient {
  id: string
  name: string
  /** A shell command, or the file the snippet belongs in. */
  where: 'terminal' | string
  /** `name` is what the client calls this server; one per group of tools. */
  snippet: (url: string, key: string, name?: string) => string
}

const json = (value: unknown) => JSON.stringify(value, null, 2)

export const MCP_CLIENTS: readonly McpClient[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    where: 'terminal',
    snippet: (url, key, name = 't27') =>
      `claude mcp add --transport http --scope user ${name} ${url} --header "${MCP_KEY_HEADER}: ${key}"`,
  },
  {
    id: 'claude-desktop',
    name: 'Claude Desktop',
    where: 'claude_desktop_config.json',
    // Its file knows only local programs, so mcp-remote carries the calls. The
    // header has no space after the colon: Windows splits arguments on it.
    snippet: (url, key, name = 't27') =>
      json({
        mcpServers: {
          [name]: {
            command: 'npx',
            args: [
              '-y',
              'mcp-remote',
              url,
              '--header',
              `${MCP_KEY_HEADER}:\${T27_KEY}`,
            ],
            env: { T27_KEY: key },
          },
        },
      }),
  },
  {
    id: 'cursor',
    name: 'Cursor',
    where: '~/.cursor/mcp.json',
    snippet: (url, key, name = 't27') =>
      json({
        mcpServers: { [name]: { url, headers: { [MCP_KEY_HEADER]: key } } },
      }),
  },
  {
    id: 'codex',
    name: 'Codex',
    where: '~/.codex/config.toml',
    snippet: (url, key, name = 't27') =>
      `[mcp_servers.${name}]\nurl = "${url}"\nhttp_headers = { "${MCP_KEY_HEADER}" = "${key}" }`,
  },
  {
    id: 'vscode',
    name: 'VS Code',
    where: '.vscode/mcp.json',
    snippet: (url, key, name = 't27') =>
      json({
        servers: {
          [name]: { type: 'http', url, headers: { [MCP_KEY_HEADER]: key } },
        },
      }),
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    where: '~/.gemini/settings.json',
    snippet: (url, key, name = 't27') =>
      json({
        mcpServers: {
          [name]: { httpUrl: url, headers: { [MCP_KEY_HEADER]: key } },
        },
      }),
  },
  {
    id: 'any',
    name: 'HTTP',
    where: 'terminal',
    // no server name in a bare tools/list curl: the snippet takes only url and key
    snippet: (url, key) =>
      `curl -s ${url} \\\n  -H '${MCP_KEY_HEADER}: ${key}' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  },
]

/**
 * The settings for several servers at once. A JSON file holds one object with
 * all of them; commands and TOML tables simply follow one another.
 */
export function snippetFor(
  client: McpClient,
  servers: readonly { name: string; url: string }[],
  key: string
): string {
  const parts = servers.map(s => client.snippet(s.url, key, s.name))
  if (!parts[0]?.startsWith('{')) return parts.join('\n')
  const files = parts.map(p => JSON.parse(p))
  const [top] = Object.keys(files[0])
  return json({ [top]: Object.assign({}, ...files.map(f => f[top])) })
}

export interface McpCheck {
  server: string
  /** Who the server says the key belongs to. */
  person: string
  tools: string[]
}

/** The three calls every client starts with, made with the key and nothing else. */
export async function checkMcp(url: string, key: string): Promise<McpCheck> {
  let id = 0
  const call = async (method: string, params: unknown = {}) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [MCP_KEY_HEADER]: key },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    })
    const body = await response.json().catch(() => null)
    if (!response.ok || body?.error || !body?.result)
      throw new Error(body?.error?.message || `HTTP ${response.status}`)
    return body.result
  }
  const hello = await call('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 't27-connect-page', version: '1' },
  })
  const list = await call('tools/list')
  const who = await call('tools/call', { name: 'whoami', arguments: {} })
  const found = who.structuredContent ?? {}
  const me = found['профиль'] ?? {} // cyrillic-ok: the server's field
  return {
    server: String(hello.serverInfo?.name ?? 't27'),
    person: me.username
      ? `@${me.username}`
      : String(me.display_name || me.first_name || found.telegram_id || ''),
    tools: (list.tools ?? []).map((t: { name: string }) => String(t.name)),
  }
}
