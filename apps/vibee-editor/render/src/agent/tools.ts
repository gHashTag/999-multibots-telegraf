/**
 * ЕДИНЫЙ реестр инструментов агента.
 *
 * Один список — три входа:
 *   1. чат внутри мини-аппа   POST /api/agent/chat   (подпись initData)
 *   2. внешний клиент MCP     POST /mcp              (ключ, привязанный к человеку)
 *   3. отладка курлом         POST /mcp              (тот же ключ)
 *
 * ПОЧЕМУ ОДИН СПИСОК, А НЕ ДВА. В этом репозитории уже было место, где список
 * возможностей писали руками отдельно от реализации: GET /compositions отдавал
 * шесть шаблонов, а в бандле существовал ОДИН. Расхождение было неизбежным —
 * ничто их не связывало. Здесь и чат, и MCP читают ровно этот массив, поэтому
 * разойтись им не с чем.
 *
 * ГРАНИЦА ОТВЕТСТВЕННОСТИ. Инструмент НИКОГДА не получает telegram_id из
 * аргументов — только из подтверждённого контекста вызова. Иначе любой, кто
 * умеет писать JSON, читал бы чужие черновики и публиковал от чужого имени.
 *
 * ГЕНЕРАЦИИ. Владелец выдал агенту полный доступ к производству: картинки —
 * через собственный POST /api/generate/image (FAL), озвучка — через
 * /api/generate/audio (ElevenLabs), видео — через /api/generate/video (MCP),
 * рилс целиком — через /render/template (Remotion). Инструменты ниже ходят
 * в эти же эндпоинты по SELF_URL, а не дублируют их логику: один список
 * возможностей — один путь к провайдеру. Когда появится списание баланса,
 * границу пропуска нужно будет вернуть сюда же — одним местом.
 */

import { createHash } from 'node:crypto'
import * as REEL from '../spec/crm-story-reel.gen'
import { telegramApiFor, telegramFileUrlFor } from '../telegram-api'
import { planTools } from './plan-tools'
import { INNGEST_TOOLS } from './inngest-tools'
import { WEB_TOOLS, webTaintRefusal } from './web-tools'
import { SPEC_BANK_TOOLS } from './spec-bank-tools'
import {
  T27_TOOLS,
  T27_TURN_TOOLS,
  admit,
  homeOf,
  A_MOUNT,
  ADMIT_TEXT,
  H_T27,
  H_TRI_CLAW,
} from './t27-tools'
import { makeAppTabsTool } from './app-tabs-tool'
import { makeAppDoorTools } from './app-doors'
import {
  DIRECT_CALL_ONLY as APP_DOORS_DIRECT,
  DOOR_TOOL as APP_DOORS,
} from '../spec/app-doors.gen'
import { JOB_TOOLS } from './job-tools'
import { COURSE_OUTREACH_TOOLS } from './course-outreach-tool'
import { MAIL_TOOLS } from './mail-tools'
import { SOCIAL_TOOLS } from './social-tools'
import { MAIL_PUSH_TOOLS } from './mail-push'
import { BALL_BOARD_TOOLS } from './ball-board'
import { MEETING_TOOLS } from './meetings'
import { BALL_GRANT_TOOLS } from './ball-grants'
import { TRAFFIC_TOOLS } from './traffic'
import { AVATAR_TOOLS } from './agent-avatars'
import { AGENT_CLIENT_TOOLS } from './agent-clients'
import { HDL_TOOLS } from './hdl-run'
import { CODE_TOOLS } from './code-run'
import { PAPER_TOOLS } from './paper'
import { moveTokens, grantWelcomeIfNew } from '../token-ledger'
import { pricingSummary, providerSetup } from './pricing'
import { clubOfferLine } from './club-membership'
import {
  FAL_IMAGE_MODELS,
  imageChainShortNote,
  watermarkOf,
} from '../image-chain'
import { imageModelRefusal } from './flat-price-model'
import * as MEDIA from '../spec/agent-media-kie.gen'
import * as NEURO from '../spec/agent-neuro-kie.gen'
import { realPrompt, videoOrder } from './agent-media'
import { createSong, songState } from '../kie-music'
import {
  musicKeepsWaiting,
  ttsModelApplies,
  ttsNamedOk,
} from '../spec/agent-neuro-kie.logic'
import {
  editUsesGpt25,
  kieImageOrder,
  SOURCE_TOOLS,
  sourceRefusal,
} from './agent-neuro'
import {
  LEELA_CTA_EN,
  LEELA_CTA_RU,
  canonQuote,
  planInfo,
  violatesLeelaVoice,
} from './leela-canon'
import { mintTokenInvoice } from './token-invoice'
import { tokenForBot, botNameOf } from './bot-farm'
import {
  editImage,
  kieTaskState,
  EDIT_MODEL,
  GPT_IMAGE_25_EDIT_MODELS,
  LEAD_MAGNET_MODEL,
  isGptImage25Edit,
} from '../kie-image'
import {
  isWatching,
  lateRefundRef,
  lookOnce,
  watchLate,
  type LateOutcome,
} from './late-picture'
import { resolvingPeer } from './tg-proposals'
import {
  noteVoiceFailed,
  noteVoiceWorked,
  voiceLooksDown,
} from './image-health'
import {
  clientFace,
  leadUsername,
  sentPhotosFromLibrary,
  NO_PERSON_PREFIX,
  PORTRAIT_IDENTITY_PREFIX,
  PORTRAIT_FRAMING_SUFFIX,
} from './client-face'
import { makeClientFaceTool } from './client-face-tool'
import { isClientFacing } from './client-facing'

/**
 * The agent gets a URL, not the picture. Measured 2026-10-05: it described
 * "your photo, the date, the venue in gold" on a stamped picture of a
 * stranger with no text at all. Said in every image result.
 */
const UNSEEN_PICTURE_HINT =
  'Ты картинку не видел: не описывай, что на ней, — отдай ссылку как есть или сначала посмотри её' // cyrillic-ok: the tools’ answer text
import { LIVE_NOTES, makeLeadVoiceTool } from './crm-voice-clone-tool'
import { makeStoryReelTool, reelIsOwn, type StillTask } from './story-reel-tool'
import { makeSplitReelTool, SERVER_SENSES } from './split-reel-tool'
import { stillShowsAFace } from './still-face'
import { lookAtOwnPicture, missingFactsNote } from './look-at-own-picture'
import { HOUSE_TELEGRAM_IDS, isHouse } from '../house-ids'
import {
  agentSuppliedHouseName,
  houseNameAllowed,
  houseOwnTurn,
  ownerVoiceAllowed,
  voiceRefused,
} from '../split-reel-plan'
import { makeCrmStoryTool, makeMyStoryTool } from './crm-story-tool'
import { makeStoryDeps } from './story-deps'
import { cloneFor, cloneOnReplicate, joinVoiceNotes } from './lead-voice'
import { s3PutBytes } from '../lib/s3-put'
import { ROOM_PEOPLE_TOOLS } from './room-people'

import { BROWSER_TOOLS } from '../browser/agent-tools'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join as joinPath } from 'node:path'
import { withShelfFile } from './media-extract'
import { OWNER_MINIMAX_CLONE, spokenBrand } from './minimax-voices'
import { CLONE_NEEDS_REPLICATE, replicateLive } from '../replicate-off'
import { Agent as UndiciAgent } from 'undici'
import {
  LIPSYNC_DEFAULT_MODEL,
  LIPSYNC_MODELS,
  LIPSYNC_TOOL_MAX_SECONDS,
  LIPSYNC_UPLOAD_RETRY_MS,
  LIPSYNC_VOICE_MAX_BYTES,
  billedSecondsOf,
  cutPart,
  joinParts,
  leadSilenceOf,
  lipsyncWaitMs,
  maxSecondsOf,
  partTargetSecondsFor,
  probeSeconds,
  probeSize,
  proxyShelfUrl,
  publicShelfUrl,
  shelfKeyOf,
  sleepMs,
  splitPlan,
  voiceTrack,
} from './lipsync-voice'
import { EDITORIAL_PREFIX, type AgentScope } from '../../editorial-key-scope'

export interface ToolContext {
  /** Set by the authenticated dispatcher, never by tool arguments. */
  scope?: AgentScope
  /** Подтверждён подписью или ключом. НЕ приходит из аргументов. */
  telegramId: string
  pool: { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> }
  /**
   * This request, so a prepared action can be handed back to the caller that
   * caused it and to nobody else.
   *
   * Minted per chat turn. Without it, "is anything pending for this person?"
   * was answerable by any concurrent request, and the one-time secret went to
   * whoever asked at the right moment rather than to whoever caused the draft.
   */
  turn?: string
  /**
   * Where the person is: 'bot', 'miniapp', 'ios', 'agent', 'unknown'.
   *
   * Needed because only some surfaces can CONFIRM an action. Preparing a
   * message on one that cannot is a promise nothing keeps.
   */
  surface?: string
  /**
   * The caller declared this call a health probe (MCP `params._meta.probe`),
   * e.g. `tri journal --probes`. The browser journal keeps probes apart so a person's
   * view of what the agent did is not filled with checks nobody asked for.
   */
  probe?: boolean
  /**
   * The chat lane this turn runs in (browser/lanes.ts): a lane other than
   * main works in a window of its own in the person's one browser. Absent is
   * main. Set only by code -- the chat route, after checking its shape and the
   * cap -- never from tool arguments.
   */
  lane?: string
  /**
   * The errand this turn is a step of (browser/errand.ts): the tabs it opens
   * are its own and the spare ones close when the step ends. Set only by code.
   */
  errand?: string
  /**
   * The caller will charge somebody ELSE for this work at a later, confirmed
   * moment (a service delivered in a DM: the recipient pays at the owner's
   * press). spendTokens then leaves the caller's wallet alone. Set only by
   * code, never from arguments.
   */
  chargeLater?: boolean
  /**
   * The bot whose initData proved `telegramId` on this request, as digits or
   * 'unknown' (auth.ts initDataBotOf); absent for every other credential. Set
   * only by code, for the per-bot privileged path counters
   * (countInitDataToolCall). Counts only: no tool decides anything by it.
   */
  initDataBot?: string
  /**
   * How long an image edit may wait for the provider inside THIS turn.
   * Set only by code (crm_deliver_photo: the sweep's step budget); absent
   * means the tool's own default. A task still drawing at the end of it is
   * not a failure -- see late-picture.ts.
   */
  imageWaitMs?: number
  /**
   * The conversation thread this turn writes its answer to, and whether the
   * turn is kept at all. Set only by the chat route. A picture that finishes
   * after the answer is posted there (agent-claims-honest.t27 v2,
   * late_file_posted) -- never into a turn nobody keeps.
   */
  thread?: string
  ephemeral?: boolean
  /**
   * THE CLIENT THIS TURN MAKES PICTURES FOR (a duet's buyer, a client
   * thread's client). Set only by code. While it is set, a picture of a
   * person is drawn from THAT person's face (client-face.ts) -- never from
   * the caller's avatar, never from a description.
   */
  faceOf?: string
  /**
   * WHERE A STORY REEL STARTED IN THIS TURN IS OFFERED (crm_story_reel `to`).
   * Set only by code: a duet sets "dm" (crm-duet.t27 v3, STORY_CARD_TO), so the
   * finished reel comes to the owner as a card for her DM. While it is set the
   * model's `to` is ignored -- a model's chat id would bind a group of hers.
   */
  storyTo?: string
  /**
   * Told the stills and clips of a story reel as they are made (story_reel).
   * Set only by code: the one-tap story job (story-next.ts) writes them to
   * its row, so a render redeployed mid-reel resumes from them instead of
   * drawing and paying for them again.
   */
  storyProgress?: (p: {
    stills: string[]
    clips: string[]
    stillTasks?: (StillTask | null)[]
  }) => Promise<unknown>
  /**
   * The stills a story job ordered and is still waiting for, one per scene
   * (story_reel). Set only by code, from the job's row -- never from a
   * model's arguments: a task named here can give a charge back.
   */
  storyStillTasks?: (StillTask | null)[]
  /**
   * Her own voice, one recorded piece per scene (story-voice-notes.ts), for
   * a reel with no clone. Set only by code, from her own voice notes -- never
   * from a model's arguments: a voice here is somebody's real voice.
   */
  storyVoices?: string[]
  /**
   * Told the provider's task id the moment an image edit is accepted, BEFORE
   * the wait (kie-image.ts runKieJob). Set only by code: crm_deliver_photo
   * puts the id on the person's debt at once, so a second request inside the
   * wait, or a render killed during it, does not pay for the portrait again.
   */
  onImageTask?: (
    taskId: string,
    paid?: { charged: number; op: string }
  ) => unknown
  /**
   * A turn of the unattended seller (the timer's sweep, /sweep, the owner's
   * "prepare" press -- all `tools_only`). Every picture in it is for a lead,
   * so the caller's own avatar -- the OWNER's face -- is never a default
   * there, and a picture drawn from text has nobody in it. Set only by code.
   */
  sellerSweep?: boolean
  /**
   * What the caller typed in THIS turn, on the bot surface, outside a sweep.
   * Set only by code (routes.ts). Read by assistant-opt-out.ts: a client who
   * switched the assistant off can still get the owner's OWN words, and this
   * is how a draft proves they are his rather than the model's.
   */
  ownerSaid?: string
  /**
   * The seller whose business DM this turn answers in: the server-keyed
   * seller_id (routes.ts), copied here by clientTurnContext on the business
   * surface only. Never from a model argument. Read by report_defect, which
   * files the client's fault under this owner.
   */
  dmSeller?: string
  /**
   * What a picture may print (printed-facts.ts, #3661): the person's own
   * words in this conversation, plus the agent's last answer if they said yes
   * to it. Set by the chat route from the request's history; absent for
   * sweeps and MCP calls, which then print without the check.
   */
  heard?: string
}

export interface AgentTool {
  name: string
  description: string
  /** JSON Schema аргументов — её же отдаём наружу по MCP tools/list. */
  parameters: Record<string, unknown>
  handler: (args: Record<string, any>, ctx: ToolContext) => Promise<unknown>
  /**
   * What this tool can spend through when its own name is not a priced op:
   * a TOKEN_PRICES op under another name, or a priced tool it borrows from
   * this registry. Its price is the highest of those (tool-charges.ts); a
   * price > 0 makes it a paid tool, which a dry run never offers.
   */
  charges?: readonly string[]
}

const noArgs = { type: 'object', properties: {}, additionalProperties: false }

/**
 * Адрес собственного сервера для внутренних вызовов (генерация, рендер, S3).
 * Тот же приём, что у templates_list: инструменты ходят в живые эндпоинты,
 * а не дублируют их логику.
 */
const selfBase = () =>
  process.env.SELF_URL || 'http://127.0.0.1:' + (process.env.PORT || '3000')

/**
 * THIS PROCESS, NOT ITS PUBLIC ADDRESS -- for a self-call that may take
 * longer than five minutes.
 *
 * SELF_URL is the render's public host, so a self-call through selfBase()
 * crosses Railway's edge, which closes a request after five minutes with no
 * data sent. Measured 2026-09-26: the owner's 23-second Kling reel, one call
 * of /api/generate/lipsync, was cut at exactly 300 013 ms (Railway's HTTP log:
 * host vibee-render-production.up.railway.app, 499 upstream, 502 to us) while
 * KIE was still drawing. The route lives in this very process; the loopback
 * has no edge to cut it. The port is the one render-server.ts listens on.
 */
const loopbackBase = () => 'http://127.0.0.1:' + (process.env.PORT || '3333')

/**
 * Self-call инструментов. На проде гвард в режиме enforce: вызов самого
 * себя без ключа отбивается 401 (локальный warn это маскировал — второй
 * случай ловушки «новый маршрут режется гвардом»). Представляемся
 * серверным ключом, как это делает бот.
 */
/**
 * The caller's own Telegram avatar, as a URL a third-party model can fetch.
 *
 * TWO REASONS THIS IS NOT A ONE-LINER.
 *
 * 1. THE PROFILE URL IS NOT AN IMAGE. whoami hands back
 *    https://t.me/i/userpic/320/<hash>.svg -- an SVG placeholder, not the
 *    photograph. Feeding it to an image model produces a picture of nothing.
 * 2. THE TELEGRAM FILE URL CARRIES THE BOT TOKEN. api.telegram.org/file/bot
 *    <TOKEN>/<path> is the only way to fetch the real JPEG, and handing that
 *    address to an external provider would publish the token to it. So the
 *    bytes are pulled HERE and re-published to our own S3, and only that link
 *    leaves the building.
 *
 * Returns '' when there is no photo or no bot token, and the caller refuses
 * out loud rather than generating something unrelated.
 */
async function ownerAvatarUrl(ctx: any): Promise<string> {
  return avatarUrlViaBotApi(String(ctx?.telegramId || ''))
}

/** Re-publish image bytes on our own S3; '' when the upload is refused. */
export async function publishImageBytes(
  bytes: Buffer,
  contentType: string,
  filename: string
): Promise<string> {
  const up = await selfFetch(`${selfBase()}/upload`, {
    method: 'POST',
    headers: { 'Content-Type': contentType, 'X-Filename': filename },
    body: new Uint8Array(bytes),
  })
  const data: any = await up.json().catch(() => null)
  return data?.directUrl || ''
}

/**
 * A person's profile photo through the platform bot. Works only for people
 * the bot has met (every row in `users` has), and only if their privacy
 * settings show the photo to it.
 */
async function avatarUrlViaBotApi(tid: string): Promise<string> {
  const token =
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.BOT_TOKEN_1 ||
    process.env.TELEGRAM_CHANNEL_BOT_TOKEN ||
    ''
  if (!tid || !token) return ''
  try {
    const api = telegramApiFor(token)
    const list: any = await (
      await fetch(`${api}/getUserProfilePhotos?user_id=${tid}&limit=1`)
    ).json()
    const photo = list?.result?.photos?.[0]
    if (!photo?.length) return ''
    // Largest size: an img2img source is only as good as its pixels.
    const big = photo.reduce((a: any, b: any) => (b.width > a.width ? b : a))
    const file: any = await (
      await fetch(`${api}/getFile?file_id=${encodeURIComponent(big.file_id)}`)
    ).json()
    const path = file?.result?.file_path
    if (!path) return ''
    // On our own Bot API server this is its private file endpoint.
    const bin = await fetch(telegramFileUrlFor(token, path))
    if (!bin.ok) return ''
    const bytes = Buffer.from(await bin.arrayBuffer())
    return publishImageBytes(
      bytes,
      bin.headers.get('content-type') || 'image/jpeg',
      `avatar-${tid}-${Date.now()}.jpg`
    )
  } catch {
    // A missing avatar is not an error worth crashing a tool call over; the
    // caller turns '' into a stated refusal.
    return ''
  }
}

/**
 * THE LEAD'S PROFILE PHOTO, for the CRM lead magnet (crm_deliver_photo).
 *
 * Two doors, in order:
 *  1. the owner's own Telegram session (GramJS downloadProfilePhoto): the owner
 *     already sees this person in a dialog, so the photo is readable exactly
 *     as it is in the app, at full size;
 *  2. the platform bot's API (above), which only knows people it has met.
 *
 * '' when neither door has a photo. The caller says so and falls back to a
 * text-to-image picture instead of drawing a stranger and calling it them.
 */
/**
 * The profile photo through a user session, by @username or by bare id.
 *
 * Every tool call opens a NEW client (telegram-tools.ts `client`), so its
 * entity cache starts empty, and a bare id then fails with "Could not find
 * the input entity" -- for every person without a @username, not only after a
 * deploy. The send and read tools already warm the cache with the dialogs on
 * that failure (resolvingPeer); this path did not, so the lead magnet told the
 * owner "no avatar" for a client whose avatar he sees in his own chat list,
 * and the agent told the client he had no profile photo (production
 * 2026-09-22). Exported for the test.
 */
export async function profilePhotoViaSession(
  c: any,
  lead: { id: string; username?: string | null }
): Promise<unknown> {
  if (!c?.downloadProfilePhoto) return undefined
  const target = lead.username
    ? `@${String(lead.username).replace(/^@/, '')}`
    : String(lead.id)
  return resolvingPeer(c, target, () =>
    c.downloadProfilePhoto(target, { isBig: true })
  )
}

/**
 * EVERY profile photo of a person, newest first, up to `limit` (crm-story-reel
 * v31): Telegram keeps the history, and a story reel takes one per scene.
 * photos.GetUserPhotos through the same session and the same resolve-retry
 * as the single photo above; [] when the session cannot see any.
 */
export async function profilePhotosViaSession(
  c: any,
  lead: { id: string; username?: string | null },
  limit: number
): Promise<Buffer[]> {
  if (!c?.invoke || !c?.downloadMedia) return []
  const target = lead.username
    ? `@${String(lead.username).replace(/^@/, '')}`
    : String(lead.id)
  const { Api } = await import('telegram')
  return resolvingPeer(c, target, async () => {
    const userId = await c.getInputEntity(target)
    const r = await c.invoke(
      new Api.photos.GetUserPhotos({
        userId,
        offset: 0,
        maxId: BigInt(0) as never,
        limit,
      })
    )
    const out: Buffer[] = []
    for (const photo of (r?.photos ?? []).slice(0, limit)) {
      const bytes = await c.downloadMedia(photo, {}).catch(() => undefined)
      if (Buffer.isBuffer(bytes) && bytes.length > 0) out.push(bytes)
    }
    return out
  })
}

export async function leadAvatarUrl(
  ctx: any,
  lead: { id: string; username?: string | null }
): Promise<string> {
  try {
    const bytes = await withClient(ctx, c => profilePhotoViaSession(c, lead))
    if (Buffer.isBuffer(bytes) && bytes.length > 0) {
      const url = await publishImageBytes(
        bytes,
        'image/jpeg',
        `lead-avatar-${lead.id}-${Date.now()}.jpg`
      )
      if (url) return url
    }
  } catch (e) {
    console.warn(
      `[leadAvatarUrl] owner session gave no photo for ${lead.id}: ${String(e).slice(0, 120)}`
    )
  }
  return avatarUrlViaBotApi(lead.id)
}

/** What feed_publish tells the model to say: saved and waiting, not live. */
const SAVED_NOT_PUBLISHED =
  'ролик сохранён и ждёт одобрения в разделе «Ждут одобрения»; ' +
  'в ленте и в канале его увидят только после одобрения'

function selfFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {})
  const key = process.env.RENDER_API_KEY
  if (key) headers.set('X-Api-Key', key)
  return fetch(url, { ...init, headers })
}

/**
 * A PROVIDER'S FILE, MADE OURS -- and put where the person looks for it.
 *
 * Was the second half of image_edit. It is its own function because a picture
 * can now arrive AFTER the turn that paid for it (late-picture.ts), and a late
 * picture must be stored exactly the way an on-time one is: one copy of the
 * steps, not two that drift.
 */
/** What kind of file is kept: a picture by default, a song for music. */
export interface KeptKind {
  type: string
  ext: string
  mime: string
}
const PICTURE: KeptKind = {
  type: 'generated_image',
  ext: 'png',
  mime: 'image/png',
}

export async function keepGeneratedImage(
  ctx: ToolContext,
  providerUrl: string,
  note: string,
  kind: KeptKind = PICTURE
): Promise<
  | {
      ok: true
      url: string
      assetId: number | null
      assetError: string | null
    }
  | { ok: false; reason: string }
