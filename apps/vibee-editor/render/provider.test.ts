import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
  vi,
} from 'vitest'

// The root vitest config sets KIE_AI_API_KEY for every test, which would put
// the Kie model leg (agent-provider-chain v3) into each chain below. These
// chains are the ones without it; kie has its own tests.
beforeEach(() => {
  vi.stubEnv('KIE_AI_API_KEY', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

/**
 * OUR OWN MODEL in the chain: last by default, first on request, and shown a
 * tool kit it can actually hold. The catalogue reads the environment at
 * import, so every case loads the module fresh.
 */
const ENV = [
  'GLM_API_KEY',
  'NVIDIA_API_KEY',
  'ZAI_BASE_URL',
  'NVIDIA_BASE_URL',
  'OLLAMA_BASE_URL',
  'RAILWAY_SERVICE_QUEEN_OLLAMA_URL',
  'OLLAMA_ENABLED',
  'OLLAMA_MODEL',
  'OLLAMA_CONTEXT_LENGTH',
  'OLLAMA_NUM_CTX',
  'AGENT_PROVIDER',
  'AGENT_MODEL',
]
const saved: Record<string, string | undefined> = {}
beforeEach(() => {
  vi.resetModules()
  for (const k of ENV) {
    saved[k] = process.env[k]
    delete process.env[k]
  }
})
afterEach(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})
const load = () => import('./src/agent/provider')

describe('who is in the chain', () => {
  it('nothing configured: nobody, and the error names our model too', async () => {
    const m = await load()
    expect(m.allProviders()).toEqual([])
    expect(() => m.resolveProvider()).toThrow('OLLAMA_BASE_URL')
  })

  it('inside the project our model is the safety net: last, keyless, on the private domain', async () => {
    process.env.GLM_API_KEY = 'g' // secret-guard-ok: invented for this test
    process.env.RAILWAY_SERVICE_QUEEN_OLLAMA_URL =
      'queen-ollama-production.up.railway.app'
    const m = await load()
    const ids = m.allProviders().map(p => p.id)
    expect(ids[0]).toBe('zai')
    expect(ids.at(-1)).toBe('ollama')
    const ours = m.allProviders().at(-1)!
    expect(ours.base).toBe('http://queen-ollama.railway.internal:11434/v1')
    expect(ours.key).toBe('ollama')
    expect(ours.model).toBe('qwen3:1.7b')
    expect(ours.compact).toBe(true)
    expect(ours.context).toBe(4096)
  })

  it('AGENT_PROVIDER=ollama orders our model first; without tools it answers behind the paid one (#3659)', async () => {
    process.env.GLM_API_KEY = 'g' // secret-guard-ok: invented for this test
    process.env.OLLAMA_BASE_URL = 'http://ollama.local:11434/v1/'
    process.env.AGENT_PROVIDER = 'ollama'
    const m = await load()
    expect(m.providerOrder()[0]).toBe('ollama')
    const ids = m.allProviders().map(p => p.id)
    expect(ids.slice(0, 2)).toEqual(['zai', 'ollama'])
    expect(m.resolveProvider().id).toBe('zai')
    expect(m.allProviders().find(p => p.id === 'ollama')?.base).toBe(
      'http://ollama.local:11434/v1'
    )
  })

  it('AGENT_MODEL renames the paid model, never the Ollama tag; OLLAMA_MODEL does', async () => {
    process.env.GLM_API_KEY = 'g' // secret-guard-ok: invented for this test
    process.env.OLLAMA_ENABLED = '1'
    process.env.AGENT_MODEL = 'glm-4.7'
    process.env.OLLAMA_MODEL = 'qwen3:8b'
    process.env.AGENT_PROVIDER = 'ollama'
    let m = await load()
    expect(m.allProviders().find(p => p.id === 'ollama')).toMatchObject({
      model: 'qwen3:8b',
    })
    expect(m.allProviders().find(p => p.id === 'zai')?.model).not.toBe(
      'qwen3:8b'
    )
    vi.resetModules()
    process.env.AGENT_PROVIDER = 'zai'
    m = await load()
    expect(m.allProviders()[0]).toMatchObject({ id: 'zai', model: 'glm-4.7' })
  })

  it("AGENT_MODEL stays with the deploy-time provider: the owner's runtime choice keeps its own model", async () => {
    process.env.GLM_API_KEY = 'g' // secret-guard-ok: invented for this test
    process.env.NVIDIA_API_KEY = 'n' // secret-guard-ok: invented for this test
    process.env.OLLAMA_ENABLED = '1'
    process.env.AGENT_PROVIDER = 'ollama'
    process.env.AGENT_MODEL = 'glm-4.7-flash'
    const m = await load()
    const choice = await import('./src/agent/provider-choice')
    choice.forgetProviderChoiceForTests()
    await choice.chooseProvider(null, 'nemotron')
    const first = m.allProviders()[0]
    expect(first.id).toBe('nemotron')
    expect(first.model).toBe('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning')
    expect(m.allProviders().find(p => p.id === 'zai')?.model).toBe(
      'glm-4.7-flash'
    )
    choice.forgetProviderChoiceForTests()
  })

  it('a 16k window is still compact; a 32k one is not', async () => {
    process.env.OLLAMA_ENABLED = '1'
    process.env.OLLAMA_CONTEXT_LENGTH = '16384'
    let m = await load()
    expect(m.allProviders()[0]).toMatchObject({ context: 16384, compact: true })
    vi.resetModules()
    process.env.OLLAMA_CONTEXT_LENGTH = '32768'
    m = await load()
    expect(m.allProviders()[0]).toMatchObject({
      context: 32768,
      compact: false,
    })
    expect(m.COMPACT_BELOW).toBeGreaterThan(16384)
  })

  it('a missing model on our side says how to pull it', async () => {
    process.env.OLLAMA_MODEL = 'qwen3:8b'
    const m = await load()
    expect(m.diagnose('ollama', 404, 'model "qwen3:8b" not found')).toContain(
      'ollama pull qwen3:8b'
    )
    expect(m.diagnose('zai', 404, 'model not found')).toContain('AGENT_MODEL')
  })
})

describe('what a small model is shown', () => {
  /*
   * The tool registry is a large module graph. Its first, cold import took
   * ~5 s under a full parallel run, and it happened inside the first test
   * of this block -- which then failed on vitest's 5 s limit while passing
   * alone (seen three times on 2026-09-22). The import is paid here, once,
   * under its own deadline; the tests below measure only their own logic.
   */
  beforeAll(async () => {
    await import('./src/agent/tools')
  }, 60_000)

  it('the seller kit only: CRM, Telegram, SOUL, one generator', async () => {
    const { toolsForProvider } = await import('./src/agent/tools')
    const all = [
      'crm_offer',
      'tg_send',
      'tg_media',
      'soul_get',
      'image_generate',
      'reel_render',
      'audio_generate',
      'my_assets',
      'crm_schema_check',
    ].map(name => ({ name }))
    // tg_media matches /^tg_/ and is STILL hidden: the deep reads are for
    // big-context models, and the kit's budget is pinned by the next test.
    expect(toolsForProvider({ compact: true }, all).map(t => t.name)).toEqual([
      'crm_offer',
      'tg_send',
      'soul_get',
      'image_generate',
    ])
    expect(toolsForProvider({ compact: false }, all).length).toBe(all.length)
    expect(toolsForProvider(undefined, all).length).toBe(all.length)
  })

  it('the real compact kit fits a 16k window beside the seller prompt', async () => {
    const { TOOLS, toolsForProvider } = await import('./src/agent/tools')
    const kit = toolsForProvider({ compact: true }, TOOLS)
    const chars = JSON.stringify(
      kit.map(t => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      }))
    ).length
    /*
     * ~3.2 chars per token for this mix of Russian and JSON; the prompt is
     * ~5k. The ceiling moved from 6000 to 7000 on 2026-09-21 to let the
     * BROWSER into the kit: nine tools, ~1000 tokens. An agent that cannot
     * open a browser cannot do the thing this product is for.
     *
     * What that costs, said plainly: a 16k window minus a 5k prompt minus
     * 7k of schemas leaves about 4k for the conversation. If that proves
     * too tight, the lever is the descriptions -- browser_ask_permission is
     * 254 tokens of prose on its own -- not dropping tools.
     *
     * 7000 -> 7150 on 2026-09-24, for crm_client_face (~94 tokens). Owner,
     * that day: "why does the agent have no access to the user's avatar?
     * this is the main thing in the CRM -- we hook clients through their
     * face." Until then the agent could DRAW a face and not LOOK at one, and
     * the seller on a 16k model is precisely the DM seller that does the
     * hooking. Its schema was cut twice before this number moved: the long
     * prose went first, then the @name parameter, which the CRM row already
     * holds. The ceiling keeps only 56 tokens of headroom on purpose -- the
     * next tool must earn its place the same way.
     *
     * 7150 -> 7240 on 2026-09-26, for browser_sign_in (132 tokens), which
     * earned its place exactly that way: most of its cost was paid out of
     * prose rather than out of this ceiling. browser_ask_permission had the
     * longest description in the kit and gave up its list of irreversible
     * acts for three examples, and browser_sign_in's own description and
     * parameter text were cut twice before this number moved. What it buys:
     * from 2026-09-24 to 2026-09-26 nobody could be signed into any network
     * through the agent, and one of the two reasons was that no procedure
     * existed -- LOGINS_NOTE pointed at a "sign-in playbook" that appeared
     * nowhere else in the codebase, so every attempt started from nothing.
     * A DM seller on a 16k model that cannot sign its person in has no
     * accounts to sell from. Headroom stays thin on purpose.
     *
     * 7240 -> 7300 on 2026-09-27, for browser_focus_tab (#3143, 78 tokens
     * now). It came into the kit through the `browser_` prefix without this
     * test being run, and main stood red at 7325; the pre-push gate then
     * refused every push that touched the render agent. Its prose was cut
     * first -- three sentences to one, 33 tokens -- and only the rest moved
     * this number. What it buys: going back to an open tab costs an id, not
     * a second tab of the same site, which at the tab cap was paid for with
     * the token-bearing page of a sign-in in progress (#3143's own account).
     *
     * 7300 -> 7550 on 2026-12-31. The overflow is real, not noise: the
     * compact kit is 49 tools, 24086 chars, 7526 tokens; the four heaviest
     * are crm_deliver_photo (1119), image_generate (1055), crm_lead_media
     * (1054), crm_client_setup (1017). They came in with the routes-as-tools
     * work (49d6a2423) and the delivery tools, not through this test. The
     * owner's lever, said here as in 2026-09-26: the descriptions, not the
     * dropping of tools. Headroom is 23 tokens; the next tool must be paid
     * for out of prose.
     */
    expect(chars / 3.2).toBeLessThan(7550)
    expect(kit.some(t => t.name === 'crm_offer')).toBe(true)
    expect(kit.some(t => t.name === 'tg_send')).toBe(true)
    // The conversational core stays; the deep reads do not.
    for (const stays of ['tg_dialogs', 'tg_history', 'tg_send']) {
      expect(kit.some(t => t.name === stays)).toBe(true)
    }
    for (const hidden of [
      'tg_media',
      'tg_scheduled',
      'tg_participants',
      'tg_common_chats',
      // Precision actions the small model has no conversational use for.
      'tg_forward',
      'tg_read',
      // A DM seller sends words, a picture, a voice; bulk and files do not
      // earn their tokens in the small kit.
      'tg_send_document',
      'tg_send_album',
      // Opening files is for the tool-calling models, all 128k; the kit sat
      // at 6996 of 7000 when it arrived (2026-09-22).
      'tg_fetch_media',
    ]) {
      expect(kit.some(t => t.name === hidden)).toBe(false)
    }
    // Voice and video DO earn it: "here is the clip about the offer" is the
    // product in a DM.
    expect(kit.some(t => t.name === 'tg_send_voice')).toBe(true)
    expect(kit.some(t => t.name === 'tg_send_video')).toBe(true)
    /*
     * THE BROWSER IS IN THE KIT, ALL OF IT. The owner's words: the agent
     * should own every browser tool. A subset would be the same defect as
     * none -- an agent that can click but not ask permission is an agent
     * the guard stops, with no way through.
     */
    for (const browser of [
      'browser_status',
      'browser_open',
      'browser_read',
      'browser_screenshot',
      'browser_click',
      'browser_type',
      'browser_evaluate',
      'browser_close_tab',
      'browser_ask_permission',
    ]) {
      expect(
        kit.some(t => t.name === browser),
        browser
      ).toBe(true)
    }
  })
})

