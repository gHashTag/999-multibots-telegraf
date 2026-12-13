import { kieInputFor } from './agent/kie-web-provider'
import { EDIT_MODEL } from './agent/kie-edit-model'
import { GEN_MODE } from './gen-mock'
// The lead magnet's model, tier and input field are the spec's: gHashTag/t27
// specs/automation/crm-lead-magnet.t27, vendored with its `t27c gen-ts` output.
import * as LM from './spec/crm-lead-magnet.gen'
/**
 * IMAGE-TO-IMAGE, the capability the service sells but did not have.
 *
 * whoami told every agent, in its own words, that turning a photo into a
 * picture was impossible here and that image_generate takes text only, and
 * instructed the agent not to promise it. That sentence was true, and it was
 * the single biggest hole in a product whose whole promise is a story about
 * YOU: without img2img the owner's own face cannot enter a single frame.
 *
 * WHY KIE AND NOT THE EXISTING PROVIDERS. Measured 2026-08-31: FAL answers HTTP
 * 403 "User is locked. Reason: Exhausted balance", and the ElevenLabs variable
 * holds a key identifier rather than a key. Kie is the only funded provider on
 * the account, and its catalogue covers fifteen function categories.
 *
 * WHICH MODEL, AND WHY IT IS NOT THE MOST EXPENSIVE ONE. Seven generations were
 * run on the owner's real avatar with one prompt, and the result contradicts
 * the marketing ranking:
 *
 *   google/nano-banana-edit  KEEPS the face (bald head, beard, glasses) - used
 *   qwen/image-edit          keeps the face, ignores aspect_ratio
 *   nano-banana-pro          prettier, 2K - and REPLACES him with a generic
 *                            17th-century face
 *   nano-banana-2 / -lite    same replacement, cheaper
 *
 * So the "better" model is worse for this product: an editing model edits the
 * person, a generation model treats the photo as a style reference. Cost of the
 * whole comparison: 58 credits, about $0.29.
 *
 * THE ENDPOINT IS recordInfo, NOT taskStatus. src/core/lipsync/providers/
 * kie-veed-fabric-provider.ts polls .../jobs/taskStatus in three places, and
 * that path answers HTTP 404 -- every Kie lipsync job in the bot would poll a
 * dead address until it timed out. Measured the same day against a real task.
 */

const BASE = 'https://api.kie.ai/api/v1'

/**
 * The model that preserves the person. See the block comment for the evidence;
 * the name lives in a module without imports so the price table can read it.
 */
export { EDIT_MODEL }

/**
 * GPT IMAGE 2.5 (OpenAI via Kie), the owner's choice for the CRM lead magnet.
 *
 * Two API variants, same contract. Documented 2026-09-13 at
 * docs.kie.ai/market/gpt/gpt-image-2-5-{flare,sunburst}-image-to-image:
 * `input.prompt` (<= 20 000 chars), `input.input_urls` (<= 16 URIs),
 * `input.aspect_ratio` (enum incl. 9:16, default auto), `input.resolution`
 * (1K | 2K | 4K). The source is named `input_urls` here and `image_urls` on
 * nano-banana -- one form for both would be refused by one of them.
 *
 * Price, read from the Kie price list the same day (POST
 * api.kie.ai/client/v1/model-pricing/page): image-to-image 1K = 6 credits =
 * $0.03 per image, 2K = $0.05, 4K = $0.08. nano-banana-edit is $0.02.
 *
 * STATUS: RUN, 2026-09-16, at the owner's word ("запусти подарок за $0.03").
 * The first live call to this model from this code base, on the owner's own
 * avatar so that nothing reached a client: 75 seconds, a 941x1672 PNG (9:16
 * to within a pixel), face preserved and framed in the central third the way
 * the suffix asks. It cost SIX credits -- which is the price read from the
 * price list above, confirmed to the unit rather than merely believed.
 *
 * Two things the run settled that reading could not. The contract holds: this
 * model really does want `input_urls` where nano-banana wants `image_urls`,
 * and editInputFor already sends the right one. And the 12 tokens the gift
 * charges the OWNER are not a guess -- the charge came back as 12 (the
 * recipient of a gift pays nothing: crm-lead-magnet.t27 RECIPIENT_CHARGED).
 *
 * NOT probed by the free empty-input method the catalogue was built with.
 * That method has a named hole three paragraphs into kie-models.ts:
 * grok-imagine answered an empty input by CREATING a billable job. A model
 * that draws for real on a full request is exactly the shape that might do
 * the same on an empty one, and guessing costs the owner money. A paid run
 * that succeeded is the stronger evidence anyway.
 *
 * `sunburst` remains unrun. It is the premium sibling, and nothing needs it
 * yet.
 */