> {
  try {
    // The provider's link is temporary; pull the bytes into our own S3 before
    // handing the URL onward, exactly as image_generate does -- otherwise the
    // feed and the render show a broken image an hour later.
    const got = await fetch(providerUrl)
    if (!got.ok)
      return {
        ok: false,
        reason: `картинка готова, но не скачалась: HTTP ${got.status}`,
      }
    const bytes = Buffer.from(await got.arrayBuffer())
    const up = await selfFetch(`${selfBase()}/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': got.headers.get('content-type') || kind.mime,
        'X-Filename': `agent-edit-${Date.now()}.${kind.ext}`,
      },
      body: new Uint8Array(bytes),
    })
    const upData: any = await up.json().catch(() => null)
    if (!up.ok || !upData?.directUrl)
      return {
        ok: false,
        reason: `картинка готова, но не сохранилась: HTTP ${up.status}`,
      }
    /**
     * REGISTER THE FILE, OR IT DOES NOT EXIST FOR THE PERSON WHO PAID.
     *
     * The mini app -- which is where the owner sees an agent's work -- reads
     * the `assets` table, not S3. This tool shipped without the insert, so a
     * picture reached the bucket, the caller got a URL in a chat message, and
     * my_assets still showed 2026-08-24 as the newest file: a week stale.
     * Measured 2026-08-31 through the production MCP.
     *
     * A failure here must NOT fail the call: the picture exists and was paid
     * for. It is reported instead, so the gap is visible rather than silent.
     */
    let assetId: number | null = null
    let assetError: string | null = null
    try {
      const row = await ctx.pool.query(
        `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
         VALUES ($4, '', $1, '', $2, $3, 'agent')
         RETURNING id`,
        [
          ctx.telegramId,
          upData.directUrl,
          String(note).slice(0, 500),
          kind.type,
        ]
      )
      assetId = row.rows[0]?.id ?? null
    } catch (e) {
      assetError = String((e as Error)?.message || e).slice(0, 160)
    }
    return { ok: true, url: upData.directUrl, assetId, assetError }
  } catch (e) {
    return {
      ok: false,
      reason: `картинка готова, но не скопирована: ${String((e as Error)?.message || e).slice(0, 120)}`,
    }
  }
}

/**
 * Суточный лимит платных генераций на человека. Без него автономный цикл
 * (или просто любопытный агент) способен выкачать баланс провайдера за
 * одну ночь. Считаем по уже созданным файлам с bot_name='agent' — это
 * честнее счётчика в памяти: переживает рестарт и виден человеку в файлах.
 */
const DAILY_GENERATION_CAP = 60
export async function generationsLeftToday(ctx: ToolContext): Promise<number> {
  const r = await ctx.pool.query(
    `SELECT COUNT(*)::int AS n FROM assets
     WHERE telegram_id = $1 AND bot_name = 'agent'
       AND created_at > now() - interval '24 hours'`,
    [ctx.telegramId]
  )
  return DAILY_GENERATION_CAP - (r.rows[0]?.n ?? 0)
}

/**
 * ТОКЕНЫ — валюта генераций. Старт даём даром (20), дальше человек
 * пополняет звёздами Telegram (канал пополнения — за владельцем).
 * Прайс фиксирован и виден человеку везде: в чате, в my_balance и в
 * каждом результате платного инструмента.
 */
/**
 * Цены выводятся из СЕБЕСТОИМОСТИ (loop/PRICING.md — источник правды),
 * а не придумываются: единая долларовая база исключает продажу операций
 * в минус (видео раньше стоило 5 токенов ≈ $0.025 продажи при $0.10
 * себестоимости — прямые убытки на каждом ролике).
 */
/*
 * ЦЕНЫ БЕРУТСЯ ИЗ ОБЩЕЙ ТАБЛИЦЫ, А НЕ ИЗ СВОЕЙ.
 *
 * Здесь стояла ВТОРАЯ копия: свои `COST_PER_TOKEN_USD`, `OPERATION_COST_USD`
 * и `priceFor` — и БЕЗ НАЦЕНКИ. Пока общий путь считал 2 / 12 / 2 / 40,
 * агентский продавал по 1 / 6 / 1 / 20, то есть ровно по себестоимости.
 *
 * `billing-shared.ts` в своей шапке прямо говорит, что оба пути генерации
 * берут цены оттуда, «чтобы они не разошлись». Этот файл её не импортировал
 * ни разу — и они разошлись ровно вдвое, молча, потому что каждая таблица по
 * отдельности «посчитана верно». Тот же класс, что уже чинили между клиентом
 * и сервером (#1961), между списанием и возвратом (#1992).
 */
export {
  TOKEN_PRICES,
  COST_PER_TOKEN_USD,
  OPERATION_COST_USD,
} from './billing-shared'
import { START_TOKENS } from '../../../packages/vibee-atoms/src/token-wallet'
import {
  TOKEN_PRICES,
  COST_PER_TOKEN_USD,
  OPERATION_COST_USD,
  priceForModel,
  тысячиЗнаковКОплате, // cyrillic-ok: existing export
} from './billing-shared'

// The start gift: specs/automation/token-wallet.t27 START_TOKENS.
const TOKEN_START = START_TOKENS

/**
 * Wallets that belong to the HOUSE, not to a customer: the autopilot and any
 * other in-house automation running under an agent key. Their work costs us
 * nothing at a provider (a TrinityBlogReel render is local Remotion), so
 * metering them against a customer wallet only stops our own factory -- which
 * is exactly what happened on 2026-08-27, for 51 hours.
 *
 * The list itself lives in ../house-ids (HOUSE_TELEGRAM_IDS on the render
 * service): the render server reads it too, to send a finished reel from the
 * bot the owner talks to.
 */

/**
 * ИНВАРИАНТЫ ЦЕНЫ (PRICING.md, I1–I3). Вызов при загрузке модуля:
 * нарушение — громкий лог, а не падение прода; регресс-чек ловит дублирующе.
 * Менял прайс — перечитай инварианты здесь и в loop/regression-check.sh.
 */
export function validateTokenPricing(): { ok: boolean; нарушено: string[] } {
  const нарушено: string[] = []
  // I2: единая база — каждая операция не дешевле себестоимости в токенах
  for (const [op, price] of Object.entries(TOKEN_PRICES)) {
    if (price < OPERATION_COST_USD[op] / COST_PER_TOKEN_USD) {
      нарушено.push(`I2: ${op} продаётся ниже себестоимости (${price} токенов)`)
    }
  }
  // I1: маржа ≥ 50% против самого дешёвого пакета продажи ($0.0152/токен)
  const SALE_USD_PER_TOKEN = 0.0152
  if (COST_PER_TOKEN_USD > SALE_USD_PER_TOKEN * 0.5) {
    нарушено.push('I1: себестоимость токена выше 50% цены продажи')
  }
  // I3: старт-бонус ≤ $0.15 себестоимости
  if (TOKEN_START * COST_PER_TOKEN_USD > 0.15) {
    нарушено.push(`I3: старт-бонус ${TOKEN_START} токенов дороже $0.15`)
  }
  return { ok: нарушено.length === 0, нарушено }
}
const pricingCheck = validateTokenPricing()
if (!pricingCheck.ok) {
  // Не роняем сервис, но крик в логах: это ошибка ценообразования.
  console.error('❌ [PRICING] нарушены инварианты:', pricingCheck.нарушено)
}

async function ensureTokenRow(ctx: ToolContext): Promise<number> {
  // The start grant is a movement: recorded once as 'grant' (src/token-ledger.ts).
  return grantWelcomeIfNew(ctx.pool, ctx.telegramId, TOKEN_START)
}

/** Запущенные рендеры: чат без состояния, иначе renderId теряется навсегда. */
async function ensureRendersTable(ctx: ToolContext): Promise<void> {
  await ctx.pool.query(
    `CREATE TABLE IF NOT EXISTS agent_renders (
       id          serial PRIMARY KEY,
       telegram_id text NOT NULL,
       render_id   text NOT NULL UNIQUE,
       title       text,
       created_at  timestamptz NOT NULL DEFAULT now()
     )`
  )
  await ctx.pool.query(
    `CREATE INDEX IF NOT EXISTS agent_renders_owner
       ON agent_renders (telegram_id, created_at DESC)`
  )
  /*
   * The table is already live, so new columns are added separately.
   *
   * fingerprint - the same composition with the same props (renderFingerprint).
   * output_url  - what actually came out; empty while nothing has.
   * owed_tokens - HOW MUCH THIS RENDER HAS NOT YET EARNED. The charge happens
   *               before the start, and the outcome can arrive minutes later,
   *               sometimes in a different turn of the conversation. Without
   *               this number there is nobody left to compute a refund from:
   *               the chat holds no state.
   */
  await ctx.pool.query(
    `ALTER TABLE agent_renders ADD COLUMN IF NOT EXISTS fingerprint text`
  )
  await ctx.pool.query(
    `ALTER TABLE agent_renders ADD COLUMN IF NOT EXISTS output_url text`
  )
  await ctx.pool.query(
    `ALTER TABLE agent_renders ADD COLUMN IF NOT EXISTS owed_tokens integer NOT NULL DEFAULT 0`
  )
  await ctx.pool.query(
    `CREATE INDEX IF NOT EXISTS agent_renders_fingerprint
       ON agent_renders (telegram_id, fingerprint, created_at DESC)`
  )
}

/** Keys sorted: {a,b} and {b,a} are one piece of work, not two. */
function stableJson(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null'
  if (Array.isArray(v)) return '[' + v.map(stableJson).join(',') + ']'
  const o = v as Record<string, unknown>
  return (
    '{' +
    Object.keys(o)
      .sort()
      .map(k => JSON.stringify(k) + ':' + stableJson(o[k]))
      .join(',') +
    '}'
  )
}

/**
 * The fingerprint of a job: the composition plus its inputs.
 *
 * MEASURED ON A REAL PERSON. On 2026-09-15 one lead paid for three
 * builds in a row. One failed; the other two returned EXACTLY ONE file:
 * sha256 79741cd2..., 1 426 269 bytes, 1080x1920, 30.000 s - byte-identical
 * mp4s under two different renderIds. Two charges for one result.
 *
 * Remotion is deterministic: frames are drawn from props. So a repeat with
 * the same props is not "another attempt", it is a copy of a file already
 * paid for, and there is nothing to charge for a second time.
 */
function renderFingerprint(compositionId: string, props: unknown): string {
  return (
    createHash('sha256')
      .update(String(compositionId))
      // A zero byte, written as the ESCAPE: the same byte reaches the hash,
      // but the file stays text. As a raw byte it made grep call all 2888
      // lines of this registry binary, and every shell-side check went
      // blind to the file that decides which tools the model is offered.
      .update('\0')
      .update(stableJson(props ?? {}))
      .digest('hex')
  )
}

/** A finished file with the same fingerprint: if it exists, there is no work. */
async function recentTwin(
  ctx: ToolContext,
  fingerprint: string
): Promise<{ renderId: string; url: string } | null> {
  try {
    const r = await ctx.pool.query(
      `SELECT render_id, output_url FROM agent_renders
        WHERE telegram_id = $1 AND fingerprint = $2 AND output_url IS NOT NULL
          AND created_at > now() - interval '24 hours'
        ORDER BY created_at DESC LIMIT 1`,
      [ctx.telegramId, fingerprint]
    )
    const row = r.rows[0]
    if (!row?.output_url) return null
    return { renderId: String(row.render_id), url: String(row.output_url) }
  } catch (e) {
    // No twin found means we simply render again. Throwing here is worse.
    console.error('[рендеры] не смог поискать близнеца', e)
    return null
  }
}

/**
 * The work is done: the file is recorded, the money is earned.
 *
 * Zeroing owed_tokens here does the same job as it does on a refund: once a
 * render is settled there is nothing left to give back. One row cannot be
 * settled twice.
 */
async function markRenderDelivered(
  ctx: ToolContext,
  renderId: string,
  url: string
): Promise<void> {
  try {
    await ctx.pool.query(
      `UPDATE agent_renders SET output_url = $3, owed_tokens = 0
        WHERE render_id = $1 AND telegram_id = $2`,
      [renderId, ctx.telegramId, url]
    )
  } catch (e) {
    console.error('[рендеры] не записал результат', renderId, e)
  }
}

/**
 * A RENDER IS REFUNDED EXACTLY ONCE.
 *
 * The decision to refund and the removal of the amount from the row are one
 * UPDATE: `owed_tokens > 0` in the WHERE, the amount itself in the RETURNING.
 * A second call (the agent polled status twice, the human pressed again)
 * finds no row and mints no tokens out of thin air. The deduction in
 * spendTokens is built the same way.
 *
 * The HOUSE never reaches this by accident: spendTokens charges the house
 * zero, so owed_tokens is 0, so the WHERE does not match. House symmetry
 * holds without a branch of its own.
 */
async function refundRenderOnce(
  ctx: ToolContext,
  renderId: string,
  why: string
): Promise<number> {
  try {
    const r = await ctx.pool.query(
      `UPDATE agent_renders SET owed_tokens = 0
        WHERE render_id = $1 AND telegram_id = $2 AND owed_tokens > 0
        RETURNING owed_tokens AS owed`,
      [renderId, ctx.telegramId]
    )
    // The amount was MEASURED by the deduction and written into the row:
    // re-deriving it from the price table is wrong, the price may have moved.
    const owed = Number(r.rows[0]?.owed ?? 0)
    if (owed > 0) await refundTokens(ctx, 'reel_render', why, owed)
    return owed
  } catch (e) {
    console.error('[рендеры] не смог рассчитаться по', renderId, e)
    return 0
  }
}

/** Таблица скиллов создаётся лениво при первом обращении — как user_soul. */
async function ensureSkillsTable(ctx: ToolContext): Promise<void> {
  await ctx.pool.query(
    `CREATE TABLE IF NOT EXISTS user_skills (
       id          serial PRIMARY KEY,
       telegram_id text NOT NULL,
       name        text NOT NULL,
       content     text NOT NULL,
       created_at  timestamptz NOT NULL DEFAULT now(),
       updated_at  timestamptz NOT NULL DEFAULT now(),
       UNIQUE (telegram_id, name)
     )`
  )
  // Маркетплейс: публичность скилла — отдельная колонка, приватность
  // по умолчанию; витрина читает только is_public.
  await ctx.pool.query(
    `ALTER TABLE user_skills ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false`
  )
}

/** Списание с честным отказом: недостаток — это ответ, а не исключение. */
async function spendTokens(
  ctx: ToolContext,
  tool: string,
  /**
   * The model the price belongs to, when one tool sells several prices -- a
   * video clip is priced by its length (billing-shared `priceForModel`). The
   * SAME lookup `spendByTid` makes, so the agent and the Mini App cannot
   * charge two numbers for one clip. A model with no price is refused, never
   * charged the tool's flat price.
   */
  modelId?: string,
  /**
   * How many units the price is for, when the tool is sold per unit -- a
   * lipsync by the second of voice (billing-shared PER_SECOND_OPS). One
   * deduction for the whole quantity, so a failure refunds exactly one sum.
   * Anything that is not a positive whole number prices to zero and is
   * refused below, never charged as one unit.
   */
  quantity = 1
): Promise<{
  ok: boolean
  потрачено?: number
  осталось?: number
  причина?: string
}> {
  const units = Number.isInteger(quantity) && quantity > 0 ? quantity : 0
  const price =
    (modelId === undefined
      ? TOKEN_PRICES[tool]
      : (priceForModel(tool, modelId) ?? 0)) * units
  /*
   * A TOOL WITHOUT A PRICE IS REFUSED, NOT GIVEN AWAY.
   *
   * The same branch was closed in billing-shared's spendByTid (#2206) and did
   * not travel here, which is the point: this file is the SECOND implementation
   * of a charge, and it is the one with daily traffic. Two ways in, not one:
   * a tool added without a price, and -- more likely -- a price that computes
   * to zero, because TOKEN_PRICES entries are priceFor(op) and priceFor returns
   * 0 when the cost table has no row. The key is present, the table looks
   * complete, and the work is free.
   */
  if (!price) return { ok: false, причина: `нет цены для «${tool}»` } // cyrillic-ok: existing API field and log text

  // THE HOUSE DOES NOT BILL ITSELF.
  //
  // The autopilot runs as a normal agent key, so its telegram_id is a normal
  // wallet: it got the TOKEN_START grant of 20, spent 1 per reel, and on
  // 2026-08-27 hit zero and refused forever. The content factory then stood
  // still for 51 hours with the journal line about missing tokens -- the
  // journal -- a self-inflicted stop, since a TrinityBlogReel render costs the
  // house nothing at any provider (local Remotion). The b-roll path already
  // sidesteps this by calling the render API server-to-server with
  // RENDER_API_KEY (a CHANNEL expense, not a human wallet); reel_render simply
  // never got the same treatment.
  //
  // Allowlist rather than making the operation free for everyone: pricing for
  // real users is a product decision, not a bug fix.
  if (HOUSE_TELEGRAM_IDS.includes(ctx.telegramId)) {
    console.log(`[токены] дом не платит себе: «${tool}» для ${ctx.telegramId}`) // cyrillic-ok: log text
    return { ok: true, потрачено: 0 } // cyrillic-ok: existing return field
  }
  // Somebody else pays later, once, at a confirmed moment (see ToolContext).
  // Without this the picture for a DM was paid twice: here by the owner,
  // then by the recipient at the press.
  if (ctx.chargeLater) {
    console.log(
      `[токены] отложено на получателя: «${tool}» для ${ctx.telegramId}`
    ) // cyrillic-ok: log text
    return { ok: true, потрачено: 0 } // cyrillic-ok: existing return field
  }

  // Проверка баланса и списание — ОДНИМ атомарным запросом.
  //
  // Раньше было два шага: сначала read balance, потом безусловный
  // `balance = balance - price`. Между ними — окно гонки: два параллельных
  // вызова (человек нажал дважды, агент запустил две генерации) оба читают
  // balance=25, оба проходят проверку `25 >= 20`, оба списывают по 20 — и
  // баланс уходит в −15. Владелец платит за то, за что не заплатили.
  //
  // `WHERE balance >= $price` делает проверку и вычитание неделимыми: под
  // READ COMMITTED второй UPDATE ждёт блокировку строки, перечитывает уже
  // списанный баланс и не проходит условие — 0 строк, честный отказ.
  await ensureTokenRow(ctx) // гарантируем, что строка есть
  // One statement checks and debits; the ledger row names the tool. See
  // src/token-ledger.ts — the only writer of user_tokens.
  const r = await moveTokens(ctx.pool, {
    telegramId: ctx.telegramId,
    delta: -price,
    kind: 'spend',
    reason: modelId
      ? `${tool} ${modelId}`
      : units > 1
        ? `${tool} x${units}`
        : tool,
    meta: modelId ? { tool, modelId } : units > 1 ? { tool, units } : { tool },
  })
  if (!r.ok) {
    const balance = r.balance
    return {
      ok: false,
      // cyrillic-ok: the tools’ answer fields
      причина:
        `не хватает токенов: нужно ${price}, есть ${balance}. ` +
        'Пополняется звёздами Telegram — скажи человеку и предложи бесплатные действия (лента, SOUL, ремикс из готовых файлов)',
    }
  }
  /*
   * THE HIVE JOURNAL GOES HERE, BECAUSE THIS IS THE CHOKEPOINT.
   *
   * Every paid agent tool passes through this deduction: image, image edit,
   * audio, video, reel render. An event placed in each of the five separately
   * would mean five places to remember -- and the sixth tool added tomorrow
   * would never reach the feed.
   *
   * Written AFTER a successful UPDATE: a deduction that did not happen (not
   * enough balance) is a refusal, not a spend, and it is not money in the feed.
   *
   * The house never gets here: it returns early above and genuinely spends
   * nothing.
   */
  void record(ctx.pool, {
    kind: 'tokens-spent',
    who: ctx.telegramId,
    amount: -price,
    what: tool,
  })

  return { ok: true, потрачено: price, осталось: r.balance }
}

/** Our voice-clone service's queue: one line at a time, as it speaks. */
let ourCloneQueue: Promise<unknown> = Promise.resolve()

/**
 * The owner's line spoken by our own voice-clone service (voice-clone-speak.ts),
 * found in the registry at call time: the tool is pushed after TOOLS is
 * declared. Cloning is locked to the owner and keepers, and checked here
 * BEFORE the line joins the queue; the tool's own gates still apply on top
 * (the owner's sample is spoken for the owner alone, so a keeper is refused
 * there). The language is read off the line itself.
 */
async function ownerVoiceViaOurClone(
  text: string,
  ctx: ToolContext
): Promise<
  | { done: true; url: string; seconds: number | null }
  | { done: false; reason: string }
> {
  if (!isOwnerOrKeeper(String(ctx?.telegramId ?? '')))
    return { done: false, reason: VOICE_CLONE_LOCKED_REASON }
  const tool = TOOLS.find(t => t.name === 'voice_clone_speak')
  if (!tool)
    return { done: false, reason: 'voice_clone_speak is not registered' }
  const lang = /[\u0400-\u04FF]/.test(text) ? 'ru' : 'en'
  /*
   * ONE AT A TIME. The service synthesises one line at a time on CPU and
   * answers 503 at once to the next; story_reel voices every scene at once
   * (Promise.all), so all but one scene used to fail. The lines queue here,
   * and a line that still meets "busy" (another caller) backs off -- the
   * longer of its own step and the service's Retry-After -- until one
   * overall deadline (speakWithBusyRetry, OUR_CLONE_BUSY_RETRY).
   */
  const turn = ourCloneQueue.then(() =>
    speakWithBusyRetry(() => tool.handler({ text, lang }, ctx), {
      ...OUR_CLONE_BUSY_RETRY,
      sleep: ms => new Promise(r => setTimeout(r, ms)),
      now: () => Date.now(),
    })
  )
  ourCloneQueue = turn.catch(() => undefined)
  const out: any = await turn
  if (out?.done && out.url)
    return { done: true, url: String(out.url), seconds: out.seconds ?? null }
  return { done: false, reason: String(out?.reason || 'no audio') }
}

/**
 * What a failed lipsync tells the person about the money, and only what is
 * true: "returned" when the refund went through, "nothing was charged" when
 * nothing was (the house, a delivery paid later), and the failure of the
 * refund when it failed -- the line used to say "returned" in all three.
 */
export function lipsyncRefundWords(
  charged: number | undefined,
  refunded: boolean
): string {
  if (!charged) return 'Ничего не списано.'
  return refunded
    ? `Токены возвращены (${charged}).`
    : `Возврат ${charged} ток. не прошёл — это видно в журнале, его вернут вручную.`
}

/**
 * ВОЗВРАТ токенов, если работа не сделана.
 *
 * ЦЕНА ОТСУТСТВИЯ, ИЗМЕРЕННАЯ. Списание стояло ПЕРЕД вызовом провайдера, а
 * возврата не было вовсе — ни одного на весь файл. Замер 2026-08-26 прямыми
 * запросами к провайдерам: у FAL «User is locked. Reason: Exhausted balance»,
 * ключ ElevenLabs хранит идентификатор вместо ключа. То есть человек просил
 * картинку, у него списывался токен, провайдер отвечал отказом — и токен
 * пропадал. За озвучку так пропадало шесть.
 *
 * Возврат идёт тем же UPDATE, что и списание, и НЕ роняет ответ: если
 * вернуть не удалось, инструмент всё равно честно скажет, что не получилось,
 * а расхождение уйдёт в лог. Молча проглотить отказ хуже, чем показать его.
 */
async function refundTokens(
  ctx: ToolContext,
  tool: string,
  why: string,
  /**
   * What the charge actually took, when the caller kept it.
   *
   * spendTokens MEASURES the deduction and returns it. Re-deriving the price
   * here is a second computation from a table that moves, and the same shape
   * already went wrong in the sibling implementation: 540 charged, 60 given
   * back. One number cannot drift from itself.
   */
  exact?: number,
  /**
   * Give back AT MOST ONCE under this reference (token_ledger's unique
   * (kind, ref)). A late picture has two paths that can notice it never
   * came -- image_edit's own watch, and a story job resuming after a
   * redeploy killed that watch -- and only one of them may pay.
   */
  ref?: string
): Promise<boolean> {
  const price =
    typeof exact === 'number' && exact > 0 ? exact : TOKEN_PRICES[tool]
  if (!price) {
    // Not "nothing to do": somebody was charged and this is the path meant to
    // give it back. Silence here is the difference between a refund that did
    // not happen and one that never was attempted.
    console.error(
      `[токены] ВОЗВРАТ НЕВОЗМОЖЕН: нет суммы для «${tool}» (${why})` // cyrillic-ok: existing log text
    )
    return false
  }

  /**
   * THE HOUSE IS NOT PAID BY ITSELF EITHER -- the mirror of spendTokens.
   *
   * spendTokens returns early for a HOUSE wallet and charges it nothing. This
   * function did not, so a failed house operation credited the full price that
   * was never taken: tokens minted out of nothing, and the house balance drifts
   * upward by one price per provider failure. The exemption has to hold on BOTH
   * sides or it is not an exemption, it is a faucet.
   *
   * This also has to land BEFORE any new refund is added elsewhere in this
   * file: every refund site that exists today, and every one added tomorrow,
   * mints for a house wallet until this branch is here.
   */
  if (HOUSE_TELEGRAM_IDS.includes(ctx.telegramId)) {
    console.log(
      `[токены] дом не возвращает себе: «${tool}» для ${ctx.telegramId}` // cyrillic-ok: log text
    )
    return false
  }
  /*
   * NOTHING TAKEN, NOTHING GIVEN BACK -- the same mirror, for chargeLater.
   *
   * spendTokens takes nothing from a caller whose work somebody else pays for
   * at the press (a paid delivery in a DM) and reports zero spent. The price
   * line at the top of this function turned that 0 into "no exact amount" and
   * refunded the TABLE price: a failed paid portrait credited the owner 12
   * tokens that were never charged. Found while routing the paid delivery
   * through image_edit (2026-09-21); image_generate had the same hole.
   */
  if (ctx.chargeLater || exact === 0) {
    console.log(
      `[токены] списано не было, возвращать нечего: «${tool}» для ${ctx.telegramId}` // cyrillic-ok: log text
    )
    return false
  }

  try {
    const moved = await moveTokens(ctx.pool, {
      telegramId: ctx.telegramId,
      delta: price,
      kind: 'refund',
      reason: `refund: ${tool} (${why})`,
      meta: { tool, why },
      ...(ref ? { ref, once: true } : {}),
    })
    if (!moved.ok) {
      // The other path already gave it back: that is the guard working.
      console.log(
        `[токены] возврат не повторён (${moved.reason}): «${tool}» ${ref ?? ''}`
      ) // cyrillic-ok: log text
      return false
    }
    console.log(`[токены] возврат ${price} за «${tool}»: ${why}`)
    /*
     * A refund is ATTENTION, not an ordinary event.
     *
     * A refund happens exactly when a provider refused: the person got nothing
     * and noticed. The 2026-08-26 measurement showed where that leads without
     * observation -- FAL said "Exhausted balance", the ElevenLabs key held an
     * identifier instead of a key, and people spent months asking for images
     * and getting refusals. A run of refunds within an hour means a provider
     * is down, and that must be seen in the same hour, not through complaints.
     */
    void record(ctx.pool, {
      kind: 'tokens-refunded',
      who: ctx.telegramId,
      amount: price,
      what: `${tool}: ${why}`,
      severity: 'attention',
    })
    return true
  } catch (e) {
    console.error(`[токены] ВОЗВРАТ НЕ ВЫПОЛНЕН ${price} за «${tool}»`, e)
    /*
     * A refund that did NOT go through is an alarm. The provider refused the
     * person and the token was taken from them anyway. This is the only place
     * in the file where the gap between what was charged and what was done
     * becomes permanent.
     */
    void record(ctx.pool, {
      kind: 'failure',
      who: ctx.telegramId,
      amount: price,
      what: `refund for "${tool}" did not go through`,
      severity: 'alarm',
    })
    return false
  }
}

/**
 * GIVE BACK THE CHARGE OF A PICTURE THAT NEVER CAME -- at most once per task.
 *
 * For a caller that kept the task and what its charge took (a story job,
 * story-template.ts): the same refund, under the same ledger reference, as
 * image_edit's own watch gives. Whichever of the two notices first pays;
 * the other finds the reference taken. An unknown charge gives nothing back:
 * a refund is never re-derived from a price table.
 */
export async function refundLateImage(
  ctx: ToolContext,
  t: { task: string; op?: string; charged?: number },
  why: string
): Promise<void> {
  await refundTokens(
    ctx,
    t.op || 'image_edit',
    why,
    t.charged ?? 0,
    lateRefundRef(t.task)
  )
}

/**
 * GIVE BACK A VOICE SPLIT_REEL PAID FOR AND THEN REFUSED FOR ITS LENGTH --
 * at most once per voice (split-reel.t27 v8, REFUND_TOO_LONG_VOICE).
 *
 * split_reel estimates a voice from its text before paying for it, at the
 * pace of the one voice the repo has measured. A slower voice passes that
 * estimate and is measured past the ceiling only once it exists: the one
 * refusal after the charge. The sum goes back exactly as audio_generate's
 * receipt named it, under the voice's own ledger reference; a charge of
 * nothing (the house, chargeLater) gives nothing back. True only when the
 * tokens moved, so the answer never says "given back" for a refund that
 * the ledger refused or the database dropped.
 */
export async function refundTooLongVoice(
  ctx: ToolContext,
  voice: { url: string; charged: number },
  why: string
): Promise<boolean> {
  if (!(voice.charged > 0)) return false
  return refundTokens(
    ctx,
    'audio_generate',
    why,
    voice.charged,
    `split-reel-too-long:${voice.url}`
  )
}

/** Допишет стоимость к результату инструмента, если она есть. */
async function withTokens<T extends object>(
  ctx: ToolContext,
  tool: string,
  result: T,
  /**
   * What the charge actually took, when the tool's price depends on the
   * request (a 10-second clip is not the table's 5-second price). Without it
   * the receipt would name the table price, not the one paid.
   */
  spent?: number
): Promise<T & { токены?: { потрачено: number; осталось: number } }> {
  const price = spent ?? TOKEN_PRICES[tool]
  if (!price) return result
  const balance = await ensureTokenRow(ctx)
  return { ...result, токены: { потрачено: price, осталось: balance } }
}

import { ценаТокенов } from './token-packs'
import { CRM_TOOLS } from './crm-tools'
import { CRM_AGENT_LINK_TOOLS } from './crm-agent-link-tool'
import { CRM_DUET_TOOLS } from './crm-duet-tool'
import { registerChargingTools } from './tool-charges'
import { CRM_CLIENT_TOOLS } from './crm-client-setup-tool'
import { CRM_ONBOARD_TOOLS } from './crm-client-onboard'
import { CRM_CLIENT_WORKSPACE_TOOLS } from './crm-client-workspace-tools'
import { CRM_AVATAR_TOOLS } from './crm-avatars'
import { CRM_MOVE_STATS_TOOLS } from './crm-move-stats'
import { CRM_MAP_TOOLS } from './crm-map'
import { CRM_CLIENT_GROUP_TOOLS } from './crm-client-group'
import { OFFICE_CRM_TOOLS } from './office-crm'
import { CRM_CLIENT_TIMELINE_TOOLS } from './crm-client-timeline'
import { CRM_REVENUE_TOOLS } from './crm-revenue-tool'
import { CRM_TOUCH_TOOLS } from './crm-touch-tools'
import { DEFECT_TOOLS } from './client-defects'
import { CRM_OFFER_TOOLS } from './crm-offer-tool'
import { CLUB_INVOICE_TOOLS } from './club-invoice-tool'
import { makeCrmDeliverTools } from './crm-deliver-tool'
import { REEL_ANALYZE_TOOLS } from './reel-analyze'
import {
  LIVE_VOICE_SAMPLE,
  OUR_CLONE_BUSY_RETRY,
  VOICE_CLONE_LOCKED_REASON,
  makeVoiceCloneSpeakTool,
  speakWithBusyRetry,
  voiceCloneEnv,
} from './voice-clone-speak'
import { CRM_MEMORY_TOOLS } from './crm-memory-tools'
import { CRM_GROUP_TOOLS } from './crm-group-tools'
import { AUTOPILOT_TOOLS } from './autopilot-tools'
import { OWNER_MUTE_TOOLS } from './owner-mute-tools'
import { OUTCOMES_TOOLS } from './outcomes-tool'
import { CRM_DROP_TOOLS } from './crm-drop-tool'
import { CRM_SUMMARY_TOOLS } from './crm-summary-tool'
import { CRM_SELLERS_TOOLS } from './crm-sellers-tool'
import { HIVE_TOOLS, botsOwnedBy } from './hive-tools'
import { QUEEN_GROWTH_TOOLS } from './queen-growth'
import { HIVE_BOARD_TOOLS } from './hive-board-tool'
import { CLUB_CASH_TOOLS } from './club-cash'
import { BOTFATHER_TOOLS } from './botfather-main-app'
import { BOT_CREATE_TOOLS } from './managed-bot-create'
import { TABS_TOOLS } from './topic-tabs-tools'
import { visibilityOf, keepers } from '../hive/roles'
import { record } from '../hive/journal'
import {
  TELEGRAM_TOOLS,
  withClient,
  COMPACT_HIDDEN,
  OWNER_TELEGRAM_ID,
  isOwnerOrKeeper,
  isPlatformOwner,
} from './telegram-tools'
import { countInitDataBot } from '../auth/initdata-bot-counts'
import { PROJECT_TOOLS } from './project-tools'
import { onLateOutcome } from './late-file'
import { confirmFirst, factsIn, unconfirmedFacts } from './printed-facts'
import {
  backgroundPrompt,
  overlayFactsOnPicture,
  overlayRefusedHint,
} from './poster-facts-draw'
import {
  backgroundFor,
  keepBackground,
  sizeKey,
  type Background,
} from './poster-backgrounds'

/** Whose background it is: the person, the client this turn draws for, the surface. */
const backgroundOwner = (ctx: ToolContext): string =>
  [
    ctx.telegramId,
    ctx.faceOf ?? '',
    ctx.sellerSweep ? 'sweep' : '',
    ctx.surface ?? '',
  ].join('\n')

/**
 * The title drawn on a background already paid for (#3733): no provider
 * call, no charge, nothing spent from the daily cap.
 */
async function redrawOnKeptBackground(
  args: Record<string, any>,
  ctx: ToolContext,
  kept: Background,
  title: string
): Promise<unknown> {
  const prompt = String(args.prompt ?? '')
  const drawn = await overlayFactsOnPicture(
    factsIn(prompt),
    kept.bytes,
    kept.contentType,
    { title }
  )
  const ext = drawn.contentType.includes('png')
    ? 'png'
    : drawn.contentType.includes('webp')
      ? 'webp'
      : 'jpg'
  const up = await selfFetch(`${selfBase()}/upload`, {
    method: 'POST',
    headers: {
      'Content-Type': drawn.contentType,
      'X-Filename': `agent-image-${Date.now()}.${ext}`,
    },
    body: new Uint8Array(drawn.bytes),
  })
  const upData: any = await up.json().catch(() => null)
  if (!up.ok || !upData?.directUrl)
    return {
      сделано: false, // cyrillic-ok: the tools’ answer fields
      причина: `S3 не принял файл: HTTP ${up.status}`, // cyrillic-ok: the tools’ answer fields
    }
  const r = await ctx.pool.query(
    `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
     VALUES ('generated_image', '', $1, '', $2, $3, 'agent')
     RETURNING id, created_at::text`,
    [ctx.telegramId, upData.directUrl, prompt]
  )
  const unprinted = overlayRefusedHint(drawn.note)
  return {
    сделано: true, // cyrillic-ok: the tools’ answer fields
    url: upData.directUrl,
    id: r.rows[0]?.id,
    provider: kept.provider,
    watermark: null,
    tried: [],
    redrawn: true,
    ...(drawn.note ? { factsOverlay: drawn.note } : {}),
    подсказка: `Название дорисовано на прежний фон: новой генерации и списания не было. ${unprinted ? unprinted + ' ' : ''}ссылка готова: отдай её в reel_render как слой или в feed_publish. ${UNSEEN_PICTURE_HINT}`, // cyrillic-ok: the tools’ answer fields
  }
}

export const TOOLS: AgentTool[] = [
  {
    name: 'whoami',
    description:
      'Кто вызывает инструменты: telegram_id, имя, ССЫЛКА НА ЕГО ФОТО и сколько у него ' +
      'опубликованных роликов. Зови ПЕРВЫМ, когда человек просит сделать что-то «про меня»: ' +
      'зная имя и лицо, историю можно строить про него, а не про абстракцию.',
    parameters: noArgs,
    async handler(_args, ctx) {
      if (ctx.scope === 'leela-editorial')
        return { telegram_id: ctx.telegramId }
      /**
       * Аватар входит в ответ НАМЕРЕННО.
       *
       * Владелец попросил прямо: «аватарка юзера по дефолту фото — добавь в
       * контекст агенту, чтобы он из него создавал историю». До этого агент
       * не видел лица человека вообще: ни в одном инструменте не было ссылки
       * на фото, и «сделай ролик про меня» он мог только выдумать.
       *
       * Берём из profiles, а не из users: синк из Telegram пишет аватар
       * именно туда, и там же он обновляется, когда человек меняет фото.
       */
      const u = await ctx.pool.query(
        `SELECT u.telegram_id, COALESCE(u.username,'') AS username,
                COALESCE(u.first_name,'') AS first_name,
                COALESCE(p.avatar_url, '') AS avatar_url,
                COALESCE(p.display_name, '') AS display_name
         FROM users u
         LEFT JOIN profiles p ON p.telegram_id = u.telegram_id
         WHERE u.telegram_id = $1 LIMIT 1`,
        [ctx.telegramId]
      )
      const c = await ctx.pool.query(
        `SELECT COUNT(*)::int AS n FROM public_templates
         WHERE telegram_id = $1 AND is_public = TRUE AND deleted_at IS NULL`,
        [ctx.telegramId]
      )
      const профиль = u.rows[0] ?? null
      /*
       * The app profile holds a photo only after the person opened the app.
       * A client who never did still has a Telegram avatar: ask the bot for
       * it before saying anything about a photo (production 2026-09-22: the
       * agent told a client with a perfectly visible avatar that he had no
       * profile photo).
       */
      const аватар =
        String(профиль?.avatar_url || '') ||
        (await avatarUrlViaBotApi(String(ctx.telegramId)).catch(() => ''))
      /*
       * The caller's hive role (keeper, owner or bee) from the same
       * visibilityOf that scopes the hive tools, so a signed-in surface can
       * show it without guessing. Display only: permissions stay checked where
       * they are enforced. visibilityOf fails closed -- an ownership lookup
       * that throws or answers an error status leaves the caller a bee.
       *
       * The lookup is a Supabase fetch with no timeout, and nothing above this
       * handler has one either. A Supabase that accepts the connection and
       * never answers would hold whoami -- the tool agents are told to call
       * first -- for minutes, for a display-only label. So a stall is turned
       * into an error here, which visibilityOf already reads as bee. Only this
       * call is bounded; the shared botsOwnedBy is unchanged.
       */
      let ownershipTimer: ReturnType<typeof setTimeout> | undefined
      const { role } = await visibilityOf(ctx.telegramId, {
        botsOwnedBy: id =>
          Promise.race([
            botsOwnedBy(id),
            new Promise<string[]>((_, reject) => {
              ownershipTimer = setTimeout(
                () => reject(new Error('avatars lookup timed out')),
                1500
              )
            }),
          ]),
      }).finally(() => clearTimeout(ownershipTimer))
      return {
        telegram_id: ctx.telegramId,
        role,
        профиль,
        опубликовано: c.rows[0]?.n ?? 0,
        аватар: аватар || undefined,
        подсказкаПроАватар: аватар
          ? 'Это лицо человека — опирайся на него, когда придумываешь историю ' +
            'про него самого. Перерисовать его инструментом image_edit МОЖНО: ' +
            'без image_url он сам берёт эту аватарку и сохраняет лицо. ' +
            'image_generate по-прежнему только текстовый.'
          : 'Фото отсюда не видно: в приложении его нет, а Telegram-аватарку ' +
            'бот может не видеть из-за настроек приватности. НЕ говори человеку, ' +
            'что у него нет фото или аватарки. Для портрета бери crm_deliver_photo ' +
            '(он ищет лицо через аккаунт владельца) или попроси прислать фото.',
      }
    },
  },

  {
    name: 'feed_list',
    description:
      'Лента опубликованных роликов. Отдаёт последние записи с автором, описанием, ссылкой на видео ' +
      'и счётчиками. Используй, чтобы показать человеку, что уже есть, или найти ролик для ремикса.',
    parameters: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'сколько записей, по умолчанию 10',
        },
        mine: { type: 'boolean', description: 'только мои публикации' },
      },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const limit = Math.min(
        Math.max(parseInt(String(args.limit ?? 10), 10) || 10, 1),
        50
      )
      const mine = args.mine === true
      const r = await ctx.pool.query(
        `SELECT id, creator_name, COALESCE(creator_username,'') AS creator_username,
                name, description, video_url, thumbnail_url,
                likes_count, views_count, uses_count, created_at::text
         FROM public_templates
         WHERE is_public = TRUE AND deleted_at IS NULL
           ${mine ? 'AND telegram_id = $2' : ''}
         ORDER BY created_at DESC LIMIT $1`,
        mine ? [limit, ctx.telegramId] : [limit]
      )
      return { всего: r.rows.length, записи: r.rows }
    },
  },

  {
    name: 'feed_get',
    description:
      'Одна запись ленты ЦЕЛИКОМ, вместе со слоями: assets и tracks. Это то, что нужно для ремикса — ' +
      'без слоёв редактор откроется пустым.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'integer', description: 'идентификатор записи' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const r = await ctx.pool.query(
        `SELECT id, telegram_id, creator_name, COALESCE(creator_username,'') AS creator_username,
                name, description, video_url, thumbnail_url,
                template_settings::text, assets::text, tracks::text,
                likes_count, views_count, uses_count, created_at::text,
                parent_template_id, original_creator_id
         FROM public_templates
         WHERE id = $1 AND is_public = TRUE AND deleted_at IS NULL`,
        [args.id]
      )
      if (!r.rows.length)
        return { найдено: false, причина: 'записи нет или она не публичная' }
      const row = r.rows[0]
      const parse = (v: string, d: unknown) => {
        try {
          return JSON.parse(v)
        } catch {
          return d
        }
      }
      return {
        найдено: true,
        запись: {
          ...row,
          template_settings: parse(row.template_settings, {}),
          assets: parse(row.assets, []),
          tracks: parse(row.tracks, []),
        },
      }
    },
  },

  {
    name: 'templates_list',
    description:
      'Шаблоны, которыми РЕАЛЬНО можно отрендерить ролик. Список берётся из бандла рендера, а не из ' +
      'рукописного перечня: рукописный уже расходился с действительностью — обещал шесть композиций ' +
      'при одной существующей.',
    parameters: noArgs,
    async handler() {
      const r = await selfFetch(`${selfBase()}/compositions`)
      if (!r.ok) {
        // Молчать нельзя: пустой список читается как «шаблонов нет».
        return { ошибка: `рендер не отдал список композиций: HTTP ${r.status}` }
      }
      return await r.json()
    },
  },

  {
    name: 'leela_plan',
    description:
      'Канонический текст плана Лилы по номеру (1..72): название, описание, ряд и чакра, змея или ' +
      `стрела с клеткой назначения, готовый крючок и props беззвучного шаблона ${REEL.OLD_PLAN_REEL}. ` + // cyrillic-ok: tool description
      'Бесплатно. Текст — из канона игры, не пересказ. Рилс клиенту CRM по этому плану — ' +
      `${REEL.SELLER_TOOL} с темой плана; ${REEL.OLD_PLAN_REEL} — только если владелец назвал его сам.`, // cyrillic-ok: tool description
    parameters: {
      type: 'object',
      properties: {
        plan: {
          type: 'integer',
          minimum: 1,
          maximum: 72,
          description: 'номер плана',
        },
        lang: {
          type: 'string',
          enum: ['ru', 'en'],
          description: 'язык текста, по умолчанию ru',
        },
      },
      required: ['plan'],
      additionalProperties: false,
    },
    async handler(args) {
      const plan = Number(args.plan)
      if (!Number.isInteger(plan) || plan < 1 || plan > 72) {
        return { ошибка: 'план — целое число от 1 до 72' } // cyrillic-ok: existing field name
      }
      const lang: 'ru' | 'en' = args.lang === 'en' ? 'en' : 'ru'
      const info = planInfo(plan, lang)
      const hook = info.hooks[0] ?? info.title
      const quote = canonQuote(info.description, 220)
      const cta = lang === 'ru' ? LEELA_CTA_RU : LEELA_CTA_EN
      const hits = violatesLeelaVoice([hook, quote, cta].join(' '))
      return {
        ...info,
        reel_props: {
          compositionId: 'LeelaPlanReel', // stale-route-ok: the old template's own props; the hint below names the story reel first
          props: { lang, plan, hook, quote, cta },
        },
        voice_check: hits.length
          ? `стоп-лист задет: ${hits.join(', ')} — перед рендером перепроверь текст`
          : 'чисто: без слов давления, цен и обещаний',
        // cyrillic-ok: existing field name
        подсказка:
          // Spec v8, REEL_TOOL_IN_PLAN_HINT: this hint alone sent client
          // reels to the silent template.
          `Рилс клиенту CRM — ${REEL.SELLER_TOOL} {lead, start: true, topic: «план ${plan} …»}: три кадра, его лицо и голос. ` + // cyrillic-ok: tool hint
          `Беззвучный reel_render с compositionId ${REEL.OLD_PLAN_REEL} и этими props — только если владелец прямо назвал этот шаблон. ` + // cyrillic-ok: tool hint
          'Название клетки человеку не приписывать; змея — не наказание, стрела — не награда.',
      }
    },
  },

  {
    name: 'my_assets',
    description:
      'Файлы человека: сгенерированные картинки, видео, озвучка. Отдаёт последние. ' +
      'Используй, чтобы собрать ролик из того, что уже сделано, и не платить за повтор.',
    parameters: {
      type: 'object',
      properties: { limit: { type: 'integer', minimum: 1, maximum: 50 } },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const limit = Math.min(
        Math.max(parseInt(String(args.limit ?? 20), 10) || 20, 1),
        50
      )
      const r = await ctx.pool.query(
        `SELECT id, type, COALESCE(public_url,'') AS public_url,
                storage_path, trigger_word, created_at::text
         FROM assets WHERE telegram_id = $1
         ORDER BY created_at DESC LIMIT $2`,
        [ctx.telegramId, limit]
      )
      return {
        всего: r.rows.length,
        файлы: r.rows,
        подсказка:
          'у файлов с public_url отдавай ссылку человеку — в чате она станет живым превью',
      }
    },
  },

  {
    name: 'feed_publish',
    description:
      'Опубликовать ролик в ленту. Заголовок и текст — ПО-РУССКИ, даже если исходный ' +
      'материал английский: продукт русскоязычный. ВАЖНО: текст поста (description) обязателен и должен содержать ' +
      'хештеги — по канону проекта к каждому видео идёт текст для инстаграма. ' +
      'Публикация от имени того, кто вызвал инструмент; чужой telegram_id подставить нельзя.',
    parameters: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description:
            'название ролика ПО-РУССКИ. Замер 2026-08-27: у русских заголовков ' +
            '2.6 просмотра в среднем (19 роликов), у английских — 1.0 (4 ролика). ' +
            'Выборка мала, но продукт русскоязычный, и английский заголовок в нём ' +
            'читается как чужой. Материал на английском (например блог t27.ai) — ' +
            'ПЕРЕВЕДИ заголовок, а не копируй.',
        },
        description: { type: 'string', description: 'текст поста с хештегами' },
        video_url: { type: 'string', description: 'ссылка на готовое видео' },
        thumbnail_url: { type: 'string' },
        template_settings: { type: 'object', description: 'настройки шаблона' },
        assets: { type: 'array', description: 'слои: файлы' },
        tracks: { type: 'array', description: 'слои: дорожки' },
        post_to_telegram: {
          type: 'boolean',
          description: 'публиковать ли ролик в Telegram-канал; по умолчанию да',
        },
      },
      required: ['name', 'description', 'video_url'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      if (!/#\w/.test(String(args.description || ''))) {
        return {
          опубликовано: false,
          // cyrillic-ok: the tools’ answer fields
          причина:
            'в тексте поста нет ни одного хештега. По канону проекта к видео всегда идёт текст ' +
            'для инстаграма с хештегами — добавь их и повтори.',
        }
      }
      const u = await ctx.pool.query(
        `SELECT COALESCE(first_name,'Автор') AS n, COALESCE(username,'') AS un
         FROM users WHERE telegram_id = $1 LIMIT 1`,
        [ctx.telegramId]
      )

      /**
       * Публикуем через СОБСТВЕННЫЙ эндпоинт, а не своим INSERT.
       *
       * Здесь стоял отдельный `INSERT INTO public_templates` — вторая дверь в
       * ту же таблицу. Из-за неё ролики автопилота:
       *
       *   1. НЕ уходили в Telegram-канал: постинг живёт в обработчике
       *      /api/feed/publish, и этот путь его просто не проходил. За всё
       *      время автопилот не доставил в канал ни одного ролика;
       *   2. не получали upsert по имени — повторная публикация того же
       *      шаблона плодила карточки вместо обновления.
       *
       * Приём тот же, что у reel_render рядом: сходить к себе по HTTP через
       * selfFetch. Импортировать publishTemplateRow напрямую нельзя — она не
       * экспортирована из render-server.ts, а вытаскивать её значило бы резать
       * пятитысячный файл ради одного вызова.
       *
       * Одна дверь важнее экономии на сетевом вызове: две реализации записи в
       * одну таблицу расходятся молча, и здесь они уже разошлись.
       */
      const base = selfBase()
      const res = await selfFetch(`${base}/api/feed/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_id: ctx.telegramId,
          /**
           * АГЕНТ ПУБЛИКУЕТ СКРЫТО: в ленту пост попадает только с одобрения.
           *
           * В `public_templates` ведёт одна дверь, и зовут её двое: веб — по
           * нажатию человека, и вот этот вызов — сам. Владелец просил, чтобы
           * посторонние видели только одобренное, а разницы между двумя
           * вызывающими не было никакой.
           *
           * Пост не теряется: он лежит скрытым и ждёт в разделе «Ждут
           * одобрения» (`GET /api/feed/pending`), где его показывают ТОЛЬКО
           * автору. Одно нажатие — и он в ленте.
           */
          is_public: false,
          creator_name: u.rows[0]?.n ?? 'Автор',
          creator_username: u.rows[0]?.un ?? '',
          name: args.name,
          description: args.description,
          thumbnail_url: args.thumbnail_url ?? null,
          video_url: args.video_url,
          template_settings: args.template_settings ?? {},
          assets: args.assets ?? [],
          tracks: args.tracks ?? [],
          // Текст поста уже собран агентом с хештегами — он же идёт в канал.
          telegram_caption: args.description,
          // Автопилот публикует В КАНАЛ. Раньше флаг не ставил никто, и
          // автоматические ролики оставались в ленте мини-аппа.
          post_to_telegram: args.post_to_telegram !== false,
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        id?: number
        template?: { created_at?: string }
        telegram?: { posted: boolean; error?: string }
      }
      if (!res.ok || !body.id) {
        return {
          сохранено: false, // cyrillic-ok: the tool answer field the model reads
          опубликовано: false,
          причина: `публикация не прошла: HTTP ${res.status}`,
        }
      }
      /*
       * SAVED, NOT PUBLISHED -- and the model is told which.
       *
       * The post above always goes in hidden, waiting for the author's
       * approval. This answer used to say "published: true", and the model
       * repeated it: in the live duet of 2026-09-21 the seller told the client
       * "the reel is published in the feed" about a row nobody but its author
       * could see. The tool was the one lying; the model only passed it on.
       */
      return {
        сохранено: true, // cyrillic-ok: the tool answer field the model reads
        опубликовано: false,
        ждёт_одобрения: true, // cyrillic-ok: the tool answer field the model reads
        сказать_человеку: SAVED_NOT_PUBLISHED, // cyrillic-ok: the tool answer field the model reads
        id: body.id,
        создано: body.template?.created_at,
        // Отдаём результат доставки НАРУЖУ: агент должен знать, дошёл ли
        // ролик до людей, а не только записался ли он в таблицу.
        вКанале: body.telegram?.posted ?? false,
        ...(body.telegram?.posted === false && body.telegram.error
          ? { каналОшибка: body.telegram.error }
          : {}),
      }
    },
  },

  {
    name: 'feed_unpublish',
    /**
     * Снять свою публикацию из ленты.
     *
     * ЗАЧЕМ. Из 31 инструмента у скиллов, целей и карточек плана есть
     * удаление, а у ленты не было ничего. `feed_publish` была дверью в одну
     * сторону: всё, что агент опубликовал — по ошибке, по недопонятой
     * просьбе, просто дублем, — оставалось там навсегда, и попросить убрать
     * было НЕЧЕМ.
     *
     * Нашлось потому, что я сам это и сделал: гоняя «бесплатные» сценарии,
     * попросил агента «опубликуй мой лучший ролик ещё раз» — он послушался и
     * создал дубль в живой ленте. Бесплатно в токенах не значит безопасно.
     *
     * УДАЛЕНИЯ ЗДЕСЬ НЕТ. Ставится `deleted_at` — строка остаётся на месте,
     * просмотры и лайки целы, и повторная публикация того же ролика
     * возвращает его обратно (upsert по имени сбрасывает `deleted_at`).
     * Необратимых кнопок агенту не даём.
     */
    description:
      'Снять СВОЮ публикацию из ленты по её id. Это скрытие, а не удаление: ' +
      'ролик и его просмотры целы, публикация того же ролика вернёт его в ' +
      'ленту. Чужие записи снять нельзя.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'id записи в ленте (из feed_list)' },
      },
      required: ['id'],
    },
    async handler(a, ctx) {
      const id = String((a as { id?: unknown }).id ?? '').trim()
      if (!id) return { снято: false, причина: 'нужен id записи из feed_list' }

      /**
       * Идём в СВОЙ маршрут DELETE /api/feed/:id, а не пишем в таблицу сами.
       *
       * Здесь стоял отдельный UPDATE — вторая дверь в public_templates. В этом
       * же файле такая вторая дверь уже была у публикации и молча разошлась с
       * первой: ролики автопилота не уходили в Telegram-канал, потому что
       * постинг живёт в обработчике, а прямой INSERT его не проходил.
       * Повторять не будем: правило снятия должно быть ровно одно, и оно —
       * в маршруте.
       */
      const res = await selfFetch(
        `${selfBase()}/api/feed/${encodeURIComponent(id)}` +
          `?telegram_id=${encodeURIComponent(ctx.telegramId)}`,
        { method: 'DELETE' }
      )
      const body = (await res.json().catch(() => ({}))) as {
        снято?: boolean
        название?: string
        error?: string
      }
      if (body.снято) {
        return {
          снято: true,
          id,
          название: body.название,
          подсказка:
            'Из ленты убрано. Ролик и его просмотры целы — опубликуй его снова, ' +
            'и запись вернётся на место.',
        }
      }
      return {
        снято: false,
        причина: body.error || `не удалось снять: HTTP ${res.status}`,
      }
    },
  },

  {
    name: 'feed_stats',
    description: 'Сводка по ленте: авторов, роликов, просмотров, лайков.',
    parameters: noArgs,
    async handler(_a, ctx) {
      const r = await ctx.pool.query(
        `SELECT COUNT(DISTINCT telegram_id)::int AS авторов,
                COUNT(*)::int AS роликов,
                COALESCE(SUM(views_count),0)::int AS просмотров,
                COALESCE(SUM(likes_count),0)::int AS лайков
         FROM public_templates WHERE is_public = TRUE AND deleted_at IS NULL`
      )
      return r.rows[0]
    },
  },

  {
    name: 'image_edit',
    description:
      'ПЕРЕРИСОВАТЬ ФОТО по описанию (img2img). Без image_url — аватарка ВЫЗЫВАЮЩЕГО ' +
      '(«историю про меня», афиша или обложка «с моим фото»); это владелец, не клиент: портрет клиента — crm_deliver_photo ' +
      '(в диалоге о клиенте лицо клиента берётся само). Лицо сохраняется. Файл — в S3 ' +
      'и «мои файлы», годится для reel_render и ленты.',
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'во что перерисовать, по-русски или по-английски',
        },
        image_url: {
          type: 'string',
          description:
            'что перерисовывать. Не задан — берётся аватарка вызывающего',
        },
        aspect_ratio: {
          type: 'string',
          description: '9:16 по умолчанию (вертикаль для рилса), 1:1, 16:9',
        },
        model: {
          type: 'string',
          description:
            `не задан — ${EDIT_MODEL} (сохраняет лицо, цена image_edit). ` +
            `${GPT_IMAGE_25_EDIT_MODELS.join(' | ')} — GPT Image 2.5 через Kie, ` +
            'цена gpt_image_edit; другие имена отклоняются до списания',
        },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /*
       * A CLIENT'S PORTRAIT IS GPT IMAGE 2.5 (owner, 2026-09-21: "img2img gpt
       * 2.5 from the user's avatar"). In a turn that works for a client -- the
       * duet, the client thread, a scoped sweep -- the seller reaches the
       * portrait through THIS tool, and its default was nano-banana: the
       * client's face, but not the model the owner asked for. So for a client
       * the model is GPT Image 2.5 whatever was named, and the prompt opens
       * with the same identity line as crm_deliver_photo.
       */
      const forClient = !!ctx.faceOf
      const named = args.model ? String(args.model) : ''
      // The model decides the tariff, so it is settled BEFORE any charge. An
      // unknown name is refused here rather than paid for and refused by Kie.
      // For anybody else GPT Image 2.5 too, unless another model was named
      // (agent-neuro-kie.t27 edit_uses_gpt25; owner, 2026-10-09: "by
      // default use gpt 2.5 and 9:16").
      const gpt25 =
        forClient ||
        editUsesGpt25(
          isGptImage25Edit(named),
          !!named && !isGptImage25Edit(named)
        )
      const model = gpt25
        ? isGptImage25Edit(named)
          ? named
          : LEAD_MAGNET_MODEL
        : named || EDIT_MODEL
      if (model !== EDIT_MODEL && !isGptImage25Edit(model))
        return {
          done: false,
          reason:
            `модель ${model} не допущена к img2img: ${EDIT_MODEL} или ` +
            GPT_IMAGE_25_EDIT_MODELS.join(' | '),
        }
      // Each img2img model is sold at its own cost x markup: nano-banana-edit
      // is `image_edit` (billing-shared), no longer the text-to-image price.
      const op = isGptImage25Edit(model) ? 'gpt_image_edit' : 'image_edit'
      // A date, time or price nobody confirmed is not printed (#3661).
      const unsaid = unconfirmedFacts(String(args.prompt ?? ''), ctx.heard)
      if (unsaid.length) return { done: false, reason: confirmFirst(unsaid) }
      if ((await generationsLeftToday(ctx)) <= 0) {
        return {
          done: false,
          reason: `суточный лимит генераций (${DAILY_GENERATION_CAP}) исчерпан — защита баланса владельца.`,
        }
      }
      /**
       * PROVIDER FIRST, CHARGE SECOND -- and this order is the point.
       *
       * Everywhere else in this file the charge comes first and a refund
       * follows a failure. That is how tokens vanished into a locked FAL
       * account: the money left, the refund path had to be trusted, and the
       * person was told a price for a service that could not run. Here the key
       * is checked before anything is taken.
       */
      if (!process.env.KIE_AI_API_KEY)
        return {
          done: false,
          reason:
            'провайдер img2img не настроен в сервисе (нет KIE_AI_API_KEY) — ' +
            'ничего не списано',
        }

      /*
       * WHOSE FACE. For a turn working for a client (a duet, a client thread)
       * it is the CLIENT's -- the caller's avatar there is the owner's face,
       * and a portrait of the owner captioned with her name is the defect the
       * owner stopped work over (client-face.ts). Otherwise, as always: the
       * given file, or the caller's own avatar.
       */
      let source = ''
      let sourceNote = args.image_url
        ? 'указанный файл'
        : 'аватарка из Telegram'
      if (ctx.faceOf) {
        // The username too: a bare id is found only among the owner's last
        // 200 dialogs (tg-proposals resolvingPeer); @username always is.
        const face = await clientFace(
          ctx,
          {
            id: String(ctx.faceOf),
            username: await leadUsername(ctx, String(ctx.faceOf)),
          },
          { avatar: leadAvatarUrl, sentPhotos: sentPhotosFromLibrary },
          { photoUrl: args.image_url ? String(args.image_url) : null }
        )
        if (!face || 'refused' in face)
          return {
            done: false,
            reason:
              'у клиента нет ни аватарки, ни присланного фото с лицом, а человека для ' +
              'клиента рисуем только из его лица — попроси у него фото одной строкой. ' +
              'Ничего не списано.',
          }
        source = face.url
        sourceNote =
          face.from === 'sent' ? 'присланное клиентом фото' : 'аватарка клиента'
      } else if (!args.image_url && ctx.sellerSweep) {
        /*
         * THE SWEEP HAS NO FACE OF ITS OWN. Its caller is the owner, so "no
         * file" meant the OWNER's avatar in a picture made for a lead -- the
         * stranger the owner stopped work over. Nothing is charged.
         */
        return {
          done: false,
          reason:
            'в обходе продавца без image_url взялось бы лицо владельца, а картинка — для ' +
            'клиента. Портрет клиента — crm_deliver_photo (из его лица). Ничего не списано.',
        }
      } else {
        source = args.image_url
          ? String(args.image_url)
          : await ownerAvatarUrl(ctx)
      }
      if (!source)
        return {
          done: false,
          reason:
            'нечего перерисовывать: аватарка не читается, а image_url не задан',
        }

      const charge = await spendTokens(ctx, op)
      if (!charge.ok)
        // The charge helper reports its refusal under a Russian key; this is
        // the file's long-standing convention and not worth churning here.
        return { done: false, reason: charge['причина'] } // cyrillic-ok
      const aspectRatio = args.aspect_ratio
        ? String(args.aspect_ratio)
        : NEURO.EDIT_DEFAULT_ASPECT
      const scene = String(args.prompt)
      const prompt =
        forClient && !scene.startsWith(PORTRAIT_IDENTITY_PREFIX)
          ? PORTRAIT_IDENTITY_PREFIX +
            scene +
            (aspectRatio === '9:16' ? PORTRAIT_FRAMING_SUFFIX : '')
          : scene

      const edited = await editImage({
        prompt,
        imageUrl: source,
        aspectRatio,
        model,
        timeoutMs: ctx.imageWaitMs,
        // The id leaves with what its charge took, so a caller that keeps it
        // (a story job) can give exactly that back if the picture never comes.
        onCreated: ctx.onImageTask
          ? id =>
              ctx.onImageTask!(id, { charged: charge['потрачено'] ?? 0, op }) // cyrillic-ok: the charge helper's own answer key
          : undefined,
      })
      if (!edited.ok && edited.pending && edited.taskId) {
        /*
         * PAID FOR AND STILL DRAWING -- NOT A FAILURE (late-picture.ts).
         *
         * Until 2026-09-21 this was refunded and forgotten while the provider
         * went on to finish it: 380 s against a 180 s wait, a portrait
         * drawn, paid for at Kie, and never seen. Now the charge stands for
         * the picture that is coming, a background watch copies it to our
         * storage and the person's gallery the moment it exists, and only a
         * verdict of "no picture" gives the tokens back -- once, from here,
         * where the charge was taken.
         */
        const taskId = edited.taskId
        void watchLate(taskId, {
          check: kieTaskState,
          keep: async url => {
            const kept = await keepGeneratedImage(ctx, url, prompt)
            return kept.ok ? kept.url : ''
          },
        })
          .then(out =>
            onLateOutcome(ctx, out, async () => {
              // Keyed by the task: a story job that notices the same picture
              // never came, after a redeploy, gives nothing back a second time.
              await refundTokens(
                ctx,
                op,
                out.state === 'failed'
                  ? 'провайдер отказал после хода'
                  : 'провайдер не закончил за время наблюдения',
                charge['потрачено'],
                lateRefundRef(taskId)
              )
            })
          )
          .catch(() => undefined)
        return {
          done: false,
          pending: true,
          taskId,
          reason:
            'картинка ещё рисуется у провайдера — оплачена один раз и придёт сама: ' +
            'появится в «моих файлах», повторно не рисуй. Если провайдер откажет, токены вернутся.',
          charged: charge['потрачено'],
        }
      }
      if (!edited.ok) {
        await refundTokens(
          ctx,
          op,
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return { done: false, reason: edited.reason }
      }

      const kept = await keepGeneratedImage(ctx, edited.url, prompt)
      if (!kept.ok) {
        await refundTokens(
          ctx,
          op,
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return {
          done: false,
          reason: kept.reason,
          providerUrl: edited.url,
        }
      }
      return {
        done: true,
        url: kept.url,
        id: kept.assetId,
        // Named so a caller can tell "the file is in the shop window" from
        // "the file exists but nobody can find it".
        inGallery: kept.assetId != null,
        hint: UNSEEN_PICTURE_HINT,
        ...(kept.assetError ? { galleryError: kept.assetError } : {}),
        source: sourceNote,
        model,
        providerCredits: edited.credits,
        charged: TOKEN_PRICES[op],
      }
    },
  },

  {
    name: 'image_generate',
    description:
      'Картинка по описанию; с фото человека — image_edit. ' +
      imageChainShortNote() +
      ' В ответе provider — кто нарисовал, tried — кто не смог и почему. ' +
      'Файл — в «мои файлы»; ссылку отдавай в reel_render или в ленту.',
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'что нарисовать, по-русски или по-английски',
        },
        model: {
          // A PREFERENCE, NOT A PROMISE, and saying so is the whole point.
          // These ids only select the FAL endpoint, and every one of them
          // costs more than the picture's price covers (src/image-chain.ts),
          // so today the chain skips it and the picture comes from the leg the
          // price does cover. A caller told otherwise would report the wrong
          // model in its own artefacts.
          //
          // THE ENUM IS THE WHOLE LIST THE HANDLER TAKES: any other name,
          // `kie/...` above all, is refused before the charge
          // (src/agent/flat-price-model.ts).
          type: 'string',
          enum: [...FAL_IMAGE_MODELS],
          description:
            'ПОЖЕЛАНИЕ по FAL, не гарантия: дороже цены — пропускается, ' +
            'смотри «провайдер». Другое имя отклоняется до списания.',
        },
        width: { type: 'integer', description: 'ширина, по умолчанию 1024' },
        height: { type: 'integer', description: 'высота, по умолчанию 1024' },
        title: {
          type: 'string',
          description:
            'название афиши; при дате/цене — сразу, его печатает код',
        },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      // The model is settled BEFORE the charge: this tool is sold at one
      // price, and the route sends a `kie/...` name to a provider that price
      // does not cover (src/agent/flat-price-model.ts).
      // A Kie picture model by name is sold at ITS price, named before the
      // press (agent-neuro-kie.t27 may_order_image); any other name is
      // settled by the flat price's own list.
      const kie = kieImageOrder(args.model)
      if (kie && 'refused' in kie)
        return { сделано: false, причина: kie.refused } // cyrillic-ok: the tool's own response fields
      const refused = kie ? null : imageModelRefusal(args.model)
      if (refused) return { сделано: false, причина: refused } // cyrillic-ok: the tool's own response fields
      // A date, time or price nobody confirmed is not printed (#3661) --
      // in the drawn title either (#3729).
      const title = typeof args.title === 'string' ? args.title : ''
      const unsaid = unconfirmedFacts(
        `${String(args.prompt ?? '')}\n${title}`,
        ctx.heard
      )
      if (unsaid.length)
        return {
          сделано: false, // cyrillic-ok: the tool's own response fields
          причина: confirmFirst(unsaid), // cyrillic-ok: the tool's own response fields
        }
      // A title for a background paid for a moment ago only redraws the
      // overlay: no new generation, no charge (#3733).
      const who = backgroundOwner(ctx)
      // Another size is another picture, never the old one returned (#3736).
      const size = sizeKey(args.width, args.height)
      const keptBg = title
        ? backgroundFor(who, String(args.prompt ?? ''), size)
        : null
      if (keptBg) return redrawOnKeptBackground(args, ctx, keptBg, title)
      if ((await generationsLeftToday(ctx)) <= 0) {
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          // cyrillic-ok: the tools’ answer fields
          причина:
            `суточный лимит генераций (${DAILY_GENERATION_CAP}) исчерпан — защита баланса владельца. ` +
            'Скажи человеку честно и предложи собрать ролик из уже готовых файлов (my_assets).',
        }
      }
      const charge = await spendTokens(
        ctx,
        'image_generate',
        kie ? kie.model : undefined
      )
      if (!charge.ok) return { сделано: false, причина: charge.причина }
      /*
       * FOR A CLIENT, TEXT-TO-IMAGE HAS NOBODY IN IT (client-face.ts).
       *
       * A person drawn from a description is a stranger, and for a client
       * that stranger carries their name. While a turn works for a client the
       * prompt opens with a hard "no people" line; their own picture is
       * image_edit, which takes their face. The same holds for the whole
       * unattended sweep, which works for leads only.
       */
      const clientPrompt = ctx.faceOf || ctx.sellerSweep ? NO_PERSON_PREFIX : ''
      // The confirmed date, time and price are drawn by code, so the
      // background is asked for no text at all (#3717).
      const printed = factsIn(String(args.prompt ?? ''))
      const base = selfBase()
      const gen = await selfFetch(`${base}/api/generate/image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: clientPrompt + backgroundPrompt(String(args.prompt), printed),
          model: kie ? kie.model : args.model,
          width: args.width,
          height: args.height,
        }),
      })
      const genData: any = await gen.json().catch(() => null)
      /**
       * WHO REFUSED, CARRIED OUT OF THE ROUTE AND INTO THE CALLER'S HANDS.
       *
       * The route already collects one refusal per provider in `tried`. Until
       * now this handler read `url` and threw the rest away, so the only place
       * that knew WHY there was no engraving was a console line inside a
       * container with no volume -- which is exactly how the layer stayed dead
       * for weeks with nobody able to name the cause. An autopilot that gets
       * these two fields can write them into the published recipe, where they
       * outlive the container.
       */
      const servedBy: string | null =
        typeof genData?.provider === 'string' ? genData.provider : null
      const watermark = watermarkOf(servedBy)
      const refusals: { provider: string; error: string }[] = Array.isArray(
        genData?.tried
      )
        ? genData.tried
        : []
      if (!gen.ok || !genData?.url) {
        await refundTokens(
          ctx,
          'image_generate',
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          // Quoted, so the repository's Cyrillic guard reads this as the string
          // it is -- the tool's own response field -- rather than as a Russian
          // identifier newly added to code.
          // cyrillic-ok: the tools’ answer fields
          причина:
            `генерация не удалась: HTTP ${gen.status} ${String(genData?.error || '')}`.slice(
              0,
              600
            ),
          // English keys for the new fields, and deliberately the SAME words
          // the HTTP route uses: one name for one fact from the provider chain
          // through the tool to the feed row, so a grep for `provider` finds
          // the whole path instead of three translations of it.
          provider: servedBy,
          tried: refusals,
        }
      }
      /*
       * A STAMPED PICTURE IS NEVER HANDED OUT (bee review of #3414; owner,
       * 2026-10-05).
       *
       * On the business surface every word the agent writes goes to the
       * client in the owner's name, so a URL in this result is a URL the
       * client sees -- and the free leg prints "pollinations.ai" on whatever
       * it draws. The owner's own chat used to get it "as a draft": asked for
       * a poster with his photo, the agent sent a stamped stranger and
       * described a poster it never looked at. The owner called it garbage.
       * So every surface is refunded and gets no URL; the owner's surface is
       * pointed at image_edit, which draws on Kie from his own photo.
       */
      if (watermark) {
        const forClient = isClientFacing(ctx.surface)
        await refundTokens(
          ctx,
          'image_generate',
          'картинка со знаком бесплатного провайдера',
          charge['потрачено']
        )
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: forClient // cyrillic-ok: the tools’ answer fields
            ? `сейчас картинку рисует только бесплатный провайдер, и на ней знак ${watermark} — клиенту такое не отдаём; деньги возвращены. Скажи клиенту честно, что картинку по описанию сейчас не сделать; его собственную можно сделать по его фото через image_edit. Ничего от имени владельца не обещай: ему об этом никто не сообщит` // cyrillic-ok: the tools’ answer fields
            : `сейчас картинку по описанию рисует только бесплатный провайдер, и на ней знак ${watermark} — такое не отдаём; деньги возвращены. Если на картинке должен быть сам человек (его фото, афиша, обложка) — image_edit без image_url, по его аватарке. Иначе скажи честно, что картинку сейчас не сделать, и не описывай картинку, которой нет`, // cyrillic-ok: the tools’ answer fields
          provider: servedBy,
          watermark,
          tried: refusals,
        }
      }
      // A provider URL is short-lived (Kie hands back a tempfile link), so the
      // bytes are pulled into our own S3 at once. Without this the feed and the
      // render would both show a broken image an hour later.
      const img = await fetch(genData.url) // внешний провайдер — ключ не нужен
      if (!img.ok) {
        await refundTokens(
          ctx,
          'image_generate',
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: `картинка сгенерирована, но не скачалась: HTTP ${img.status}`,
          provider: servedBy,
          tried: refusals,
          sourceUrl: genData.url,
        }
      }
      // The facts are drawn onto the picture before it is stored; a fact
      // that does not fit is refused and named, never cut (#3717).
      const background = Buffer.from(await img.arrayBuffer())
      const backgroundType = img.headers.get('content-type') || 'image/jpeg'
      const drawn = await overlayFactsOnPicture(
        printed,
        background,
        backgroundType,
        { title }
      )
      // A textless background is kept, so a title added next costs nothing.
      if (printed.length)
        keepBackground(who, String(args.prompt ?? ''), size, {
          bytes: background,
          contentType: backgroundType,
          provider: servedBy,
        })
      const bytes = drawn.bytes
      // The extension follows the bytes. It used to be hard-coded .jpg while
      // Kie hands back image/png (measured), so every Kie poster was stored
      // under a name that lied about its own format -- harmless until something
      // downstream trusts the extension instead of the header.
      const contentType = drawn.contentType
      const ext = contentType.includes('png')
        ? 'png'
        : contentType.includes('webp')
          ? 'webp'
          : 'jpg'
      const up = await selfFetch(`${base}/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': contentType,
          'X-Filename': `agent-image-${Date.now()}.${ext}`,
        },
        body: new Uint8Array(bytes),
      })
      const upData: any = await up.json().catch(() => null)
      if (!up.ok || !upData?.directUrl) {
        await refundTokens(
          ctx,
          'image_generate',
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: `S3 не принял файл: HTTP ${up.status}`,
          provider: servedBy,
          tried: refusals,
          sourceUrl: genData.url,
        }
      }
      const r = await ctx.pool.query(
        `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
         VALUES ('generated_image', '', $1, '', $2, $3, 'agent')
         RETURNING id, created_at::text`,
        [ctx.telegramId, upData.directUrl, String(args.prompt)]
      )
      // The facts in the prompt are read back off the picture (#3660);
      // a slow or absent vision adds nothing and delays nothing past 20 s.
      const look = await lookAtOwnPicture(String(args.prompt), bytes)
      const unseenFacts = missingFactsNote(look)
      const unprinted = overlayRefusedHint(drawn.note)
      return withTokens(ctx, 'image_generate', {
        сделано: true,
        url: upData.directUrl,
        id: r.rows[0]?.id,
        // Named on SUCCESS too, not only on failure. A poster that arrived
        // from the third leg cost 4 Kie credits out of the same purse the
        // talking heads spend from at 18 credits a second; a caller that
        // cannot tell that from a free-ish Replicate hit cannot budget.
        provider: servedBy,
        // Always null here: a stamped picture was refused above. Kept so the
        // answer has one shape on every path.
        watermark,
        tried: refusals,
        ...(look.missing.length ? { notOnPicture: look.missing } : {}),
        ...(drawn.note ? { factsOverlay: drawn.note } : {}),
        подсказка: `${unseenFacts ? unseenFacts + ' ' : ''}${unprinted ? unprinted + ' ' : ''}ссылка готова: отдай её в reel_render как слой или в feed_publish. ${UNSEEN_PICTURE_HINT}`, // cyrillic-ok: the tools’ answer fields
      })
    },
  },

  {
    name: 'audio_generate',
    description:
      'Озвучить текст. for_lead — голосом клиента (его клон из crm_voice_clone), только для материалов ' +
      'ему же: это MiniMax на Replicate, ключ ElevenLabs ему НЕ нужен. В разговоре с клиентом без for_lead ' +
      'и voice_id — тоже его голос, клон владельца там не звучит. Без for_lead и voice_id клон ' +
      'владельца звучит только в рилсе самого владельца; у остальных — отказ до списания: нужен ' +
      'voice_id или свой клон (crm_voice_clone, потом for_lead со своим id), чужим голосом не ' +
      'озвучиваем. Ошибка — скажи честно, что именно, и собери рилс без звука.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'текст для озвучки' },
        voice_id: {
          type: 'string',
          description:
            'идентификатор голоса Kie (список /api/voices), необязателен',
        },
        for_lead: {
          type: 'string',
          description:
            'id или @username клиента, чей клон сделан crm_voice_clone: говорить ЕГО голосом',
        },
        model: { type: 'string', description: NEURO.TTS_MODEL_HELP },
      },
      required: ['text'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /*
       * EVERY REFUSAL HERE COMES BEFORE THE CHARGE (split-reel v7,
       * REFUSED_BEFORE_SPEND). Whose voice it is, and whether that voice
       * exists, is read first -- from code-set fields and our own tables,
       * nothing paid -- and only a voice that will be tried is charged. Both
       * refusals below used to follow the charge with a refund: for the house
       * that refund was 0 (the house is never charged), and a caller who pays
       * was charged and refunded for a voice that never existed.
       */
      /*
       * NO STRANGER'S VOICE (split-reel v8, voice_refused). The default voice
       * is never the first one some account lists: an ordinary caller who
       * names no voice and has no clone is refused before the charge, and
       * the house speaks with the owner's clone. The ElevenLabs lookup that
       * used to fill the gap (`/api/voices`, first custom voice else the
       * first library one) ran after the charge and is gone (#3561).
       */
      let voiceId = args.voice_id ? String(args.voice_id) : ''
      let голосВладельца = false
      /*
       * A CLONE IS CHOSEN HERE, FROM WHO IS ASKING -- never from the model's
       * words. It travels to the route as `clone_voice`, which the route
       * honours only from the service itself (minimax-voices.ts).
       */
      let cloneVoice = ''
      let голосКлиента = false // cyrillic-ok: local flag next to голосВладельца
      /*
       * WHOSE VOICE (split-reel v7): the owner's clone is the house's own
       * reel's alone. On a turn for a client (faceOf, set by code) with no
       * voice named, the voice is HERS -- her clone, or a refusal before the
       * charge -- never the owner's.
       */
      const forLead = args.for_lead
        ? String(args.for_lead)
        : !args.voice_id && ctx.faceOf
          ? String(ctx.faceOf)
          : ''
      const houseReel = houseOwnTurn(
        {
          house: isHouse(ctx.telegramId),
          faceOf: ctx.faceOf,
          sellerSweep: ctx.sellerSweep,
        },
        forLead
      )
      /*
       * A house name the agent put into a voice the house did not order
       * (split-reel v7 house_name_allowed; her own words judged line by line
       * by house-names.ts): refused before the charge. A line she typed
       * herself this turn stands.
       */
      /*
       * A reel whose client is the caller himself is his own (crm-story-reel
       * v26, reel_is_own): the job of his own crm_story_reel names him as
       * for_lead, and his own lines naming the house were refused. Only the
       * name check reads it; the owner's clone stays the house's own turn's.
       */
      const ownReel = reelIsOwn(
        houseReel,
        !!forLead && forLead === String(ctx.telegramId ?? '')
      )
      if (
        !houseNameAllowed(
          ownReel,
          agentSuppliedHouseName(String(args.text ?? ''), ctx.ownerSaid)
        )
      ) {
        const why =
          'голос не для владельца не называет ни Тринити, ни бота владельца, если человек сам этого не написал: убери их из text'
        return { сделано: false, причина: why } // cyrillic-ok: the tools’ answer fields
      }
      const ownerVoiceMay = ownerVoiceAllowed(houseReel)
      if (forLead) {
        // Her own voice for her own reel; anybody else's only by its owner.
        // split_reel resolves the same clone through the same rule (v9).
        const theirs = await cloneFor(
          ctx.pool,
          String(ctx.telegramId),
          forLead
        ).catch(() => null)
        if (!theirs) {
          const why =
            'клона его голоса ещё нет: сначала crm_voice_clone {chat} из его голосовых в личке'
          return { сделано: false, причина: why } // cyrillic-ok: the tools’ answer fields
        }
        cloneVoice = theirs.voiceId
        голосКлиента = true // cyrillic-ok: local flag
        voiceId = ''
      }
      /*
       * A sweep for leads that names no lead and no voice (split-reel v7):
       * the house asks no library, so only the owner's voice could speak
       * it, and that voice is not lent -- refused before the charge, never
       * a stranger's voice.
       */
      if (
        isHouse(ctx.telegramId) &&
        !voiceId &&
        !cloneVoice &&
        !ownerVoiceMay
      ) {
        const why =
          'рилс для клиента говорит его голосом, не голосом владельца: укажи for_lead (id клиента)'
        return { сделано: false, причина: why } // cyrillic-ok: the tools’ answer fields
      }
      /*
       * An ordinary caller with no voice of her own (split-reel v8
       * voice_refused): no voice_id, no clone chosen above. There is no
       * stock voice to give her -- a voice found in some account is not
       * hers -- so she is refused before the charge, and told how to get
       * her own. The house keeps its own path below (crm-story-reel v19).
       */
      if (voiceRefused(isHouse(ctx.telegramId), !!voiceId, !!cloneVoice)) {
        const why =
          'своего голоса нет: укажи voice_id или сначала сделай свой клон (crm_voice_clone) и передай for_lead со своим id — чужим голосом не озвучиваю'
        return { сделано: false, причина: why } // cyrillic-ok: the tools’ answer fields
      }
      /*
       * A KIE VOICE MODEL BY NAME (agent-neuro-kie v2): a name that is not
       * one of the spec's rows is refused before the charge.
       */
      const namedTts = typeof args.model === 'string' ? args.model.trim() : ''
      if (
        !ttsNamedOk(
          namedTts !== '',
          (NEURO.TTS_MODELS as readonly string[]).includes(namedTts)
        )
      ) {
        const why = `модель голоса ${namedTts.slice(0, 80)} не из списка: ${NEURO.TTS_MODELS.join(', ')}. Ничего не списано.` // cyrillic-ok: the tool's answer
        return { сделано: false, причина: why } // cyrillic-ok: the tools’ answer fields
      }
      /*
       * THE OWNER SPEAKS WITH THE OWNER'S VOICE even while ElevenLabs is
       * down (its env var holds the key's identifier, not the key): the
       * MiniMax clone on Replicate, the one the content factory uses. Only
       * for the house -- the owner's own voice is not a library voice to
       * lend -- and only when no clone of the owner came back above. Decided
       * before the charge: whether a clone speaks decides what is charged.
       */
      if (
        !args.voice_id &&
        !cloneVoice &&
        !голосВладельца && // cyrillic-ok: existing local
        ownerVoiceMay &&
        HOUSE_TELEGRAM_IDS.includes(ctx.telegramId)
      ) {
        cloneVoice = OWNER_MINIMAX_CLONE
        голосВладельца = true // cyrillic-ok: existing local
      }
      /*
       * A preset voice speaks on the named Kie model, else the spec's
       * default; a clone takes no Kie model (Kie has no cloning) and is
       * charged the tool's own price. Either way per started 1000
       * characters, as the app's route charges (speech_units).
       */
      const ttsModel = ttsModelApplies(!!cloneVoice)
        ? namedTts || NEURO.TTS_DEFAULT_MODEL
        : undefined
      const charge = await spendTokens(
        ctx,
        'audio_generate',
        ttsModel,
        тысячиЗнаковКОплате(args.text) // cyrillic-ok: existing export
      )
      if (!charge.ok) return { сделано: false, причина: charge.причина } // cyrillic-ok: the tools’ answer fields
      const base = selfBase()
      /*
       * THE OWNER'S REEL SPEAKS IN THE OWNER'S VOICE (owner, 2026-10-03:
       * "why doesn't the reel the bot sends me use my voice?"). The clone
       * above lives on MiniMax-on-Replicate, and Replicate is switched off
       * (replicate-off.ts), so every reel line failed or fell to a library
       * voice. Our own voice-clone service speaks the same text from the
       * owner's live sample, free -- so the charge goes back.
       */
      if (cloneVoice === OWNER_MINIMAX_CLONE && !replicateLive()) {
        const ours = await ownerVoiceViaOurClone(
          spokenBrand(String(args.text)),
          ctx
        )
        if (!ours.done) {
          await refundTokens(
            ctx,
            'audio_generate',
            'провайдер не выполнил работу',
            charge['потрачено']
          )
          noteVoiceFailed(ours.reason)
          return {
            сделано: false, // cyrillic-ok: the tools’ answer fields
            причина: `голос владельца (наш сервис voice-clone): ${ours.reason}`,
          }
        }
        noteVoiceWorked()
        await refundTokens(
          ctx,
          'audio_generate',
          'голос владельца озвучен нашим сервисом бесплатно',
          charge['потрачено']
        )
        const r = await ctx.pool.query(
          `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
           VALUES ('voiceover', '', $1, '', $2, $3, 'agent')
           RETURNING id, created_at::text`,
          [ctx.telegramId, ours.url, String(args.text).slice(0, 500)]
        )
        // Spent 0: the charge went back above, so the answer must not
        // carry a receipt for the table price (withTokens' default).
        return withTokens(
          ctx,
          'audio_generate',
          {
            сделано: true, // cyrillic-ok: the tools’ answer fields
            url: ours.url,
            id: r.rows[0]?.id,
            seconds: ours.seconds,
            голос: 'клон владельца (наш сервис voice-clone)',
          },
          0
        )
      }
      if (!voiceId && !cloneVoice) {
        await refundTokens(
          ctx,
          'audio_generate',
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: 'не нашёлся ни один голос — нужен voice_id или свой клон', // cyrillic-ok: the tools’ answer fields
        }
      }
      // The agent is told whose voice spoke the line.
      const голос = голосКлиента // cyrillic-ok: local flag
        ? 'клон клиента'
        : голосВладельца // cyrillic-ok: existing local
          ? 'клон владельца'
          : 'выбран явно'
      const gen = await selfFetch(`${base}/api/generate/audio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // The bot is spoken as one word, "Trinity" (minimax-voices.ts).
          text: spokenBrand(String(args.text)),
          voice_id: voiceId,
          ...(ttsModel ? { model: ttsModel } : {}),
          ...(cloneVoice ? { clone_voice: cloneVoice } : {}),
        }),
      })
      const genData: any = await gen.json().catch(() => null)
      if (!gen.ok || !genData?.url) {
        await refundTokens(
          ctx,
          'audio_generate',
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        const why = `озвучка не удалась: HTTP ${gen.status} ${String(genData?.error || '')}`
        // A clone speaks on Replicate: its refusal is the voice's health.
        if (cloneVoice) noteVoiceFailed(why)
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: why,
        }
      }
      if (cloneVoice) noteVoiceWorked()
      // /api/generate/audio отдаёт прокси-путь /s3/... — делаем абсолютным,
      // чтобы ссылку можно было отдать и в рендер, и в ленту.
      const absolute = genData.url.startsWith('http')
        ? genData.url
        : `${base}${genData.url}`
      const direct = genData.directUrl || absolute
      const r = await ctx.pool.query(
        `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
         VALUES ('voiceover', '', $1, '', $2, $3, 'agent')
         RETURNING id, created_at::text`,
        [ctx.telegramId, direct, String(args.text).slice(0, 500)]
      )
      // The receipt names what the charge took, not the table price: the
      // house and chargeLater were charged 0, and split_reel gives back
      // exactly this sum when it refuses the voice for its length.
      return withTokens(
        ctx,
        'audio_generate',
        {
          сделано: true, // cyrillic-ok: the tools’ answer fields
          url: direct,
          id: r.rows[0]?.id,
          голос, // cyrillic-ok: the tools’ answer fields
        },
        charge['потрачено'] ?? 0
      )
    },
  },

  {
    name: 'video_generate',
    description:
      `Видеоролик по описанию на Kie (по умолчанию ${MEDIA.AGENT_VIDEO_MODEL.slice(4)}, фотореалистично). ` + // cyrillic-ok: tool description for the model
      'Стиль — только если человек его назвал. Файл сразу в S3.', // cyrillic-ok: tool description for the model
    parameters: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'что происходит в кадре' }, // cyrillic-ok: tool description for the model
        model: {
          type: 'string',
          description: 'kie/<модель> или пусто', // cyrillic-ok: tool description for the model
        },
        duration: { type: 'integer', description: 'секунды: 6 или 10' }, // cyrillic-ok: tool description for the model
        aspect_ratio: { type: 'string', description: 'например 9:16' }, // cyrillic-ok: tool description for the model
        style: {
          type: 'string',
          description:
            'только если человек назвал стиль: cartoon, anime, oil painting…', // cyrillic-ok: tool description for the model
        },
        image_url: {
          type: 'string',
          description: 'картинка, из которой сделать ролик (Kie kling)', // cyrillic-ok: tool description for the model
        },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      // What is ordered and how it is charged, decided before the charge
      // (agent-media.ts, from the spec's compiled rules).
      const order = videoOrder(args.model, args.duration, args.image_url)
      if ('refused' in order) return { сделано: false, причина: order.refused } // cyrillic-ok: the tool's own response fields
      if ((await generationsLeftToday(ctx)) <= 0) {
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: `суточный лимит генераций (${DAILY_GENERATION_CAP}) исчерпан — защита баланса владельца`, // cyrillic-ok: the tool's answer
        }
      }
      // Priced by the SAME priceForModel the app's press uses, for the same
      // units the route orders: the agent and the app cannot charge two
      // numbers for one clip.
      const charge = await spendTokens(
        ctx,
        'video_generate',
        order.model,
        order.units
      )
      if (!charge.ok) return { сделано: false, причина: charge.причина } // cyrillic-ok: the tool's own response fields
      const gen = await selfFetch(`${selfBase()}/api/generate/video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: realPrompt(String(args.prompt), args.style),
          model: order.model,
          duration: order.seconds,
          aspect_ratio: args.aspect_ratio ?? '9:16',
          ...(typeof args.image_url === 'string'
            ? { image_url: args.image_url }
            : {}),
        }),
      })
      const genData: any = await gen.json().catch(() => null)
      if (!gen.ok || !genData?.url) {
        await refundTokens(
          ctx,
          'video_generate',
          'провайдер не выполнил работу', // cyrillic-ok: refund reason
          charge['потрачено']
        )
        return {
          сделано: false, // cyrillic-ok: the tools’ answer fields
          причина: `видео не сгенерировалось: HTTP ${gen.status} ${String(genData?.error || '')}`, // cyrillic-ok: the tool's answer
        }
      }
      const r = await ctx.pool.query(
        `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
         VALUES ('generated_video', '', $1, '', $2, $3, 'agent')
         RETURNING id, created_at::text`,
        [ctx.telegramId, genData.url, String(args.prompt)]
      )
      return withTokens(
        ctx,
        'video_generate',
        {
          сделано: true, // cyrillic-ok: the tool's own response field
          url: genData.url,
          id: r.rows[0]?.id,
          model: order.model,
        },
        charge['потрачено']
      )
    },
  },

  {
    name: 'lipsync_generate',
    description:
      'ГОВОРЯЩЕЕ ЛИЦО: фото + голос → видео, где губы идут за звуком (Kling AI Avatar по умолчанию — выбор владельца). ' +
      'image_url — лицо на нашей полке (результат image_edit или присланное фото). ' +
      'voice_url — голос на нашей полке: звук ИЛИ видео; из видео берётся звуковая дорожка, ' +
      'так голос владельца берётся из собственного рилса. ' +
      `Цена ${TOKEN_PRICES.lipsync_generate} ток. за секунду звука, до ${LIPSYNC_TOOL_MAX_SECONDS} с. ` +
      'lead_silence_s (0–3) — тишина в начале: ролик открывается неподвижным фото. ' +
      'Другого способа двигать губы у тебя нет: не говори «липсинк», пока этот инструмент не вернул done.',
    parameters: {
      type: 'object',
      properties: {
        image_url: {
          type: 'string',
          description: 'лицо: файл на нашей полке',
        },
        voice_url: {
          type: 'string',
          description:
            'голос: звук или видео на нашей полке (из видео берётся звук)',
        },
        lead_silence_s: {
          type: 'number',
          description:
            'секунд тишины в начале (0–3): старт на неподвижном фото',
        },
        max_seconds: {
          type: 'number',
          description:
            'взять только первые N секунд голоса (1–30); проба модели — 2–3 с, не весь ролик',
        },
        model: {
          type: 'string',
          enum: [...LIPSYNC_MODELS],
          description:
            'не задан — kie/kling/ai-avatar-standard (выбор владельца): голос до 30 с ОДНИМ проходом, без стыков. ' +
            'Другая модель — по её цене за секунду (pricing)',
        },
      },
      required: ['image_url', 'voice_url'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /*
       * EVERYTHING THAT CAN REFUSE FOR FREE REFUSES BEFORE THE CHARGE.
       *
       * Both files come from OUR shelf: the voice is read by key (never
       * fetched by URL, so a pasted address cannot aim this at anything), and
       * the face is a file the person already put there. The provider key,
       * the daily cap and the voice itself -- its soundtrack and its length --
       * are all settled before a token moves, because the price is per second
       * and the seconds are only known once the track is measured.
       */
      const imageKey = shelfKeyOf(String(args.image_url || ''))
      const voiceKey = shelfKeyOf(String(args.voice_url || ''))
      if (!imageKey || !voiceKey)
        return {
          done: false,
          reason:
            'image_url и voice_url должны быть файлами на нашей полке ' +
            '(присланные файлы, image_edit, my_assets). Ничего не списано.',
        }
      if (!process.env.KIE_AI_API_KEY)
        return {
          done: false,
          reason:
            'провайдер липсинка не настроен в сервисе (нет KIE_AI_API_KEY) — ничего не списано',
        }
      if ((await generationsLeftToday(ctx)) <= 0)
        return {
          done: false,
          reason: `суточный лимит генераций (${DAILY_GENERATION_CAP}) исчерпан — защита баланса владельца`,
        }
      /*
       * EVERY CALL NAMES ITS MODEL, and is priced as that model. Unnamed means
       * Kling AI Avatar, the owner's pick of 2026-09-26 ("the best in quality
       * and price"): named, it takes the whole voice in one pass and never
       * falls back to fal. A name outside the list is refused here, for free,
       * rather than swapped for the default at the route after a charge.
       */
      const model = args.model ? String(args.model) : LIPSYNC_DEFAULT_MODEL
      if (!LIPSYNC_MODELS.includes(model))
        return {
          done: false,
          reason: `модель ${model} не допущена к липсинку: ${LIPSYNC_MODELS.join(' | ')}. Ничего не списано.`,
        }
      const leadSilence = leadSilenceOf(args.lead_silence_s)
      const maxSeconds = maxSecondsOf(args.max_seconds)
      const dir = await mkdtemp(joinPath(tmpdir(), 'lipsync-'))
      try {
        const track = joinPath(dir, 'voice.wav')
        let measured: number | 'missing' | 'too-big'
        try {
          measured = await withShelfFile(
            proxyShelfUrl(voiceKey),
            LIPSYNC_VOICE_MAX_BYTES,
            async source => {
              await voiceTrack(source, track, { leadSilence, maxSeconds })
              return probeSeconds(track)
            }
          )
        } catch (e) {
          return {
            done: false,
            reason: `в голосовом файле не нашлось звука (${String(e).slice(0, 160)}). Ничего не списано.`,
          }
        }
        if (measured === 'missing' || measured === 'too-big')
          return {
            done: false,
            reason:
              measured === 'missing'
                ? 'голосовой файл не найден на полке. Ничего не списано.'
                : 'голосовой файл слишком большой. Ничего не списано.',
          }
        // Parts under the NAMED model's ceiling: Kling takes the whole voice.
        const parts = splitPlan(measured, partTargetSecondsFor(model))
        if (!parts.length)
          return { done: false, reason: 'голос пустой. Ничего не списано.' }
        const seconds = billedSecondsOf(parts)

        const charge = await spendTokens(
          ctx,
          'lipsync_generate',
          model,
          seconds
        )
        if (!charge.ok) return { done: false, reason: charge['причина'] } // cyrillic-ok
        try {
          /*
           * THE PARTS RUN SIDE BY SIDE, each one call of the route the Mini
           * App uses, which takes our key and skips its own charge: this tool
           * has paid, once, for every second. Side by side because a part
           * takes minutes at the provider and three in a row would outlive
           * the conversation that is waiting for them.
           */
          /*
           * THE VOICE PARTS GO ON THE SHELF ONE AT A TIME. `/upload` admits
           * two uploads at once (UploadConcurrencyGate(2) in render-server.ts)
           * and answers 429 to the third: the first live run, 2026-09-24,
           * uploaded three parts side by side, lost the third and refunded
           * the whole reel. A busy shelf gets a few more tries as well, since
           * other people upload through the same gate.
           */
          const voiceUrls: string[] = []
          for (const [i, part] of parts.entries()) {
            const wav = joinPath(dir, `part-${i}.wav`)
            await cutPart(track, wav, part)
            const bytes = await readFile(wav)
            let audioUrl = ''
            for (let attempt = 0; attempt < 4 && !audioUrl; attempt += 1) {
              if (attempt) await sleepMs(LIPSYNC_UPLOAD_RETRY_MS * attempt)
              audioUrl = await publishImageBytes(
                bytes,
                'audio/wav',
                `lipsync-voice-${Date.now()}-${i}.wav`
              )
            }
            if (!audioUrl) throw new Error('голос не сохранился на полке')
            voiceUrls.push(audioUrl)
          }
          const clips = await Promise.all(
            voiceUrls.map(async (audioUrl, i) => {
              /*
               * WAIT AS LONG AS THE ROUTE WAITS. The route answers only when
               * the provider is done, and Node's fetch drops a response whose
               * headers take over five minutes: a long part would be refunded
               * here while the provider finished and billed us.
               */
              const waitMs = lipsyncWaitMs(parts[i].duration)
              const res = await selfFetch(
                `${loopbackBase()}/api/generate/lipsync`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    image_url: publicShelfUrl(imageKey),
                    audio_url: audioUrl,
                    model,
                  }),
                  dispatcher: new UndiciAgent({
                    headersTimeout: waitMs,
                    bodyTimeout: waitMs,
                  }),
                } as RequestInit
              )
              const data: any = await res.json().catch(() => null)
              if (!res.ok || !data?.url)
                throw new Error(
                  `часть ${i + 1} из ${parts.length}: HTTP ${res.status} ${String(data?.error || '').slice(0, 160)}`
                )
              const clip = await fetch(String(data.url))
              if (!clip.ok)
                throw new Error(
                  `часть ${i + 1} готова, но не скачалась: HTTP ${clip.status}`
                )
              const file = joinPath(dir, `part-${i}.mp4`)
              await writeFile(file, Buffer.from(await clip.arrayBuffer()))
              return { file, provider: String(data.provider || '') }
            })
          )
          const reel =
            clips.length === 1 ? clips[0].file : joinPath(dir, 'reel.mp4')
          if (clips.length > 1)
            await joinParts(
              clips.map(c => c.file),
              reel,
              await probeSize(clips[0].file)
            )
          const url = await publishImageBytes(
            await readFile(reel),
            'video/mp4',
            `lipsync-${Date.now()}.mp4`
          )
          if (!url) throw new Error('ролик готов, но не сохранился на полке')
          let assetId: number | null = null
          let assetError: string | null = null
          try {
            const row = await ctx.pool.query(
              `INSERT INTO assets (type, trigger_word, telegram_id, storage_path, public_url, text, bot_name)
               VALUES ('generated_video', '', $1, '', $2, $3, 'agent')
               RETURNING id`,
              [ctx.telegramId, url, `lipsync ${seconds}s`]
            )
            assetId = row.rows[0]?.id ?? null
          } catch (e) {
            assetError = String(e).slice(0, 160)
          }
          return withTokens(
            ctx,
            'lipsync_generate',
            {
              done: true,
              url,
              id: assetId,
              ...(assetError ? { galleryError: assetError } : {}),
              seconds: Math.round(measured * 10) / 10,
              parts: parts.length,
              leadSilence,
              model,
              provider: clips[0]?.provider || null,
            },
            charge['потрачено']
          )
        } catch (e) {
          const refunded = await refundTokens(
            ctx,
            'lipsync_generate',
            'липсинк не сделан',
            charge['потрачено']
          )
          return {
            done: false,
            reason: `липсинк не сделан: ${String(e instanceof Error ? e.message : e).slice(0, 240)}. ${lipsyncRefundWords(charge['потрачено'], refunded)}`,
          }
        }
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => undefined)
      }
    },
  },

  {
    name: 'reel_render',
    description:
      'Собрать рилс: отрендерить композицию Remotion в готовый mp4. Список композиций — templates_list. ' +
      'По умолчанию ждёт окончания (до 6 минут) и отдаёт прямую ссылку на видео — её сразу можно в feed_publish.',
    parameters: {
      type: 'object',
      properties: {
        compositionId: {
          type: 'string',
          description: 'идентификатор композиции из templates_list',
        },
        props: {
          type: 'object',
          description:
            'входные данные композиции: картинки, текст, аудио и т.д.',
        },
        wait: {
          type: 'boolean',
          description: 'ждать окончания (по умолчанию true)',
        },
      },
      required: ['compositionId'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /*
       * FIRST LOOK WHETHER THIS WORK IS ALREADY DONE.
       *
       * The check sits BEFORE the charge: otherwise money goes out for a file
       * the person already has. The table is created here too - the twin
       * lookup reads the same columns the start below writes.
       */
      const fingerprint = renderFingerprint(
        String(args.compositionId),
        args.props || {}
      )
      try {
        await ensureRendersTable(ctx)
      } catch (e) {
        console.error('[рендеры] таблица недоступна', e)
      }
      const twin = await recentTwin(ctx, fingerprint)
      if (twin) {
        const note =
          'этот же шаблон с теми же данными уже собран — файл побайтово тот же, ' +
          'второй раз не списываю. Нужен другой ролик — поменяй props (текст, картинки, звук).'
        return {
          готово: true, // cyrillic-ok: the tool's result fields are its API
          renderId: twin.renderId,
          url: twin.url,
          повтор: true, // cyrillic-ok: the tool's result fields are its API
          примечание: note, // cyrillic-ok: the tool's result fields are its API
        }
      }
      const charge = await spendTokens(ctx, 'reel_render')
      if (!charge.ok) return { началось: false, причина: charge.причина }
      const base = selfBase()
      const start = await selfFetch(`${base}/render/template`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositionId: String(args.compositionId),
          props: args.props || {},
          /*
           * WHO ORDERED IT. Without this field the finished video goes only to
           * the internal group and the buyer has no address - which is exactly
           * how two reels built on 2026-09-15 never reached the person who paid
           * for them. The server delivers by userInfo.telegram_id.
           */
          userInfo: { telegram_id: ctx.telegramId },
        }),
      })
      const startData: any = await start.json().catch(() => null)
      if (!start.ok || !startData?.renderId) {
        await refundTokens(
          ctx,
          'reel_render',
          'провайдер не выполнил работу',
          charge['потрачено']
        )
        return {
          началось: false,
          причина: `рендер не стартовал: HTTP ${start.status} ${String(startData?.error || '')}`,
        }
      }
      const renderId: string = startData.renderId
      /**
       * ЗАПИСЫВАЕМ КАЖДЫЙ ЗАПУЩЕННЫЙ РЕНДЕР.
       *
       * Найдено полным прогоном: агент собрал рилс, а следующим запросом
       * честно сказал «renderId у меня нет — в этом чате рендер не
       * запускался. Придумывать его не буду». Чат без состояния, а
       * render_status требует идентификатор, который взять неоткуда.
       *
       * То есть агент мог запустить работу и никогда не узнать, чем она
       * кончилась. Одна строка в таблицу — и рендер перестаёт теряться.
       * Ошибку записи глотаем: потерять ЛОГ хуже, чем потерять рендер, но
       * уронить из-за лога сам рендер — хуже всего.
       */
      // Whether the render made it into the table: that decides who refunds -
      // the atomic settle on the row, or this call directly.
      let recorded = false
      try {
        await ctx.pool.query(
          `INSERT INTO agent_renders (telegram_id, render_id, title, fingerprint, owed_tokens)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT (render_id) DO NOTHING`,
          [
            ctx.telegramId,
            renderId,
            String(args.name || '').slice(0, 200),
            fingerprint,
            Number(charge['потрачено'] ?? 0),
          ]
        )
        recorded = true
      } catch (e) {
        console.error('[рендеры] не записал запуск', renderId, e)
      }
      if (args.wait === false) {
        return {
          началось: true,
          renderId,
          статус: `GET /render/${renderId}`,
          подсказка: 'проверь render_status',
        }
      }
      // Рендер занимает минуты: держим один вызов инструмента до готовности,
      // иначе 8 витков диалога уходят на поллинг, а не на работу.
      const deadline = Date.now() + 6 * 60 * 1000
      while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 4000))
        const st = await selfFetch(`${base}/render/${renderId}`)
        const stData: any = await st.json().catch(() => null)
        if (stData?.status === 'completed') {
          const url = stData.publicUrl || stData.outputUrl
          const full = url && !url.startsWith('http') ? `${base}${url}` : url
          if (recorded && full) await markRenderDelivered(ctx, renderId, full)
          return withTokens(ctx, 'reel_render', {
            готово: true, // cyrillic-ok: the tool's result fields are its API
            renderId,
            url: full,
            // The file is invisible to the person by itself: the link has to
            // reach them.
            отдать_человеку: full, // cyrillic-ok: result field, the tool's API
          })
        }
        /*
         * IT FAILED, SO THE MONEY GOES BACK.
         *
         * There was no refund here. The charge stood before the start and came
         * back only when the render never started at all, while the commonest
         * breakage is: started and failed. On 2026-09-15 that was "No `src` was
         * passed to <OffthreadVideo>." A person paid for a build that does not
         * exist. This was the ONLY paid tool in the file with no refund on a
         * provider failure - every neighbour of it refunds.
         */
        if (stData?.status === 'failed') {
          const why = `рендер упал: ${String(stData.error || 'без подробностей')}`
          // There is a row: settle on it, exactly once. There is no row (the
          // INSERT did not land): refund directly - there will be nothing to
          // settle against later, and what was taken must still go back.
          let back = 0
          if (recorded) {
            back = await refundRenderOnce(ctx, renderId, why)
          } else if (Number(charge['потрачено'] ?? 0) > 0) {
            await refundTokens(ctx, 'reel_render', why, charge['потрачено'])
            back = Number(charge['потрачено'])
          }
          return {
            готово: false,
            renderId,
            причина: why,
            ...(back > 0 ? { возвращено: back } : {}), // cyrillic-ok: API field
          }
        }
      }
      /*
       * We stopped waiting, but the outcome is still coming. The money stays
       * owed against this render (owed_tokens), and render_status settles it
       * once the outcome is known: failed refunds, completed closes. Keeping
       * it silently is not allowed here, and refunding here is not either -
       * the work may still finish.
       */
      if (!recorded) {
        console.error(
          `[рендеры] ${renderId} не записан и не дождался: вернуть будет некому`
        )
      }
      const hint =
        'render_status по этому renderId и отдаст ссылку, и вернёт токены, если рендер упал'
      return {
        готово: false,
        renderId,
        причина: 'не уложился в 6 минут — проверь render_status',
        подсказка: hint, // cyrillic-ok: result field, the tool's API
      }
    },
  },

  {
    name: 'render_status',
    description:
      'Статус рендера: progress, готовое видео или ошибка. Для renderId из reel_render.',
    parameters: {
      type: 'object',
      properties: { renderId: { type: 'string' } },
      required: ['renderId'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const renderId = String(args.renderId)
      const st = await selfFetch(
        `${selfBase()}/render/${encodeURIComponent(renderId)}`
      )
      const stData: any = await st.json().catch(() => null)
      if (!st.ok) {
        return { ошибка: `рендер не найден: HTTP ${st.status}` }
      }
      const url = stData.publicUrl || stData.outputUrl
      const full = url && !url.startsWith('http') ? `${selfBase()}${url}` : url
      /*
       * THIS IS WHERE A RENDER'S ACCOUNT IS CLOSED.
       *
       * reel_render waits six minutes and leaves; the outcome often arrives
       * later, and then the only witness to it is a status poll. Without
       * settling here, "did not finish in 6 minutes" stays paid-for-nothing
       * for ever. The settle runs off the row in agent_renders and exactly
       * once, however many times the status is asked for.
       */
      if (ctx?.pool && ctx?.telegramId) {
        if (stData?.status === 'failed') {
          const back = await refundRenderOnce(
            ctx,
            renderId,
            `рендер упал: ${String(stData.error || 'без подробностей')}`
          )
          if (back > 0) {
            return {
              ...stData,
              url: full,
              возвращено: back, // cyrillic-ok: result field, the tool's API
            }
          }
        } else if (stData?.status === 'completed' && full) {
          await markRenderDelivered(ctx, renderId, full)
        }
      }
      return { ...stData, url: full }
    },
  },

  {
    name: 'tokens_invoice',
    description:
      'Выставить счёт на ПОКУПКУ токенов за звёзды Telegram — на любое количество, ' +
      'не только на готовые пакеты. Возвращает ссылку на оплату и цену. ' +
      'Бесплатно: счёт — это предложение, деньги спишет Telegram только после подтверждения человеком. ' +
      'Называй цену ИЗ ОТВЕТА этого инструмента, а не по памяти: шкала со скидкой за объём, ' +
      'и придуманное число будет обещанием, за которое платит владелец. ' +
      'Это счёт только на токены: подписка одна — клуб, и этим счётом она не ' +
      'оформляется: её цену даёт pricing, а счёт на клуб — club_invoice.',
    parameters: {
      type: 'object',
      properties: {
        tokens: {
          type: 'number',
          description: 'сколько токенов купить, целое число от 1',
        },
      },
      required: ['tokens'],
    },
    async handler(a: any, ctx) {
      /*
       * One mint for the whole building: the price comes from the same scale
       * and the payload has the same shape as the invoice route, so the bot
       * that receives the payment recognises it. A second cashier with its
       * own fetch here drifted from the route once already.
       *
       * The cashier is the person's OWN bot of the farm (users.bot_name):
       * the Stars land in the bot they already talk to, and its owner books
       * the sale. A person the farm cannot place gets the default cashier.
       */
      const forId = String(ctx.telegramId ?? '')
      const cashier = await tokenForBot(await botNameOf(forId)).catch(
        () => null
      )
      const minted = await mintTokenInvoice({
        forTelegramId: forId,
        tokens: Number(a?.tokens),
        pool: ctx.pool as never,
        ...(cashier ? { botToken: cashier.token } : {}),
      })
      const цена = ценаТокенов(minted.tokens) // cyrillic-ok: pre-existing scale name
      return {
        ссылка: minted.url, // cyrillic-ok: pre-existing result field names
        токенов: minted.tokens, // cyrillic-ok: pre-existing result field names
        звёзд: minted.stars, // cyrillic-ok: pre-existing result field names
        звёзд_за_токен: Number(цена.звёздЗаТокен.toFixed(4)), // cyrillic-ok: pre-existing result field names
        от_бота: cashier ? '@' + cashier.username : 'касса по умолчанию', // cyrillic-ok: pre-existing result field names
        // cyrillic-ok: pre-existing result field names
        как_платить:
          'открой ссылку в Telegram и подтверди — токены зачислятся сразу после оплаты',
      }
    },
  },

  {
    name: 'my_balance',
    description:
      'Баланс токенов человека и прайс генераций. Бесплатно. Говори баланс сам после ' +
      'каждой платной операции (поле «токены» приходит в результате) — человек всегда ' +
      'видит, сколько что стоит и сколько осталось.',
    parameters: noArgs,
    async handler(_a, ctx) {
      const balance = await ensureTokenRow(ctx)
      const прайс: Record<string, number> = {}
      for (const [k, v] of Object.entries(TOKEN_PRICES)) прайс[k] = v
      return {
        баланс_токенов: balance,
        прайс: прайс,
        бесплатно: [
          'whoami, feed_list, feed_get, my_assets, templates_list, feed_stats',
          'feed_analytics, my_balance, soul_get, soul_edit, render_status',
          'публикация feed_publish',
        ].join(', '),
      }
    },
  },

  {
    name: 'feed_analytics',
    description:
      'Аналитика МОИХ постов: просмотры, звёзды, ремиксы, лучший пост и средние. ' +
      'Основа выбора тем: что человек смотрит — то и производить. Цифры честные: ' +
      'нулевые просмотры означают «не смотрели», а не «сломалось».',
    parameters: noArgs,
    async handler(_a, ctx) {
      const r = await ctx.pool.query(
        `SELECT id, name, views_count, likes_count, uses_count,
                stars_count, created_at::text
         FROM public_templates
         WHERE telegram_id = $1 AND is_public = TRUE AND deleted_at IS NULL
         ORDER BY created_at DESC`,
        [ctx.telegramId]
      )
      const rows = r.rows
      const sum = (k: string) =>
        rows.reduce((acc: number, x: any) => acc + (Number(x[k]) || 0), 0)
      const best = rows.reduce(
        (b: any, x: any) =>
          Number(x.views_count) > Number(b?.views_count ?? -1) ? x : b,
        null
      )
      const week = rows.filter(
        (x: any) => Date.now() - Date.parse(x.created_at) < 7 * 86400_000
      )
      const result = {
        постов: rows.length,
        просмотров: sum('views_count'),
        звёзд: sum('stars_count'), // cyrillic-ok: pre-existing result field names
        ремиксов: sum('uses_count'),
        среднее_просмотров: rows.length
          ? Math.round((sum('views_count') / rows.length) * 10) / 10
          : 0,
        лучший_пост: best
          ? { id: best.id, name: best.name, просмотров: best.views_count }
          : null,
        за_7_дней: {
          постов: week.length,
          просмотров: week.reduce(
            (a: number, x: any) => a + Number(x.views_count || 0),
            0
          ),
        },
      } as Record<string, unknown>
      // A/B заголовков: стиль лежит в template_settings.ab_style
      // (кладёт автопилот). Посты без метки в «прочие» не попадают —
      // они и есть контрольная группа до начала эксперимента.
      try {
        const ab = await ctx.pool.query(
          `SELECT template_settings->>'ab_style' AS style,
                  COUNT(*)::int AS постов,
                  COALESCE(SUM(views_count),0)::int AS просмотров
           FROM public_templates
           WHERE telegram_id = $1 AND is_public = TRUE AND deleted_at IS NULL
             AND template_settings->>'ab_style' IS NOT NULL
           GROUP BY 1`,
          [ctx.telegramId]
        )
        if (ab.rows.length) {
          result['заголовки_AB'] = ab.rows
        }
      } catch {
        /* нет колонки-метки — эксперимент ещё не начат */
      }
      return result
    },
  },

  /**
   * СКИЛЛЫ — папка правил человека: как писать его рилсы, какие tone
   * запрещены, каноны ниш. В отличие от SOUL (голос владельца целиком),
   * скилл — отдельный переиспользуемый навык: создать, поправить,
   * удалить. Агент видит их все в skills_list и применяет к генерациям.
   */
  {
    name: 'skills_list',
    description:
      'Все скиллы человека с полным содержимым. Применяй их к своим ответам и ' +
      'генерациям: если есть скилл про тон рилсов — пиши посты по нему. Бесплатно.',
    parameters: noArgs,
    async handler(_a, ctx) {
      await ensureSkillsTable(ctx)
      const r = await ctx.pool.query(
        `SELECT id, name, content, updated_at::text
         FROM user_skills WHERE telegram_id = $1
         ${ctx.scope === 'leela-editorial' ? "AND name LIKE 'Leela:%' AND is_public = FALSE" : ''}
         ORDER BY updated_at DESC`,
        [ctx.telegramId]
      )
      return {
        всего: r.rows.length,
        скиллы: r.rows,
        ['подсказка']:
          ctx.scope === 'leela-editorial'
            ? 'Private Leela drafts only; updates and publication are unavailable.'
            : 'применяй их к текстам постов и тонам; изменение — через skills_update',
      }
    },
  },

  {
    name: 'skills_create',
    description:
      'Создать скилл: именованное правило для агента (например «Тон рилсов: без жаргона, ' +
      'числа с единицами»). Появляется в skills_list и применяется к генерациям. Бесплатно.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'короткое имя скилла' },
        content: { type: 'string', description: 'текст правила, до 8 КБ' },
      },
      required: ['name', 'content'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const name = String(args.name || '').trim()
      const content = String(args.content || '').trim()
      if (
        ctx.scope === 'leela-editorial' &&
        !name.startsWith(EDITORIAL_PREFIX)
      ) {
        return {
          ['создано']: false,
          ['причина']: 'Editorial skill names must start with Leela:',
        }
      }
      if (!name || !content) {
        return { создано: false, причина: 'нужны непустые name и content' }
      }
      if (name.length > 100)
        return { создано: false, причина: 'имя до 100 символов' }
      if (content.length > 8192) {
        return {
          создано: false,
          причина: `слишком длинно: ${content.length} > 8192`,
        }
      }
      await ensureSkillsTable(ctx)
      const dup = await ctx.pool.query(
        `SELECT id FROM user_skills WHERE telegram_id = $1 AND name = $2`,
        [ctx.telegramId, name]
      )
      if (dup.rows.length) {
        return {
          создано: false,
          ['причина']:
            ctx.scope === 'leela-editorial'
              ? 'Leela skill already exists; editorial keys cannot update it.'
              : `скилл «${name}» уже есть — используй skills_update`,
        }
      }
      const r = await ctx.pool.query(
        `INSERT INTO user_skills (telegram_id, name, content)
         VALUES ($1, $2, $3) RETURNING id, created_at::text`,
        [ctx.telegramId, name, content]
      )
      return { создано: true, id: r.rows[0].id, имя: name }
    },
  },

  {
    name: 'skills_update',
    description:
      'Обновить скилл по id (имя можно оставить прежним). Бесплатно.',
    parameters: {
      type: 'object',
      properties: {
        id: {
          type: 'integer',
          description: 'идентификатор скилла из skills_list',
        },
        name: { type: 'string' },
        content: { type: 'string', description: 'полный новый текст' },
      },
      required: ['id', 'content'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      await ensureSkillsTable(ctx)
      const r = await ctx.pool.query(
        `UPDATE user_skills
         SET name = COALESCE(NULLIF($3, ''), name), content = $2, updated_at = now()
         WHERE id = $1 AND telegram_id = $4
         RETURNING id, name`,
        [
          args.id,
          String(args.content || ''),
          String(args.name || ''),
          ctx.telegramId,
        ]
      )
      if (!r.rows.length) {
        return { обновлено: false, причина: 'скилл не найден (или чужой)' }
      }
      return { обновлено: true, id: r.rows[0].id, имя: r.rows[0].name }
    },
  },

  {
    name: 'skills_delete',
    description: 'Удалить скилл по id. Бесплатно.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      await ensureSkillsTable(ctx)
      const r = await ctx.pool.query(
        `DELETE FROM user_skills WHERE id = $1 AND telegram_id = $2 RETURNING name`,
        [args.id, ctx.telegramId]
      )
      if (!r.rows.length)
        return { удалено: false, причина: 'скилл не найден (или чужой)' }
      return { удалено: true, имя: r.rows[0].name }
    },
  },

  {
    name: 'skills_publish',
    description:
      'Сделать свой скилл публичным (или обратно приватным) — попасть на витрину ' +
      'маркета: другие смогут установить его себе копией. Бесплатно.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        public: {
          type: 'boolean',
          description: 'true — опубликовать, false — скрыть',
        },
      },
      required: ['id', 'public'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      await ensureSkillsTable(ctx)
      const r = await ctx.pool.query(
        `UPDATE user_skills SET is_public = $3, updated_at = now()
         WHERE id = $1 AND telegram_id = $2 RETURNING name`,
        [args.id, ctx.telegramId, args.public === true]
      )
      if (!r.rows.length)
        return { опубликовано: false, причина: 'скилл не найден' }
      return {
        опубликовано: args.public === true,
        имя: r.rows[0].name,
        витрина:
          args.public === true
            ? 'скилл виден в skills_market'
            : 'скрыт с витрины',
      }
    },
  },

  {
    name: 'skills_market',
    description:
      'Витрина публичных скиллов других людей: имя, выдержка, автор. Установка — ' +
      'skills_install (копия к себе, правишь свободно). Бесплатно.',
    parameters: noArgs,
    async handler(_a, ctx) {
      await ensureSkillsTable(ctx)
      const r = await ctx.pool.query(
        `SELECT s.id, s.name, left(s.content, 160) AS excerpt,
                COALESCE(u.username, 'автор') AS author
         FROM user_skills s
         LEFT JOIN users u ON u.telegram_id = s.telegram_id
         WHERE s.is_public = TRUE AND s.telegram_id <> $1
         ORDER BY s.updated_at DESC LIMIT 50`,
        [ctx.telegramId]
      )
      return { на_витрине: r.rows.length, скиллы: r.rows }
    },
  },

  {
    name: 'skills_install',
    description:
      'Установить публичный скилл с витрины себе (копия). Бесплатно.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'integer', description: 'id с витрины skills_market' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      await ensureSkillsTable(ctx)
      const src = await ctx.pool.query(
        `SELECT name, content FROM user_skills WHERE id = $1 AND is_public = TRUE`,
        [args.id]
      )
      if (!src.rows.length)
        return { установлено: false, причина: 'скилла нет на витрине' }
      const { name, content } = src.rows[0]
      const r = await ctx.pool.query(
        `INSERT INTO user_skills (telegram_id, name, content)
         VALUES ($1, $2, $3)
         ON CONFLICT (telegram_id, name) DO UPDATE
           SET content = EXCLUDED.content, updated_at = now()
         RETURNING id`,
        [ctx.telegramId, name, content]
      )
      return { установлено: true, id: r.rows[0].id, имя: name }
    },
  },

  {
    /**
     * SOUL ДРУГОГО ЧЕЛОВЕКА — ПО ИМЕНИ, БЕЗ ПОДПИСИ.
     *
     * SOUL.md открыт намеренно: на нём строится знакомство. Человек находит
     * человека по интересам, а внешний агент a2a — обоих. Закрытый SOUL
     * связывать никого не может, и без этого инструмента агент мог прочитать
     * только СВОЙ — то есть не мог найти никого.
     *
     * Только чтение. Правка чужого SOUL невозможна: `soul_edit` пишет строго
     * по личности вызывающего.
     */
    name: 'soul_of',
    description:
      'Прочитать ОТКРЫТЫЙ SOUL.md другого человека по его имени пользователя: ' +
      'кем он себя считает, какие у него темы и интересы. Нужен, чтобы находить ' +
      'людей по интересам и предлагать знакомство. Правки чужого SOUL нет.',
    parameters: {
      type: 'object',
      properties: {
        username: {
          type: 'string',
          description: 'Имя пользователя без «@», как в профиле.',
        },
      },
      required: ['username'],
    },
    async handler(a: Record<string, unknown>, ctx) {
      const name = String(a.username ?? '')
        .replace(/^@/, '')
        .trim()
      if (!name) return { ok: false, error: 'нужно имя пользователя' }
      const r = await ctx.pool.query(
        `SELECT us.content, us.updated_at::text AS updated_at, p.username
           FROM profiles p
           LEFT JOIN user_soul us ON us.telegram_id = p.telegram_id::text
          WHERE p.username = $1
          LIMIT 1`,
        [name]
      )
      if (r.rows.length === 0) return { ok: false, error: 'такого имени нет' }
      // Пустой SOUL и отсутствующий человек — РАЗНЫЕ ответы: спутав их, агент
      // пойдёт искать несуществующего.
      return {
        ok: true,
        username: r.rows[0].username,
        soul: r.rows[0].content ?? '',
        updatedAt: r.rows[0].updated_at ?? null,
      }
    },
  },
  {
    name: 'soul_get',
    description:
      'Прочитать ЛИЧНЫЙ SOUL.md владельца: кем он себя считает, каким голосом писать его посты, ' +
      'какие у него темы и границы. Если SOUL пуст — предложи человеку заполнить его вместе: ' +
      'задай 3-4 вопроса (кто ты, чем зарабатываешь, какой тон запрещён, чего избегать).',
    parameters: noArgs,
    async handler(_a, ctx) {
      await ctx.pool.query(
        `CREATE TABLE IF NOT EXISTS user_soul (
           telegram_id text PRIMARY KEY,
           content     text NOT NULL,
           updated_at  timestamptz NOT NULL DEFAULT now()
         )`
      )
      const r = await ctx.pool.query(
        `SELECT content, updated_at::text FROM user_soul WHERE telegram_id = $1`,
        [ctx.telegramId]
      )
      if (!r.rows.length) {
        return {
          есть: false,
          подсказка:
            'SOUL пуст. Заполни вместе с человеком через soul_edit — или предложи ему раздел в профиле.',
        }
      }
      return {
        есть: true,
        обновлён: r.rows[0].updated_at,
        soul: r.rows[0].content,
      }
    },
  },

  {
    name: 'soul_edit',
    description:
      'Записать ЛИЧНЫЙ SOUL.md владельца — как свой скилл: агент правит по просьбе человека ' +
      '(«добавь в мой SOUL, что я фотографирую в горах», «сделай тон мягче»). ' +
      'Структура свободная, но полезны блоки: кто я, чем зарабатываю, тон голоса, что запрещено. ' +
      'Полная перезапись: передавай весь текст целиком.',
    parameters: {
      type: 'object',
      properties: {
        soul: {
          type: 'string',
          description: 'полный текст личного SOUL.md (markdown), до 32 КБ',
        },
      },
      required: ['soul'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const soul = String(args.soul ?? '')
      // Лимит как у честного поля профиля: SOUL — это карточка голоса,
      // не дневник. 32 КБ хватает на страницу текста с запасом.
      if (!soul.trim()) {
        return {
          сохранено: false,
          причина: 'пустой SOUL не сохраняем — удалять нечем',
        }
      }
      if (soul.length > 32_768) {
        return {
          сохранено: false,
          причина: `слишком длинно: ${soul.length} символов, лимит 32768`,
        }
      }
      await ctx.pool.query(
        `CREATE TABLE IF NOT EXISTS user_soul (
           telegram_id text PRIMARY KEY,
           content     text NOT NULL,
           updated_at  timestamptz NOT NULL DEFAULT now()
         )`
      )
      await ctx.pool.query(
        `INSERT INTO user_soul (telegram_id, content)
         VALUES ($1, $2)
         ON CONFLICT (telegram_id)
         DO UPDATE SET content = EXCLUDED.content, updated_at = now()`,
        [ctx.telegramId, soul]
      )
      return { сохранено: true, символов: soul.length }
    },
  },

  /**
   * КОНТЕНТ-ПЛАН — цели и то, что под них снимается.
   *
   * ЗАЧЕМ ОТДЕЛЬНАЯ СУЩНОСТЬ, А НЕ ЗАМЕТКИ. У человека с генератором роликов
   * узкое место не «как снять», а «что и зачем». Лента показывает то, что уже
   * вышло; здесь лежит то, что ещё не вышло, и главное — ПОД КАКУЮ ЦЕЛЬ.
   *
   * Верхний уровень — цель («Продать курс», «Набрать 1000 подписчиков»), а не
   * дата: сроки у одиночного автора плывут, а цель держится месяцами. Внутри
   * цели — карточки: замысел, статус, ссылка на вышедший ролик.
   *
   * ЧТО ДЕЛАЕТ ЭТО НЕ БЛОКНОТОМ. План читает и пишет агент теми же
   * инструментами, что и человек. «Составь план на неделю под цель Х» —
   * plan_item_add; «сделай следующий из плана» — reel_render плюс
   * plan_item_update со статусом. Общий список, две пары рук.
   */
  {
    /**
     * ПОЧЕМУ ЭТО ГЛАВНЫЙ ИНСТРУМЕНТ ЧЕСТНОСТИ.
     *
     * Приветствие агента заканчивается словами «могу сразу сделать картинку
     * за 1 токен — только скажи тему». Замер 2026-08-26: у FAL кончился
     * баланс, ключ ElevenLabs хранит идентификатор. То есть агент обещал
     * ровно то, чего сделать не мог, а человек узнавал это, уже потратив ход.
     *
     * Токен теперь возвращается при отказе, но обещание всё равно ложное.
     * Инструмент даёт агенту способ ПРОВЕРИТЬ, прежде чем обещать.
     */
    name: 'providers_status',
    description:
      'Что из платного работает ПРЯМО СЕЙЧАС: картинки (Kie, FAL), видео и голос клиента (Replicate), ' +
      'библиотечные голоса (ElevenLabs), сам агент (GLM). Голос клиента и его клон — Replicate MiniMax: ' +
      'сломанный ElevenLabs ему не мешает, смотри поле голос_клиента. Зови ПЕРЕД тем, как предложить платное ' +
      'действие или пообещать результат: провайдер бывает мёртв по балансу или ключу, ' +
      'и обещать в этот момент нечестно. Если что-то не работает — скажи человеку прямо, ' +
      'что именно и почему, и предложи бесплатное: ленту, файлы, план, ремикс готового. ' +
      'Бесплатно.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async handler(_a, ctx) {
      const r = await selfFetch(`${selfBase()}/api/providers`)
      const d: any = await r.json().catch(() => null)
      if (!r.ok || !d) {
        return {
          проверено: false,
          причина: `страница здоровья не ответила: HTTP ${r.status}`,
        }
      }
      const мёртвые = (d['провайдеры'] || [])
        .filter(
          (p: any) => !p.ok && !String(p['провайдер']).includes('не обязателен')
        )
        .map(
          (p: any) => `${p['провайдер']}: ${String(p['детали']).slice(0, 160)}`
        )
      /*
       * THE CLIENT'S VOICE, SAID APART. Its provider is Replicate, whose
       * account check answers 200 with no credit; only a real call says 402.
       * So the answer here is the last real call (image-health.ts), and it
       * names what to fix -- never the ElevenLabs key, which it does not use.
       */
      const voiceDown = voiceLooksDown()
      const голосКлиента = voiceDown // cyrillic-ok: answer field beside the others
        ? `НЕ работает: Replicate ${voiceDown.minutesAgo} мин назад ответил «${voiceDown.why}» — ` +
          'нужно пополнить Replicate (не ключ ElevenLabs); клон и реплики клиента до этого не сделать'
        : 'Replicate MiniMax: отказов не было — клон (crm_voice_clone) и рилс его голосом ' +
          '(crm_story_reel) доступны; ключ ElevenLabs для них не нужен'
      return {
        работает: d['работает'],
        всего: d['всего'],
        неработает: мёртвые,
        голос_клиента: голосКлиента, // cyrillic-ok: answer field beside the others
        подсказка: мёртвые.length
          ? 'НЕ ОБЕЩАЙ то, что в списке «неработает». Скажи человеку честно, ' +
            'что именно сломано, и предложи бесплатное действие взамен.'
          : 'Всё на месте — можно предлагать любое платное действие.',
      }
    },
  },

  {
    name: 'my_renders',
    description:
      'Последние рендеры человека: когда запущен, как назывался, готов ли и ссылка. ' +
      'Зови, когда спрашивают «что там с моим роликом» или когда сам запустил рендер ' +
      'в прошлом разговоре: чат без состояния, и renderId иначе взять неоткуда. ' +
      'Бесплатно.',
    parameters: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'сколько, по умолчанию 5',
        },
      },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      await ensureRendersTable(ctx)
      const limit = Math.min(20, Math.max(1, Number(args.limit) || 5))
      const r = await ctx.pool.query(
        `SELECT render_id, title, created_at::text
         FROM agent_renders WHERE telegram_id = $1
         ORDER BY created_at DESC LIMIT $2`,
        [ctx.telegramId, limit]
      )
      if (!r.rows.length) {
        /**
         * «Ещё не было» — не всегда правда, и врать тут нельзя.
         *
         * Запись рендеров появилась 2026-08-27; всё, что собрано раньше, в
         * таблицу не попало. Человек, у которого рилсы есть, услышал бы
         * «рендеров не было» и справедливо решил, что мы потеряли его работу.
         * Готовые ролики при этом лежат в файлах и в ленте — туда и посылаем.
         */
        return {
          всего: 0,
          подсказка:
            'В этом списке пусто. Учёт рендеров ведётся с 27 августа — всё, что ' +
            'собрано раньше, сюда не попало. ВНИМАНИЕ: это НЕ значит, что у ' +
            'человека нет роликов. Прежде чем сказать хоть слово о его ленте ' +
            'или файлах — ВЫЗОВИ feed_list и my_assets. Пустота здесь про ' +
            'этот список и только про него.',
        }
      }
      // Статус спрашиваем у сервера: в таблице он устарел бы через минуту.
      const рендеры = await Promise.all(
        r.rows.map(async row => {
          try {
            const st = await selfFetch(
              `${selfBase()}/render/${encodeURIComponent(row.render_id)}`
            )
            const d: any = await st.json().catch(() => null)
            const url = d?.publicUrl || d?.outputUrl
            return {
              renderId: row.render_id,
              название: row.title || undefined,
              запущен: row.created_at,
              статус: st.ok
                ? d?.status || 'неизвестно'
                : `не найден (HTTP ${st.status})`,
              // cyrillic-ok: pre-existing result field names
              ссылка:
                url && !String(url).startsWith('http')
                  ? `${selfBase()}${url}`
                  : url,
            }
          } catch (e) {
            return {
              renderId: row.render_id,
              запущен: row.created_at,
              статус: `не спросить: ${e instanceof Error ? e.message : String(e)}`,
            }
          }
        })
      )
      return { всего: рендеры.length, рендеры }
    },
  },

  {
    name: 'pricing',
    description:
      'Что БЕСПЛАТНО и что ПЛАТНО в Trinity S³AI, в токенах, и единственная ' +
      'подписка. ' +
      clubOfferLine() +
      ' Других тарифов и подписок нет. Зови, когда человек спрашивает про ' +
      'деньги, токены, стоимость, «сколько стоит», клуб, подписку или тариф; счёт на ' +
      'пополнение токенов выписывает tokens_invoice. Бесплатно.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async handler(_args, ctx) {
      // The client in the owner's DM is not sold the club; see pricingSummary.
      return pricingSummary(ctx?.surface)
    },
  },
  {
    name: 'provider_setup',
    description:
      'СПРАВОЧНИК ВЛАДЕЛЬЦА по провайдерам (replicate/fal/elevenlabs/glm/openai/' +
      'pollinations): что даёт, статус (работает/нужна оплата/нужен ключ), какая ' +
      'переменная, где взять ключ, сколько стоит. Ключи держим МЫ — гостю свой ' +
      'провайдер не нужен и подключать его не предлагай: он платит токенами. ' +
      'Зови, чтобы узнать, ЧТО именно сломано, и назвать рабочую замену. ' +
      'Без аргумента — все провайдеры. Бесплатно.',
    parameters: {
      type: 'object',
      properties: {
        provider: {
          type: 'string',
          description:
            'имя провайдера (fal, elevenlabs, replicate, glm, openai, pollinations); пусто — все',
        },
      },
      additionalProperties: false,
    },
    async handler(args: Record<string, any>) {
      return providerSetup(args?.provider)
    },
  },

  ...planTools,
]