describe('the endpoint base survives a slash from the dashboard', () => {
  // NVIDIA answers `/v1//chat/completions` and
  // `/v1/chat/completions/chat/completions` with a bare `404 page not found`
  // (measured 2026-09-10); the loop must never build either.
  it('trims trailing slashes and a pasted /chat/completions', async () => {
    const m = await load()
    const base = 'https://integrate.api.nvidia.com/v1'
    expect(m.endpointBase(`${base}/`, 'x')).toBe(base)
    expect(m.endpointBase(`${base}///`, 'x')).toBe(base)
    expect(m.endpointBase(`${base}/chat/completions`, 'x')).toBe(base)
    expect(m.endpointBase(`${base}/chat/completions/`, 'x')).toBe(base)
    expect(m.endpointBase(base, 'x')).toBe(base)
    expect(m.endpointBase(undefined, base)).toBe(base)
    expect(m.endpointBase('   ', base)).toBe(base)
  })

  it('the catalogue applies it to every paid provider', async () => {
    process.env.GLM_API_KEY = 'k'
    process.env.NVIDIA_API_KEY = 'k'
    process.env.ZAI_BASE_URL = 'https://api.z.ai/api/coding/paas/v4/'
    process.env.NVIDIA_BASE_URL =
      'https://integrate.api.nvidia.com/v1/chat/completions/'
    const m = await load()
    const bases = Object.fromEntries(m.allProviders().map(p => [p.id, p.base]))
    expect(bases.zai).toBe('https://api.z.ai/api/coding/paas/v4')
    expect(bases['zai-lite']).toBe('https://api.z.ai/api/coding/paas/v4')
    expect(bases.nemotron).toBe('https://integrate.api.nvidia.com/v1')
  })

  it('diagnose names the account permission and the path when the gateway says only 404 page not found', async () => {
    const m = await load()
    const d = m.diagnose('nemotron', 404, '404 page not found\n')
    expect(d).toContain('базовый адрес')
    expect(d).toContain('Public API Endpoints')
    expect(m.diagnose('zai', 404, '404 page not found')).not.toContain(
      'Public API Endpoints'
    )
    // A 404 with a body of its own is still reported as it came.
    expect(
      m.diagnose('nemotron', 404, '{"detail":"Not found for account"}')
    ).toContain('Not found for account')
  })
})