export const GPT_IMAGE_25_EDIT_MODELS = [LM.MODEL, LM.MODEL_ALT] as const
/** Flare is Kie's stated default for creator/social visuals; Sunburst is the premium one. */
export const LEAD_MAGNET_MODEL: (typeof GPT_IMAGE_25_EDIT_MODELS)[number] =
  LM.MODEL
/** 1K is the priced tier the lead magnet is budgeted at ($0.03). */
export const LEAD_MAGNET_RESOLUTION = LM.RESOLUTION

export function isGptImage25Edit(model: string): boolean {
  return (GPT_IMAGE_25_EDIT_MODELS as readonly string[]).includes(model)
}

/**
 * The `input` object for an edit, BY THE MODEL'S OWN CONTRACT.
 *
 * Exported so a test can check the shape without a network: sending
 * `image_urls` to GPT Image 2.5 would be a refusal discovered only after a
 * person pressed the button and waited.
 */
export function editInputFor(
  model: string,
  opts: { prompt: string; imageUrl: string; aspectRatio?: string }
): Record<string, unknown> {
  const aspect_ratio = opts.aspectRatio || LM.ASPECT_RATIO
  if (isGptImage25Edit(model)) {
    return {
      prompt: opts.prompt,
      [LM.KIE_INPUT_URLS_FIELD]: [opts.imageUrl],
      aspect_ratio,
      resolution: LEAD_MAGNET_RESOLUTION,
    }
  }
  return { prompt: opts.prompt, image_urls: [opts.imageUrl], aspect_ratio }
}

/**
 * TEXT-TO-IMAGE, the leg that brings the factory's engraving back.
 *
 * WHICH MODEL, AND WHY NOT THE PRETTIER ONE. Measured 2026-08-31 by generating
 * the same engraving prompt once per model and reading the credit delta:
 *
 *   google/nano-banana     4 credits  768x1344 PNG  - exactly 9:16, used
 *   nano-banana-2-lite     4 credits  768x1376 JPEG - 32 px off a reel frame
 *   nano-banana-2          8 credits
 *   nano-banana-pro       18 credits  - prettier faces, and this poster has
 *                                       no face in it at all
 *   google/imagen4(-fast)  0 credits  - "Internal Error", never serves here
 *
 * The tie on price is broken by the only thing that matters downstream: the
 * frame. 768x1344 drops into a 1080x1920 reel with no crop; 768x1376 does not.
 * And the imagen pair is the reason a free id probe is not enough -- both pass
 * "does this model exist" and fail every real generation. Exists is not works.
 *
 * CORRECTION, MEASURED END TO END ON 2026-08-31 THROUGH THE REAL ROUTE. The
 * frame argument above is sound about the MODEL but does not describe what the
 * factory actually asks for, so do not rely on it when picking the next model:
 *
 *   - The autopilot calls image_generate with {height: 1536} and no width, so
 *     the route's getAspectRatio sees 1024x1536, whose ratio 1.5 fails its
 *     `>= 1.7` test for 9:16 and yields 3:4. A real run returned 864x1184 PNG,
 *     not 768x1344. The production path never requests 9:16 at all.
 *   - It does not matter here, and that is the point: posterUrl feeds the oval
 *     Medallion of TrinityBlogReel (TrinityBlogReel.tsx:812-826), which crops
 *     to an oval, so "no crop in a 1080x1920 frame" is a property of a use this
 *     image does not have.
 *
 * The choice of google/nano-banana still stands on the half that was verified:
 * cheapest at 4 credits AND actually serves. Cost of the end-to-end proof:
 * 6822.53 -> 6818.53, exactly 4.00 credits.
 */
export const T2I_MODEL = 'google/nano-banana'