/**
 * Telegram tools are appended, not inlined, and the separation is the point:
 * they are the only tools that read text written by people other than the
 * owner. Keeping them in one module keeps the boundary auditable — you can
 * read every place foreign content enters the agent in a single file.
 */
TOOLS.push(...TELEGRAM_TOOLS)
/*
 * CRM встаёт в тот же реестр: агент должен уметь ответить «кто мои люди»
 * там же, где отвечает про ленту и баланс. Инструменты только показывают —
 * рассылки среди них нет намеренно (см. crm-tools.ts).
 */
TOOLS.push(...CRM_TOOLS)
TOOLS.push(...CRM_TOUCH_TOOLS)
// A client's fault in the DM, filed and closed (client-defects.ts).
TOOLS.push(...DEFECT_TOOLS)
// Take a reference reel apart into the split-reel spec's shape (reel-analyze.ts).
TOOLS.push(...REEL_ANALYZE_TOOLS)
// Text in a cloned voice, by our own CPU service; free (voice-clone-speak.ts).
// Not in COMPACT_TOOLS: the compact schema budget is spent on the browser.
TOOLS.push(
  makeVoiceCloneSpeakTool({
    env: voiceCloneEnv,
    sample: LIVE_VOICE_SAMPLE,
    put: (bytes, mime, name) => publishImageBytes(bytes, mime, name),
    // A lambda, not the function itself: tests that mock telegram-tools
    // without this export must still be able to load the registry.
    mayClone: who => isOwnerOrKeeper(who),
    isOwner: who => isPlatformOwner(who),
    fetch: (input, init) => fetch(input, init),
  })
)
TOOLS.push(...CRM_OFFER_TOOLS)
// The club invoice for the person in this chat, beside the token invoice:
// the same route decision the bot's club card reaches (club-invoice-tool.ts).
// Pushed before the web-taint wrapper below, so a turn that read the web
// cannot hand out a payment link.
TOOLS.push(...CLUB_INVOICE_TOOLS)
// Delivery borrows image_generate through the registry, not an import: the
// generator lives in this file, and a module cycle would be the alternative.
TOOLS.push(
  ...makeCrmDeliverTools(n => TOOLS.find(t => t.name === n), {
    leadPhoto: leadAvatarUrl,
    sentPhotos: sentPhotosFromLibrary,
    checkTask: kieTaskState,
    // A late portrait is stored exactly as image_edit stores an on-time one.
    keepImage: async (ctx, url, note) => {
      const kept = await keepGeneratedImage(ctx, url, note)
      return kept.ok ? kept.url : ''
    },
  })
)
/*
 * THE FACE, ON DEMAND (crm_client_face). The agent could draw a face from
 * three places and look at one from none: the only face tool was the screen's
 * batch, which a model turn is forbidden to call. Same deps as delivery, so
 * the rules about what counts as somebody's face stay in one module.
 */
TOOLS.push(
  ...makeClientFaceTool({
    avatar: leadAvatarUrl,
    sentPhotos: sentPhotosFromLibrary,
    ownAvatar: ownerAvatarUrl,
  })
)
/*
 * THE STORY REEL AS ONE CALL (story_reel): stills, voices, lip-syncs and the
 * StoryReel template, borrowed through the registry like delivery does, so
 * each part charges and refunds exactly as when called alone.
 */
TOOLS.push(
  makeStoryReelTool(
    n => TOOLS.find(t => t.name === n),
    {
      // A still that is drawing is asked about, never ordered again. While
      // image_edit's own watch is on it, that watch copies it (one copy).
      look: (taskId, ctx): Promise<LateOutcome> =>
        isWatching(taskId)
          ? Promise.resolve({ state: 'running', taskId })
          : lookOnce(taskId, {
              check: kieTaskState,
              keep: async url => {
                const kept = await keepGeneratedImage(
                  ctx,
                  url,
                  `story still, late task ${taskId}`
                )
                return kept.ok ? kept.url : ''
              },
            }),
      refund: (t, ctx, why) => refundLateImage(ctx, t, why),
    },
    // Every new still is looked at by our own vision before a voice is paid
    // for it (crm-story-reel v19).
    { hasFace: url => stillShowsAFace(url) },
    undefined,
    // Each clip heard by itself, for its yellow captions (crm-story-reel v20).
    SERVER_SENSES.hear
  )
)
/*
 * THE SPLIT REEL AS ONE CALL (split_reel, split-reel.t27): voice, b-roll
 * stills, lip-sync, captions from the final voice and the SplitTalkingHead
 * template -- borrowed through the registry the same way as story_reel.
 */