/**
 * The img2img model a source image defaults to when the caller named none.
 *
 * WHY ONE IS NEEDED. /api/generate/image reads a source photo from the body
 * and then must draw it somewhere. The chain's legs (fal, replicate,
 * pollinations) take prompt+aspect_ratio only -- each would burn a paid call
 * on a picture that drops the photo -- so a source goes straight to Kie
 * (render-server.ts, "CHAIN ORDER RULE"), and without a named model Kie
 * needs one.
 *
 * WHY THIS ONE AND NOT THE PRETTIER. Three constraints, all about money or
 * about the photo arriving:
 *   1. Its contract must NAME a source field, or `kieInputFor` filters the
 *      link away and the photo is silently lost. `grok-imagine/image-to-image`
 *      needs exactly `image_urls`; seedream/5-pro-image-to-image needs it too
 *      but costs $0.035 against the flat `image_generate` price's $0.02 --
 *      a request that names no model is sold at the flat price, so a dearer
 *      default would sell it below cost. This one is $0.02: the named price
 *      and the charged price stay equal.
 *   2. It must be admitted for the image route (kie-web-provider.ts): live,
 *      priced, contract known, nothing dangerous. It is.
 *   3. Promptless edits are legal here: Kie's edit models take the photo as
 *      the instruction, so a request with no words is a request, not a bug.
 *      `kieInputFor` sends what the contract names and nothing else -- a
 *      model asking only for `image_urls` gets only that.
 */
export const IMG2IMG_MODEL = 'grok-imagine/image-to-image'

/**
 * `pending` is the one refusal that is not a refusal: the task was accepted
 * and paid for, and we simply stopped waiting. The caller keeps `taskId` and
 * asks again later instead of paying for a second one (late-picture.ts).
 */
export type KieResult =
  | { ok: true; url: string; taskId: string; credits: number | null }
  | { ok: false; reason: string; taskId?: string; pending?: true }

/**
 * What ONE recordInfo call says about a task, and nothing more.
 *
 * MEASURED 2026-09-21: task 2ef3f5ef... of the CRM gift answered `success`
 * after 380 s (costTime), while this file stopped waiting at 180 s and the
 * caller reported a failure. The credits were spent, the portrait existed on
 * the provider's temporary host, and nothing here could ever ask about it
 * again: the loop below was the only reader of recordInfo. Now the question
 * "what happened to task X?" has its own answer, usable after the turn, after
 * a redeploy, and by hand.
 */
export type KieTaskState =
  | { state: 'success'; taskId: string; url: string }
  | { state: 'fail'; taskId: string; reason: string }
  | { state: 'running'; taskId: string }
  /** The question itself failed (network, auth): says nothing about the task. */
  | { state: 'unknown'; taskId: string; reason: string }