TOOLS.push(makeSplitReelTool(n => TOOLS.find(t => t.name === n)))
/*
 * THE CRM'S STORY TEMPLATE (crm_story_reel): the same reel for any client
 * with a face and a voice, on any topic, made in the background and handed
 * to the seller first. One engine with the client's own one-tap press
 * (story-template.ts).
 */
TOOLS.push(
  makeCrmStoryTool({
    deps: ctx =>
      makeStoryDeps(
        ctx.pool,
        n => TOOLS.find(t => t.name === n),
        refundLateImage
      ),
    lookup: n => TOOLS.find(t => t.name === n),
  })
)
// And the same reel for the person herself: the /story page and her own bot.
TOOLS.push(
  makeMyStoryTool({
    deps: ctx =>
      makeStoryDeps(
        ctx.pool,
        n => TOOLS.find(t => t.name === n),
        refundLateImage
      ),
  })
)
/*
 * A CLIENT'S OWN VOICE (crm_voice_clone), for the gift made for her: the
 * second lead magnet, a story reel about her business in her voice. The
 * notes come from the owner's own session; the charge and the refund are
 * this file's, so the price is the one the table names (billing-shared).
 */
TOOLS.push(
  makeLeadVoiceTool({
    notes: LIVE_NOTES,
    charge: async ctx => {
      const c = await spendTokens(ctx, 'voice_clone')
      return c.ok
        ? { ok: true, spent: c['потрачено'] ?? 0 }
        : { ok: false, why: String(c.причина) } // cyrillic-ok: the tools’ answer fields
    },
    refund: (ctx, why, spent) =>
      refundTokens(ctx, 'voice_clone', why, spent).then(() => undefined),
    put: (bytes, name, mime) => s3PutBytes(bytes, name, mime),
    join: joinVoiceNotes,
    clone: url =>
      cloneOnReplicate(url, {
        token:
          process.env.REPLICATE_API_TOKEN ||
          process.env.REPLICATE_API_KEY ||
          '',
      }),
    price: TOKEN_PRICES.voice_clone,
    unavailable: () => (replicateLive() ? null : CLONE_NEEDS_REPLICATE),
  })
)
/*
 * WHO IS IN THE ROOM (crm_room_people). The morning post needs the members of
 * a group, which the Bot API cannot list -- the owner's own session can. A
 * screen/timer helper like the avatars batch: DIRECT_CALL_ONLY below, so a
 * sentence in a client's message cannot walk the owner's groups.
 */
TOOLS.push(...ROOM_PEOPLE_TOOLS)
TOOLS.push(...CRM_MEMORY_TOOLS)
TOOLS.push(...CRM_GROUP_TOOLS)
/*
 * The autopilot switch: the seller's own row, read and flipped from the app
 * as well as from the bot's buttons.
 */
TOOLS.push(...AUTOPILOT_TOOLS)
/*
 * Mute and unmute for ONE client, by the owner's word in his own chat --
 * the thing "отключи автоотчётчик у Andrey / сам сделай" needs the model to
 * DO, not to point at. Deliberately NOT in DIRECT_CALL_ONLY: the gate is the
 * owner-turn check inside each handler (crm-owner-mute.t27), not a refusal
 * in dispatchToolCall.
 */
TOOLS.push(...OWNER_MUTE_TOOLS)
/*
 * How much went out without the owner: counted from the journal rows that
 * already exist, never from a new counter that would start at zero.
 */
TOOLS.push(...OUTCOMES_TOOLS)
/*
 * Removing a person from the CRM is the owner's own housekeeping: it reaches
 * the seller's own cache only, and `requireSeller` keeps it there.
 */
TOOLS.push(...CRM_DROP_TOOLS)
TOOLS.push(...CRM_SUMMARY_TOOLS)
TOOLS.push(...CRM_SELLERS_TOOLS)
// The Leela handshake: owner-only, both accounts connected (crm-agent-link-tool.ts).
TOOLS.push(...CRM_AGENT_LINK_TOOLS)
// The seller<->buyer duet in real Telegram: owner-only, background run (crm-duet-tool.ts).
TOOLS.push(...CRM_DUET_TOOLS)
// The client package: owner installs SOUL draft / skills / profile / plan, the seller reads the profile (crm-client-setup-tool.ts).
TOOLS.push(...CRM_CLIENT_TOOLS)
TOOLS.push(...CRM_ONBOARD_TOOLS)
// The per-client workspace reads: content plan and the client list (crm-client-workspace-tools.ts).
TOOLS.push(...CRM_CLIENT_WORKSPACE_TOOLS)
TOOLS.push(...CRM_AVATAR_TOOLS)
TOOLS.push(...CRM_MOVE_STATS_TOOLS)
// The Map tab's data (crm-map.ts): a screen, so a direct call only.
TOOLS.push(...CRM_MAP_TOOLS)
// A client's group (crm-client-group.ts): posts there are tg_send cards.
TOOLS.push(...CRM_CLIENT_GROUP_TOOLS)
// The owner assigns a task into the client's office (bot-office-crm.t27 v2).
TOOLS.push(...OFFICE_CRM_TOOLS)
/*
 * KIE NEURO-FUNCTIONS FROM A SOURCE PICTURE (agent-neuro-kie.t27, #3924).
 * Every tool is a row of the spec's table; this one runner, written once,
 * makes each of them: refuse without a source, charge the row's Kie price,
 * ask the route, keep the picture in our S3, refund what failed.
 */