/** A Kie task id as it appears in their API and in our own old refusal text. */
export const KIE_TASK_ID_RE = /(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/i

/**
 * The task id inside a sentence, or null.
 *
 * The refusal this file used to return carried the id only as text (the
 * words "task id" and 32 hex digits), and that text went into crm_owed.why. A debt written
 * before the id had its own column is still recoverable from its words.
 */
export function kieTaskIdIn(text: unknown): string | null {
  const m = KIE_TASK_ID_RE.exec(String(text ?? ''))
  return m ? m[0].toLowerCase() : null
}

function key(): string {
  // GEN_MODE=mock: the placeholder passes the local gate; the fetch it
  // guards is answered from a fixture (no money can leave the box).
  return process.env.KIE_AI_API_KEY || (GEN_MODE ? '__mock__' : '')
}

async function api(path: string, init: RequestInit = {}, ms = 30_000) {
  const c = new AbortController()
  const t = setTimeout(() => c.abort(), ms)
  try {
    const r = await fetch(`${BASE}${path}`, {
      ...init,
      signal: c.signal,
      headers: {
        Authorization: `Bearer ${key()}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    })
    const text = await r.text()
    let json: any = null
    try {
      json = JSON.parse(text)
    } catch {
      /* keep the text: it is still evidence for the caller's log */
    }
    return { status: r.status, json, text }
  } catch (e: any) {
    return { status: 0, json: null, text: String(e?.message || e) }
  } finally {
    clearTimeout(t)
  }
}

/** Free, and the only endpoint that answers for balance. */
export async function credits(): Promise<number | null> {
  const r = await api('/chat/credit', { method: 'GET' }, 15_000)
  const v = r.json?.data
  return typeof v === 'number' ? v : null
}

/**
 * Ask Kie once where a task stands. Free: recordInfo does not bill.
 *
 * recordInfo, not taskStatus -- see the block comment at the top.
 */
export async function kieTaskState(taskId: string): Promise<KieTaskState> {
  const id = String(taskId ?? '').trim()
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id))
    return { state: 'unknown', taskId: id, reason: 'не похоже на id задачи' }
  if (!key())
    return {
      state: 'unknown',
      taskId: id,
      reason: 'KIE_AI_API_KEY не задан в сервисе',
    }
  const st = await api(`/jobs/recordInfo?taskId=${encodeURIComponent(id)}`, {
    method: 'GET',
  })
  const d = st.json?.data
  if (!d)
    return {
      state: 'unknown',
      taskId: id,
      reason: `recordInfo: HTTP ${st.status} ${String(st.text).slice(0, 120)}`,
    }
  const state = String(d.state || '')
  if (state === 'success') {
    let urls: string[] = []
    try {
      urls = JSON.parse(d.resultJson || '{}').resultUrls || []
    } catch {
      /* fall through to the empty-result refusal below */
    }
    if (!urls.length)
      return {
        state: 'fail',
        taskId: id,
        reason: 'Kie сказал success без файла',
      }
    return { state: 'success', taskId: id, url: String(urls[0]) }
  }
  if (state === 'fail' || state === 'failed') {
    return {
      state: 'fail',
      taskId: id,
      reason: `Kie отказал: ${String(d.failMsg || 'без причины').slice(0, 200)}`,
    }
  }
  return { state: 'running', taskId: id }
}

/** How often a turn asks while it still waits. */
const TURN_POLL_MS = 4_000

/**
 * Create a Kie job, poll it to a verdict, return the URL and what it cost.
 *
 * Extracted from editImage when text-to-image was added: everything below the
 * `input` object is provider protocol, not model semantics, and the two facts
 * that cost money to learn -- the status endpoint is recordInfo, and a timeout
 * is not a refund -- must not exist in two copies that can drift apart.
 */
async function runKieJob(opts: {
  model: string
  input: Record<string, unknown>
  timeoutMs?: number
  onCreated?: (taskId: string) => unknown
}): Promise<KieResult> {
  if (!key()) return { ok: false, reason: 'KIE_AI_API_KEY не задан в сервисе' }

  const before = await credits()
  const created = await api('/jobs/createTask', {
    method: 'POST',
    body: JSON.stringify({ model: opts.model, input: opts.input }),
  })
  const taskId = created.json?.data?.taskId || created.json?.data?.task_id
  if (!taskId) {
    const msg = String(
      created.json?.msg || created.json?.message || created.text
    ).slice(0, 200)
    return { ok: false, reason: `Kie не принял задачу: ${msg}` }
  }
  /*
   * THE ID LEAVES HERE, BEFORE THE WAIT -- not with the verdict.
   *
   * The task is paid for from this line on. Handing the id back only when the
   * wait ends left a window of a whole minute in which the caller knew
   * nothing: a second request for the same picture found no task and paid
   * for another one, and a render killed mid-wait took the only copy of the
   * id with it. A caller that records it here (crm_deliver_photo puts it on
   * the person's debt) closes both. Bookkeeping must not lose the task, so a
   * throw from it is swallowed and the wait goes on.
   */
  if (opts.onCreated) {
    try {
      await opts.onCreated(String(taskId))
    } catch {
      /* see above: the picture is worth more than the note about it */
    }
  }

  const deadline = Date.now() + (opts.timeoutMs ?? 180_000)
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, TURN_POLL_MS))
    const st = await kieTaskState(String(taskId))
    if (st.state === 'success') {
      const after = await credits()
      return {
        ok: true,
        url: st.url,
        taskId: String(taskId),
        credits: before != null && after != null ? before - after : null,
      }
    }
    if (st.state === 'fail') {
      return { ok: false, reason: st.reason, taskId: String(taskId) }
    }
  }
  // A timeout is NOT a failure of the generation: the task may still finish and
  // the credits are already spent. Say so, and hand back the id so the caller
  // can look it up rather than paying twice.
  return {
    ok: false,
    pending: true,
    reason:
      'Kie не ответил за отведённое время. Задача может ещё выполняться — ' +
      `кредиты уже списаны, id задачи ${taskId}`,
    taskId: String(taskId),
  }
}

/**
 * Edit an image, wait for it, return the URL.
 *
 * `aspect_ratio` defaults to 9:16 deliberately. Without it the edit models
 * return landscape -- measured: 1344x768 -- which is unusable in a reel and
 * would be discovered only after the render looked wrong.
 */
export async function editImage(opts: {
  prompt: string
  imageUrl: string
  aspectRatio?: string
  model?: string
  timeoutMs?: number
  /** Told the task id as soon as Kie accepts the task (see runKieJob). */
  onCreated?: (taskId: string) => unknown
}): Promise<KieResult> {
  const model = opts.model || EDIT_MODEL
  return runKieJob({
    model,
    input: editInputFor(model, opts),
    timeoutMs: opts.timeoutMs,
    onCreated: opts.onCreated,
  })
}

/**
 * Draw an image from text alone: the last leg of the poster chain.
 *
 * Same explicit `aspect_ratio` rule as editImage, and for the same measured
 * reason -- the default is landscape, and a landscape poster is only
 * discovered after the reel has already been rendered around it.
 */
export async function generateImage(opts: {
  prompt: string
  aspectRatio?: string
  model?: string
  timeoutMs?: number
  /** Исходник для моделей правки. Без него они просто не допущены. */
  imageUrl?: string
}): Promise<KieResult> {
  const модель = opts.model || T2I_MODEL
  /**
   * Вход собираем ПО КОНТРАКТУ модели, а не одной формой на всех.
   *
   * Здесь безусловно уходили `prompt` и `aspect_ratio`. Для допущенной ранее
   * единственной модели это совпадало; после открытия каталога — уже нет.
   * Часть моделей `aspect_ratio` требует (`google/imagen4` отвечает
   * «aspect_ratio cannot be empty»), часть о нём не просила вовсе, а лишнее
   * поле у некоторых само по себе повод для отказа.
   *
   * `null` означает, что модель просит поле, которого у нас нет. Отказываем
   * ДО обращения к провайдеру: заведомо неполный запрос всё равно вернёт
   * отказ, только уже после ожидания.
   */
  /**
   * Предлагаем БОЛЬШЕ, чем нужно любой одной модели: сборщик возьмёт ровно то,
   * что назвал контракт, и отбросит остальное.
   *
   * `quality` здесь потому, что обе модели seedream требуют его, а узнать это
   * из API было нельзя — оно отвечало «This field is required», не называя
   * поле. Значение `basic` — задокументированное умолчание провайдера (1K;
   * `high` даёт 2K и стоит дороже), а не наша выдумка: выдумывать значения
   * сборщику запрещено, поэтому известные умолчания живут ЗДЕСЬ, у вызова,
   * где видно, за что человек платит.
   */
  const вход = kieInputFor(модель, {
    prompt: opts.prompt ?? '',
    aspect_ratio: opts.aspectRatio || '9:16',
    quality: 'basic',
    // The same link under four names: the model contracts name the source
    // differently (`image_urls` - seedream/grok, `image_url` -
    // topaz, `image` - recraft, `input_urls` - GPT Image 2.5), and
    // `kieInputFor` возьмёт только то, что просят. Без исходника поля
    // stay undefined - and a model that needs it gets null instead
    // of a request, an honest refusal instead of junk.
    ...(opts.imageUrl
      ? {
          image_urls: [opts.imageUrl],
          image_url: opts.imageUrl,
          image: opts.imageUrl,
          input_urls: [opts.imageUrl],
        }
      : {}),
  })
  if (!вход) {
    return {
      ok: false,
      reason: `модель ${модель} просит поля, которых у нас нет`,
    } as KieResult
  }
  return runKieJob({
    model: модель,
    input: вход,
    timeoutMs: opts.timeoutMs,
  })
}