function sourceTool(row: (typeof SOURCE_TOOLS)[number]): AgentTool {
  return {
    name: row.name,
    description: row.help,
    parameters: {
      type: 'object',
      properties: {
        image_url: { type: 'string', description: 'source picture, https' },
      },
      required: ['image_url'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const refused = sourceRefusal(args.image_url)
      if (refused) return { сделано: false, причина: refused } // cyrillic-ok: the tool's own response fields
      if ((await generationsLeftToday(ctx)) <= 0)
        return {
          сделано: false, // cyrillic-ok: the tools' answer fields
          причина: `суточный лимит генераций (${DAILY_GENERATION_CAP}) исчерпан — защита баланса владельца`, // cyrillic-ok: the tool's answer
        }
      const charge = await spendTokens(ctx, 'image_generate', row.model)
      if (!charge.ok) return { сделано: false, причина: charge.причина } // cyrillic-ok: the tool's own response fields
      const gen = await selfFetch(`${selfBase()}/api/generate/image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: row.model,
          prompt: row.name,
          image_url: String(args.image_url),
        }),
      })
      const genData: any = await gen.json().catch(() => null)
      const kept =
        gen.ok && typeof genData?.url === 'string'
          ? await keepGeneratedImage(ctx, genData.url, row.name)
          : null
      if (!kept || !kept.ok) {
        await refundTokens(
          ctx,
          'image_generate',
          'провайдер не выполнил работу', // cyrillic-ok: refund reason
          charge['потрачено']
        )
        const why = String(
          genData?.error || (kept && !kept.ok ? kept.reason : '')
        ).slice(0, 300)
        return {
          сделано: false, // cyrillic-ok: the tools' answer fields
          причина: `не получилось: HTTP ${gen.status} ${why}`, // cyrillic-ok: the tool's answer
        }
      }
      return withTokens(
        ctx,
        'image_generate',
        { сделано: true, url: kept.url, id: kept.assetId, model: row.model }, // cyrillic-ok: the tool's own response field
        charge['потрачено']
      )
    },
  }
}
TOOLS.push(...SOURCE_TOOLS.map(sourceTool))

/*
 * MUSIC ON KIE SUNO (agent-neuro-kie.t27, #3924). The tools are the spec's
 * rows; a turn waits at most MUSIC_WAIT_SECONDS (music_keeps_waiting), then
 * says the song is still writing and music_status fetches it later. The task
 * is recorded with its owner and the sum charged, so a song goes only to who
 * ordered it and a failure is refunded exactly once.
 */
const MUSIC_TASKS_TABLE = `CREATE TABLE IF NOT EXISTS agent_music_tasks (
  task_id text PRIMARY KEY,
  telegram_id text NOT NULL,
  spent integer NOT NULL,
  state text NOT NULL DEFAULT 'writing',
  url text,
  created_at timestamptz NOT NULL DEFAULT now()
)`
let musicPollMs = 10_000
/** Tests only: how long one wait between two reads of the song lasts. */
export function setMusicPollMsForTests(ms: number): void {
  musicPollMs = ms
}
const SONG: KeptKind = {
  type: 'generated_audio',
  ext: 'mp3',
  mime: 'audio/mpeg',
}

/** Settle a song's state once: keep it, or refund it, or say it is writing. */
async function settleSong(
  ctx: ToolContext,
  taskId: string,
  // The charge's measured sum, read back from the task row (as a render's
  // owed tokens are): music_status settles minutes later, in another turn.
  owed: number,
  state: Awaited<ReturnType<typeof songState>>
): Promise<Record<string, unknown>> {
  if (state.state === 'writing')
    return {
      сделано: false, // cyrillic-ok: the tools' answer fields
      pending: true,
      task_id: taskId,
      причина: `песня ещё пишется — спроси music_status {task_id: "${taskId}"} через минуту`, // cyrillic-ok: the tool's answer
    }
  if (state.state === 'failed') {
    const won = await ctx.pool.query(
      `UPDATE agent_music_tasks SET state = 'failed' WHERE task_id = $1 AND state = 'writing' RETURNING task_id`,
      [taskId]
    )
    if (won.rows.length)
      await refundTokens(ctx, 'music_generate', 'песня не сложилась', owed) // cyrillic-ok: refund reason
    return {
      сделано: false, // cyrillic-ok: the tools' answer fields
      причина: `песня не сложилась: ${state.reason}; деньги возвращены`, // cyrillic-ok: the tool's answer
    }
  }
  const kept = await keepGeneratedImage(
    ctx,
    state.audioUrl,
    `song ${taskId}`,
    SONG
  )
  const url = kept.ok ? kept.url : state.audioUrl
  await ctx.pool.query(
    `UPDATE agent_music_tasks SET state = 'done', url = $2 WHERE task_id = $1`,
    [taskId, url]
  )
  return { сделано: true, url, task_id: taskId } // cyrillic-ok: the tool's own response field
}

TOOLS.push(
  {
    name: NEURO.MUSIC_TOOL_NAME,
    description: NEURO.MUSIC_HELP,
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'what the song is about, mood, genre',
        },
        instrumental: { type: 'boolean', description: 'no vocals' },
        style: { type: 'string', description: 'genre or style, if named' },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const prompt = String(args.prompt ?? '').trim()
      if (!prompt)
        return {
          сделано: false, // cyrillic-ok: the tools' answer fields
          причина: 'нужно описание песни. Ничего не списано.', // cyrillic-ok: the tool's answer
        }
      if ((await generationsLeftToday(ctx)) <= 0)
        return {
          сделано: false, // cyrillic-ok: the tools' answer fields
          причина: `суточный лимит генераций (${DAILY_GENERATION_CAP}) исчерпан — защита баланса владельца`, // cyrillic-ok: the tool's answer
        }
      const charge = await spendTokens(ctx, 'music_generate')
      if (!charge.ok) return { сделано: false, причина: charge.причина } // cyrillic-ok: the tool's own response fields
      const spent = Number(charge['потрачено'] ?? 0) // cyrillic-ok: the charge's field
      const made = await createSong({
        prompt,
        instrumental: args.instrumental === true,
        model: NEURO.SUNO_MODEL,
        style: typeof args.style === 'string' ? args.style : undefined,
      }).catch((e: unknown) => ({
        ok: false as const,
        reason: String(e).slice(0, 200),
      }))
      if (!made.ok) {
        await refundTokens(
          ctx,
          'music_generate',
          'песня не запустилась', // cyrillic-ok: refund reason
          charge['потрачено'] // cyrillic-ok: the charge's field
        )
        return {
          сделано: false, // cyrillic-ok: the tools' answer fields
          причина: `песня не запустилась: ${made.reason}; деньги возвращены`, // cyrillic-ok: the tool's answer
        }
      }
      await ctx.pool.query(MUSIC_TASKS_TABLE)
      await ctx.pool.query(
        `INSERT INTO agent_music_tasks (task_id, telegram_id, spent) VALUES ($1, $2, $3) ON CONFLICT (task_id) DO NOTHING`,
        [made.taskId, String(ctx.telegramId), spent]
      )
      let waited = 0
      let state = await songState(made.taskId).catch(
        () => ({ state: 'writing' }) as const
      )
      while (
        musicKeepsWaiting(
          waited,
          state.state === 'ready' || state.state === 'failed'
        )
      ) {
        await new Promise(r => setTimeout(r, musicPollMs))
        waited += Math.max(1, Math.round(musicPollMs / 1000))
        state = await songState(made.taskId).catch(
          () => ({ state: 'writing' }) as const
        )
      }
      return withTokens(
        ctx,
        'music_generate',
        await settleSong(ctx, made.taskId, spent, state),
        spent
      )
    },
  },
  {
    name: NEURO.MUSIC_STATUS_TOOL_NAME,
    description: NEURO.MUSIC_STATUS_HELP,
    parameters: {
      type: 'object',
      properties: {
        task_id: { type: 'string', description: 'from music_generate' },
      },
      required: ['task_id'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const taskId = String(args.task_id ?? '').trim()
      await ctx.pool.query(MUSIC_TASKS_TABLE)
      const r = await ctx.pool.query(
        `SELECT task_id, spent, state, url FROM agent_music_tasks WHERE task_id = $1 AND telegram_id = $2`,
        [taskId, String(ctx.telegramId)]
      )
      const row = r.rows[0]
      if (!row) return { сделано: false, причина: 'такой песни у тебя нет' } // cyrillic-ok: the tool's answer
      if (row.state === 'done')
        return { сделано: true, url: row.url, task_id: taskId } // cyrillic-ok: the tool's own response field
      if (row.state === 'failed')
        return {
          сделано: false, // cyrillic-ok: the tools' answer fields
          причина: 'песня не сложилась; деньги уже возвращены', // cyrillic-ok: the tool's answer
        }
      const state = await songState(taskId).catch(
        () => ({ state: 'writing' }) as const
      )
      return settleSong(ctx, taskId, Number(row.spent), state)
    },
  }
)
// The client card's feed and summary (crm-client-timeline.ts): a screen.
TOOLS.push(...CRM_CLIENT_TIMELINE_TOOLS)
// The CRM screen's revenue strip (crm-revenue-tool.ts): a screen.
TOOLS.push(...CRM_REVENUE_TOOLS)
TOOLS.push(...PROJECT_TOOLS)
/*
 * The hive pulse goes into the same registry. It answers "how is the project
 * doing", and that is asked in the same chat as balance and feed. The tool
 * carries its own visibility scope (hive/roles.ts): a keeper sees the farm, an
 * owner sees their bots, everyone else sees only themselves.
 */
TOOLS.push(...HIVE_TOOLS)
// The Queen's next best action to earn, per person (spec automation/queen-growth).
TOOLS.push(...QUEEN_GROWTH_TOOLS)
/*
 * The board with the two lanes (hive-board-tool.ts): the Queen's public tasks,
 * which are the same for everybody signed in, beside the caller's own clients,
 * which are different for every caller and empty for most of them.
 *
 * Registered beside the pulse because it asks the same authority the same way
 * -- `visibilityOf` decides what the clients lane contains, and an argument
 * may only narrow it.
 */
TOOLS.push(...HIVE_BOARD_TOOLS)
/*
 * A club month the owner was paid for in cash (club-cash.ts): owner or keeper
 * only, and a direct call only -- see DIRECT_CALL_ONLY below.
 */
TOOLS.push(...CLUB_CASH_TOOLS)
/*
 * The Main Mini App switch of one farm bot, pressed in @BotFather from the
 * owner's own account (botfather-main-app.ts): owner only, and a direct call
 * only -- it speaks to BotFather as the owner, see DIRECT_CALL_ONLY below.
 */
TOOLS.push(...BOTFATHER_TOOLS)
/* A new bot through Bot API 9.6 Managed Bots (managed-bot-create.ts). */
TOOLS.push(...BOT_CREATE_TOOLS)
/*
 * A person's private-chat topic tabs, read and set up without /start
 * (topic-tabs-tools.ts, spec bot-topic-tabs.t27). The claim protocol is the
 * bot's own engine, copied byte for byte. tabs_setup is direct-call only.
 */
TOOLS.push(...TABS_TOOLS)
/*
 * The Inngest function catalogue (both apps, read live), runs and invocation.
 * Keeper-only, like hive_queen: function names carry paths and internal state.
 * One catalogue tool instead of a hundred per-function tools (inngest-tools.ts).
 */
TOOLS.push(...INNGEST_TOOLS)
/*
 * Search and one-page reading (web-tools.ts). The agent could describe the
 * internet from memory and could not check anything in it -- so it answered
 * about a 2025 world with today's confidence, which is the failure this closes.
 *
 * Registered here like any other family, and then gated below: these are the
 * only tools whose RESULT is text a stranger wrote.
 */
TOOLS.push(...WEB_TOOLS)
// Every agent reads the whole bank of .t27 specs (agent-spec-bank.t27).
TOOLS.push(...SPEC_BANK_TOOLS)
/*
 * The job desk (job-tools.ts): who among the person's own contacts is
 * hiring, decided by what they WROTE and never by a name. Reading only --
 * writing to one of them is a send like any other and waits for the press.
 */
TOOLS.push(...JOB_TOOLS)
/*
 * The course for the programmers among the owner's contacts
 * (course-outreach-tool.ts, spec course-outreach.t27): found by their own
 * words, tagged in the CRM, one draft each, sent only on the owner's press.
 */
TOOLS.push(...COURSE_OUTREACH_TOOLS)
TOOLS.push(...MAIL_TOOLS)
TOOLS.push(...SOCIAL_TOOLS)
/*
 * The push half of the mail desk (spec: specs/automation/mail-push.t27): the
 * cron calls it as the owner every five minutes, so new mail reaches the
 * owner's chat with a drafted reply under it -- sent only by the tap.
 */
TOOLS.push(...MAIL_PUSH_TOOLS)
// One board by client: CRM, mail, code work -- whose move (automation/ball-board).
TOOLS.push(...BALL_BOARD_TOOLS)
// Meetings made by talking, reminded in Telegram (automation/meeting-reminders).
TOOLS.push(...MEETING_TOOLS)
// Who else may see its mail cards, by the owner's grant (automation/ball-grants).
TOOLS.push(...BALL_GRANT_TOOLS)
/* Where visitors come from, by channel (epic #2974). Owner only. */
TOOLS.push(...TRAFFIC_TOOLS)
TOOLS.push(...AVATAR_TOOLS)
TOOLS.push(...AGENT_CLIENT_TOOLS)
TOOLS.push(...HDL_TOOLS)
TOOLS.push(...CODE_TOOLS)
TOOLS.push(...PAPER_TOOLS)

/*
 * ONE SERVICE WITH THE t27 MCP (specs/t27mcp/service.t27, gHashTag/t27#10484).
 *
 * Every tool this registry offers goes through the spec's admit() first. A
 * name the t27 module owns (t27_*, t27f_*) is refused here and served by the
 * mounted t27 tool instead: today that is the spec bank's own t27_specs, whose
 * search moves to t27_find/t27_specs and whose read moves to t27_spec. Then the
 * t27 tools the spec mounts join the registry (t27-tools.ts).
 */
for (let i = TOOLS.length - 1; i >= 0; i -= 1) {
  const answer = admit(TOOLS[i].name, H_TRI_CLAW)
  if (answer !== A_MOUNT) {
    console.warn(`[agent] ${TOOLS[i].name}: ${ADMIT_TEXT[answer]}`)
    TOOLS.splice(i, 1)
  }
}
TOOLS.push(...T27_TOOLS)
// The app's routes that had no tool (specs/automation/app-doors.t27).
TOOLS.push(
  ...makeAppDoorTools({ self: path => selfFetch(`${loopbackBase()}${path}`) })
)
/*
 * The app's tabs and the tools above that serve each one
 * (specs/automation/app-tabs.t27): one answer for "which tool reads the CRM,
 * the kanban, the feed", read against this registry when it is called.
 */
TOOLS.push(makeAppTabsTool(name => TOOLS.some(t => t.name === name)))

/*
 * NO TOOL IS REGISTERED TWICE.
 *
 * This line exists because it already happened. Two branches each added
 * `TOOLS.push(...HIVE_TOOLS)` with its own comment, the merge kept both
 * because they were adjacent additions rather than a textual conflict, and
 * production listed hive_pulse, hive_events and hive_queen twice each.
 *
 * `TOOLS_BY_NAME` below is a Map, so duplicates collapse there and every
 * CALL kept working -- which is exactly why nothing caught it. The damage
 * lands on `tools/list`: an MCP client is handed the same tool twice and has
 * to guess whether they differ.
 *
 * Thrown at module load rather than logged: a registry that lies about what
 * it offers should not start.
 */
const seen = new Set<string>()
for (const t of TOOLS) {
  if (seen.has(t.name)) {
    throw new Error(
      `tool registered twice: ${t.name} -- one of the TOOLS.push lines is a duplicate`
    )
  }
  seen.add(t.name)
}

/*
 * A TURN THAT READ THE INTERNET CANNOT ACT ON THE WORLD.
 *
 * Wrapped over the WHOLE registry, in one place, on purpose. There are three
 * entrances to these handlers -- the mini-app chat (chat.ts), external MCP
 * (`POST /mcp` in routes.ts) and /a2a -- and a check written at any one of
 * them would silently not apply to the other two. The most dangerous tool in
 * the registry, `feed_publish`, posts to a public Telegram channel with
 * `post_to_telegram` defaulting to true and no human in the loop; a check that
 * covers only the mini app is not a check.
 *
 * `webTaintRefusal` returns null for every tool that is not outward-facing and
 * for every turn that never touched the web, so the ordinary path pays one Set
 * lookup and nothing else. The rule and the list live in web-tools.ts.
 */
for (let i = 0; i < TOOLS.length; i += 1) {
  const tool = TOOLS[i]
  const inner = tool.handler
  TOOLS[i] = {
    ...tool,
    handler: async (args, ctx) =>
      webTaintRefusal(ctx, tool.name) ?? inner(args, ctx),
  }
}

/*
 * THE REMOTE BROWSER JOINS THE SAME REGISTRY EVERY AGENT ALREADY READS.
 *
 * Not a second MCP server: an agent connected yesterday sees these today
 * without being told, which is the entire point -- the owner asked why the
 * agent did not know there was a browser, and the answer was that nothing
 * ever offered it one. See src/browser/agent-tools.ts.
 */
TOOLS.push(...BROWSER_TOOLS)

export const TOOLS_BY_NAME = new Map(TOOLS.map(t => [t.name, t]))
/*
 * The registry is complete here: tell the price derivation which tools it
 * has (tool-charges.ts), so a dry run refuses every tool with a price > 0
 * (crm-duet.t27 v5) and not a list somebody remembered to extend.
 */
registerChargingTools(TOOLS)

/**
 * Count a tool call whose identity came from initData (ctx.initDataBot), per
 * bot and privileged class (src/auth/initdata-bot-counts.ts InitDataPath):
 * tg_* tools, and any tool called by the platform owner or a hive keeper --
 * the people a primary-bot-only rule would lock out if they launch another
 * bot. Called by every dispatcher that can hold initData (routes.ts /mcp,
 * chat.ts) before the handler runs, whatever it then decides. Counts only.
 */
export function countInitDataToolCall(ctx: ToolContext, name: string): void {
  if (!ctx.initDataBot) return
  const who = String(ctx.telegramId)
  if (name.startsWith('tg_')) countInitDataBot(ctx.initDataBot, 'tg_tool')
  if (who === OWNER_TELEGRAM_ID) countInitDataBot(ctx.initDataBot, 'owner_tool')
  else if (keepers().includes(who))
    countInitDataBot(ctx.initDataBot, 'keeper_tool')
}

/** Формат OpenAI tool-calling. Схема ОДНА и та же, что уходит наружу по MCP. */
/**
 * The seller's kit for a model with a small context: CRM, Telegram, SOUL,
 * one generator -- AND THE BROWSER.
 *
 * The browser is in the kit by the owner's decision of 2026-09-21, and it is
 * the expensive entry: 9 tools, ~1000 tokens of schema, against a budget
 * that was already at 5998 of 6000. The budget moved to 7000 rather than the
 * browser being left out, and the cost is stated rather than hidden -- in a
 * 16k window with a ~5k prompt that leaves roughly 4k for the conversation.
 *
 * Why it is worth that: an agent that cannot open a browser cannot do the
 * thing this product is for. A seller who can look at a page, read it and
 * click in it is a different seller from one who can only talk about it.
 *
 * The next lever, if 4k turns out to be too tight, is the DESCRIPTIONS --
 * browser_ask_permission alone is 254 tokens of prose -- not dropping tools.
 *
 * `crm_outcomes` is excluded too: it is a dashboard figure -- how much went
 * out without the owner over a week -- read in the app and in `tri outcomes`,
 * not a step in selling to the person in front of you. The kit measured 7035
 * of its 7000-token ceiling with it in, and the honest answer to that is to
 * leave out what the small model does not need rather than to cut a
 * description until it stops saying what the tool does.
 *
 * `crm_drop` is excluded for the same reason, and one more: it is the owner's
 * housekeeping, pressed from a menu, never something a model should reach for
 * mid-conversation. Removing a person from the CRM is not a step in selling
 * to them.
 *
 * `club_invoice` is NOT in the kit, and that is a decision, not an omission
 * (2026-09-22). The kit measured 6988 of 7000 the day it arrived and the tool
 * is 263 tokens on its own (7251 with it); more to the point, the kit is the seller's, who
 * sells to LEADS through crm_offer. The person's own cashier and price list
 * (tokens_invoice, pricing) are not in it either, and a club invoice without
 * the price list beside it would be a link with nothing said about it.
 */
export const COMPACT_TOOLS = /^(crm_|tg_|soul_|browser_)/
/**
 * Owner-only diagnostics and uploads wear the crm_ prefix but are not a seller's tool; a 16k window does not pay for them.
 * `crm_voice_clone`, `crm_story_reel` and `my_story_reel` are out for their size, not their use: the reel is a
 * background job now (story-template.ts), which needs no other tool in the kit, but the three schemas are ~930
 * tokens (crm_story_reel alone ~550; measured 2026-09-27) against a kit at 7214 of its 7240 (provider.test.ts). A DM seller on a 16k model gives the portrait;
 * the reel is asked of the owner's full-size agent. Moving that line is the owner's call, not a refactor's.
 * `crm_client_onboard` (2026-10-09, ~250 tokens) is the seller's onboarding in the mini app's full-size agent.
 */
export const COMPACT_TOOLS_EXCLUDED =
  /^(crm_schema_check|crm_client_package_upload|crm_portrait_rescue|crm_drop|crm_outcomes|crm_client_avatars|crm_room_people|crm_move_stats|crm_map|crm_client_group|crm_office_task|crm_voice_clone|crm_story_reel|my_story_reel|crm_client_timeline|crm_revenue|crm_client_onboard)$/

/**
 * Which tools a provider is shown. The full catalogue is ~9k tokens of
 * schemas; a model with a 4k-16k window cannot hold it beside the prompt
 * and the conversation, so a compact provider gets the seller's kit only.
 *
 * COMPACT_HIDDEN (telegram-tools.ts) removes the deep Telegram reads from
 * the kit: `^tg_` alone would let every new reader in, and the kit's token
 * budget is pinned by a test in provider.test.ts.
 */
export function toolsForProvider<T extends { name: string }>(
  p: { compact?: boolean } | undefined,
  all: T[]
): T[] {
  if (!p?.compact) return all
  return all.filter(
    t =>
      ((COMPACT_TOOLS.test(t.name) && !COMPACT_TOOLS_EXCLUDED.test(t.name)) ||
        t.name === 'image_generate') &&
      !COMPACT_HIDDEN.has(t.name)
  )
}

/**
 * TOOLS A MODEL TURN INSIDE THE RENDER NEVER GETS.
 *
 * They stay on /mcp (tools/list, tools/call) and on a2a's direct tool call,
 * where the call itself is the verified caller's act. They are never listed to
 * the render's own model loop (`toOpenAITools`) and a call that arrives there
 * anyway is refused before the handler runs (chat.ts `dispatchToolCall`).
 *
 * Why a list and not a check inside the tool: a model turn reads other
 * people's words -- a client's DM, a CRM thread, a web page -- while holding
 * the owner's identity. A tool that credits money on the owner's word must not
 * be reachable by a sentence somebody else wrote. `club_cash_month`: a club
 * month the owner was paid for in cash (club-cash.ts).
 */
export const DIRECT_CALL_ONLY: ReadonlySet<string> = new Set([
  // Every door of app-doors.t27, by its own rule.
  ...(APP_DOORS_DIRECT ? APP_DOORS : []),
  'club_cash_month',
  /*
   * Presses buttons in @BotFather as the owner and changes how a farm bot
   * opens. A sentence in a client's DM must not be able to start that.
   */
  'botfather_main_app',
  /*
   * The ball board's code-work snapshot REPLACES what the board shows for
   * its repositories (ball-board.t27 SNAPSHOT_REPLACES). It is pushed from
   * the owner's machine by `tri ball push`; a sentence in somebody's message
   * must not be able to empty the board or fill it with work that is not.
   */
  'ball_work_push',
  /*
   * `autopilot_set` DECIDES WHETHER MESSAGES LEAVE WITHOUT A PRESS.
   *
   * Added the morning after the switch shipped, by its author. The tool was an
   * ordinary one, so a model turn could call it -- including a BUSINESS turn,
   * which has just read a client's message. "Включи автопилот на сутки" in a
   * client's own words, or the same sentence buried in a page the agent was
   * reading, would have flipped the switch that lets the owner's account send
   * by itself. That is the shape this list exists for: the caller must be the
   * person, not a sentence somebody else wrote.
   *
   * Nothing of the owner's breaks: the app calls it over /mcp with his own
   * signature (a direct call) and the bot's buttons write the row through the
   * bot's own module. Only the model loop loses it. `autopilot_status` stays
   * reachable -- reading whether AUTO is on changes nothing, and the agent
   * needs it to answer "is it sending by itself?".
   */
  'autopilot_set',
  /* Picking whom AUTO may write to is the same decision, one person at a time. */
  'autopilot_lead',
  /*
   * Opens the owner's Telegram session and walks up to 30 people. The CRM
   * screen calls it to draw faces; a model turn has no reason to, and a
   * sentence in a client's message must not be able to loop it.
   */
  'crm_client_avatars',
  'crm_map',
  'crm_client_timeline',
  'crm_revenue',
  /*
   * Walks the members of the owner's groups through his own session. The
   * morning post and the CRM screen ask for it; a model turn has no reason
   * to, and a client's sentence must not be able to enumerate a room.
   */
  'crm_room_people',
  /*
   * Makes topics and sends their first messages INTO a person's chat
   * (topic-tabs-tools.ts). The app and an MCP agent call it on purpose; a
   * sentence in a client's message must not be able to write into somebody's
   * chat, six messages at a time. tabs_status stays reachable: it reads.
   */
  'tabs_setup',
])

let compactWarned = false

export function toOpenAITools(
  p?: {
    id?: string
    compact?: boolean
    context?: number
  },
  /** Tools not offered on this turn (duet discovery gate). */
  deny?: ReadonlySet<string>
) {
  const chosen = toolsForProvider(p, TOOLS).filter(
    t =>
      !deny?.has(t.name) &&
      !DIRECT_CALL_ONLY.has(t.name) &&
      // From the t27 home a turn sees only T27_TURN_TOOLS (t27-tools.ts).
      (homeOf(t.name) !== H_T27 || T27_TURN_TOOLS.has(t.name))
  )
  if (p?.compact && !compactWarned) {
    compactWarned = true
    console.warn(
      `[agent] small context on ${p.id ?? 'provider'} (${p.context ?? '?'} tokens): ` +
        `${chosen.length} tools shown instead of ${TOOLS.length}`
    )
  }
  return chosen.map(t => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }))
}

/** Формат MCP tools/list. */
export function toMcpTools() {
  return TOOLS.map(t => ({
    name: t.name,
    description: t.description,
    inputSchema: t.parameters,
  }))
}
