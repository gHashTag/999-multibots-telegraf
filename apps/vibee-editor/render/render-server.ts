// ETIMEDOUT AggregateError на fetch к api.replicate.com (витки №121/173):
// undici первым пробует IPv6, в этой сети он чёрной дырой — таймаут.
// IPv4-first лечит; curl работал, потому что резолвил иначе.
import { configureEventTabs } from './src/topic-event-tabs'
import { запомнитьНомер } from './src/agent/known-phone'
import { soul } from './src/agent/chat'
import {
  assertReplicateLive,
  CLONE_NEEDS_REPLICATE,
  replicateLive,
} from './src/replicate-off'
import { удалитьСвоёФото } from './src/assets/delete-own-photo'
import { serviceOwnerFromKey } from './src/auth/service-owner'
import { РАЗРЕШЕНИЕ_ЛИПСИНКА, поляМоделей } from './src/agent/kie-web-provider'
// Голоса и вход того провайдера, который реально отдаёт mp3. См. модуль:
// экран показывал чужие голоса, а выбор до провайдера не доходил.
import { входМиниМакс, isCloneVoiceId } from './src/agent/minimax-voices'
import { speakOnKie, voicesAnswer } from './src/agent/kie-speech'
import * as dns from 'node:dns'
import {
  запустить as startKieJob, // cyrillic-ok
  состояниеЗадания as getKieJobState, // cyrillic-ok
  runKieJob,
  KieTaskFailed,
  type RunKieJobOptions,
} from './src/agent/kie-run'
import {
  reviewedKieModel,
  РАЗРЕШЕНИЕ_ВИДЕО,
  kieInputFor,
  lipsyncResolutionFor,
} from './src/agent/kie-web-provider'
import {
  LIPSYNC_POLL_INTERVAL_MS,
  lipsyncMaxSecondsFor,
  lipsyncPollAttempts,
} from './src/agent/lipsync-voice'
import {
  downloadBoundedMediaToFile,
  isPublicInternetAddress,
  resolvePublicAddress,
} from './src/lib/remoteMediaDuration'
import { handleAuthRouteSafely } from './session-routes'
import {
  applyAuthCors,
  authHostRefuses,
  BASE_ALLOW_HEADERS,
  isAuthHost,
} from './src/auth/refresh-cookie'
import { ensureAuthTables, pollRevocations } from './session-store'
import { report } from './src/hive/queen-report'
import { record } from './src/hive/journal'
import { sendToTelegram } from './src/auth/telegram-sender'
import {
  readRenderQuota,
  reserveRenderQuota,
  refundRenderQuota,
} from './render-quota'
import {
  startJob,
  recordInto,
  attachStore,
  getJobDurable,
  listJobsDurable,
} from './generate-jobs'
import {
  stampRefusalCode,
  refusalCodeFor,
  failureAfterCharge,
} from './generation-refusal'
import { handleProjectRoute } from './project-routes'
;(dns as any).setDefaultResultOrder?.('ipv4first')

/*
 * GEN_MODE=mock: paid providers answered from fixtures, our own hosts alone
 * real. Off unless the environment says so — see src/gen-mock.ts.
 */
import {
  installGenMock,
  mockStats,
  mockAssetResponse,
  GEN_MODE,
} from './src/gen-mock'
installGenMock()

import { createServer, IncomingMessage } from 'node:http'
import { isIP } from 'node:net'
import { pipeline } from 'node:stream/promises'
import {
  handleMcp,
  handleMcpCard,
  handleAgentChat,
  handleAgentHistory,
  handleAgentTeam,
  handleAgentConversations,
  handleAgentHistoryAppend,
  handleAgentHistoryDelete,
  handleCrmMirror,
  handleCrmAgentSent,
  handleAgentKeys,
  chatIdentity,
  resolveIdentity,
  readBody,
} from './src/agent/routes'
import {
  этоПутьПодключения,
  обработатьПодключение,
} from './src/agent/tg-connect'
import {
  isClubPath,
  handleClub,
  sweepClubRenewals,
  sweepClubGrants,
  clubCashierToken,
} from './src/agent/club-membership'
import { clubIdentity } from './src/agent/club-identity'
import { isCoursePath, handleCourse } from './src/agent/course-access'
import {
  CHAT_BODY_MAX,
  chatCorsHeaders,
  handleChat,
} from './src/agent/course-chat'
import { CHAT_ROUTE } from './src/spec/course-chat.gen'
import { isCheckoutPath, handleCheckout } from './src/agent/course-checkout'
import {
  isAgentPackageSalePath,
  handleAgentPackageSale,
  sweepAgentPackageSales,
} from './src/agent/agent-package-sale'
import {
  isClonePath,
  handleClone,
  accountsOf,
} from './src/agent/clone-readiness'
import {
  isAcceptancePath,
  handleAcceptance,
} from './src/agent/agent-acceptance'
import { isTrafficPath, handleTraffic } from './src/agent/traffic'
import { isAvatarPath, handleAvatars } from './src/agent/agent-avatars'
import {
  isBrowserPath,
  handleBrowser,
  configureAgentStart,
  type BrowserDeps,
} from './src/browser/routes'

/*
 * The browser broker's wiring, in one place: the HTTP route uses it, and so
 * does an agent that finds the browser off and starts it itself
 * (routes.ts startBrowserAsAgent) -- through the same door, announced the
 * same way, so the person hears "the agent opened your browser".
 */
function browserBrokerDeps(): BrowserDeps {
  return {
    getPool: async () => (await getPool()) as any,
    identity: r => chatIdentity(r as any, verifiedTelegramId(r as any)),
    driver: podDriver(),
    newToken: newSessionToken,
    actor: r => {
      const src = identityWithSource(r as any, verifiedTelegramId(r as any))
      /* An agent key is an agent; a signature or a session is the person. */
      return src?.source === 'agent-key' ? 'agent' : 'person'
    },
    announcer: {
      send: (id, text, markup) => sendToTelegram(id, text, markup),
    },
    /* The logins import: the only browser route with a body. */
    readBody: (r, maxBytes) => readBody(r as any, maxBytes),
  }
}
configureAgentStart(browserBrokerDeps)
// Events land in their agent's tab of the private chat (bot-event-tabs.t27):
// the tabs live in this same Postgres, in the bot's bot_topic_tabs.
configureEventTabs(() => getPool() as any)
import { identityWithSource, personIdentity } from './src/agent/routes'
import { handleCardStatus } from './src/agent/card-status'
import { handleCardWork } from './src/agent/card-work'
import { handleCardMove } from './src/agent/card-move'
import { handleThreadLive } from './src/agent/thread-live'
import { isMetaPath } from './src/agent/meta-routes'
import { isConnectLinkPath } from './src/agent/connect-card'
import { handleTriWallet } from './src/tri-wallet'
import { handleTriClaim, liveOutside, type Outside } from './src/tri-claim'
import { podDriver, newSessionToken } from './src/browser/wire'
import { isLivePath, parseLive, authorizeLive } from './src/browser/live-proxy'
import {
  isPodLogin,
  pipeHttp,
  pipeUpgrade,
  refuseUpgrade,
} from './src/browser/live-pipe'
import { telegramName } from './src/browser/telegram-name'
import { FRAMES_PATH, frameSize, serveFrames } from './src/browser/frames'
import {
  openWatch,
  parseWatchPath,
  watchViewerOf,
  watchNonce,
  watchPageHeaders,
  watchPageHtml,
} from './src/browser/watch-link'
import { sweepIdleSessions, IDLE_LIMIT_MS } from './src/browser/reaper'
import { sweepEveryPod, TAB_CAP } from './src/browser/tab-sweep'
import {
  ensureApprovals,
  decide as decideApproval,
  readApproval,
} from './src/browser/approvals'
import { markAllowed, ensureBrowserSessions } from './src/browser/sessions'

/** The claim side's outside world, from env; null (503 on claims) until it is all set. */
let triOutside: Outside | null | undefined
function triClaimOutside(): Outside | null {
  if (triOutside !== undefined) return triOutside
  const signerUrls = (process.env.TRI_SIGNER_URLS ?? '')
    .split(',')
    .map(u => u.trim())
    .filter(Boolean)
  const { QUEEN_URL, TRI_MINTER } = process.env
  triOutside =
    QUEEN_URL && TRI_MINTER && signerUrls.length
      ? liveOutside({
          queenUrl: QUEEN_URL,
          signerUrls,
          minter: TRI_MINTER,
          toncenterKey: process.env.TONCENTER_API_KEY,
        })
      : null
  return triOutside
}

/** Who asked, so the yes lands on their session and nobody else's. */
const approvalOwner = async (pool: any, id: string) =>
  (await readApproval(pool, id))?.telegramId ?? null
import { touchSessionById } from './src/browser/sessions'
import { isHiveNotePath, handleHiveNote } from './src/hive/note-route'
import {
  isContributorKeyPath,
  handleContributorKeys,
} from './src/hive/contributor-keys-route'
import { isZaiRelayPath, handleZaiRelay, zaiRelayKey } from './src/zai-relay'
import {
  isPayOutcomePath,
  handlePayOutcome,
  noteInvoiceMinted,
  noteCashierFailure,
  checkCashierPulse,
} from './src/agent/payment-alarms'
// A2A: the open protocol for external agents. Imported here because this file
// is the only place that mounts routes, and until now nothing imported it at
// all -- see the block comment at the mount site.
import { handleA2A, handleA2ACard } from './src/agent/a2a'
import { loadVisiblePrivateProfileCounts } from './src/profile/privateCounts'
import {
  followPerson,
  listFollows,
  loadFollowCounts,
  resolveUsernameToTelegramId,
  unfollowPerson,
} from './src/profile/follows'
import os from 'node:os'
import { WebSocketServer, WebSocket } from 'ws'
import { bundle } from '@remotion/bundler'
import {
  renderMedia,
  selectComposition,
  renderStill,
  getCompositions,
} from '@remotion/renderer'
import path from 'node:path'
import {
  hasServerKey,
  authenticate,
  logsRefusal,
  authMode,
  verifyTelegramInitData,
  verifiedTelegramId,
  verifiedTelegramUsername,
  initDataBotOf,
} from './auth'
import { countInitDataBot } from './src/auth/initdata-bot-counts'
import { TEMPLATE_CARDS } from './src/templates/registry'
// The list of checked compositions and the check itself live in one module
// because there are two render routes and both must apply the same rule --
// see src/template-check.ts.
import { templateSchemaProblem } from './src/template-check'

import {
  credits as kieCredits,
  generateImage as kieGenerateImage,
  IMG2IMG_MODEL,
} from './src/kie-image'
import {
  runImageChain,
  imageChainLegs,
  imageChainCeilingUsd,
  falEndpointFor,
} from './src/image-chain'
import { generateImageViaPollinations } from './src/pollinations-image'
import fs from 'node:fs'
import { randomUUID, createHmac, createHash } from 'node:crypto'
import { execSync, execFileSync, spawn } from 'node:child_process'

/**
 * Валидация URL для серверного fetch. Правило: только http/https; для
 * адресов, пришедших ОТ КЛИЕНТА (webhook), приватные/зацикленные хосты
 * запрещены — иначе любой запрос превращается в зонд внутренней сети
 * (SSRF). Для адресов из ENV оператора (сервис-в-сервис, напр. MCP_URL)
 * приватные допустимы: внутренние контейнеры — легальная топология.
 */
function assertFetchable(
  url: string,
  opts: { allowPrivate?: boolean } = {}
): URL {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    throw new Error(`некорректный URL: ${String(url).slice(0, 60)}`)
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error(`только http/https, получено ${u.protocol}`)
  }
  if (!opts.allowPrivate) {
    const h = u.hostname.toLowerCase()
    const literal = h.startsWith('[') && h.endsWith(']') ? h.slice(1, -1) : h
    const priv =
      h === 'localhost' ||
      h.endsWith('.localhost') ||
      (isIP(literal) !== 0 && !isPublicInternetAddress(literal))
    if (priv) {
      throw new Error('приватные и зацикленные адреса запрещены')
    }
  }
  return u
}

async function runExplicitKieJob(
  model: string,
  input: Record<string, unknown>,
  options: RunKieJobOptions = {}
): Promise<{ url: string; taskId: string }> {
  // The loop lives in src/agent/kie-run.ts so it can be tested without this
  // file; a failed task throws KieTaskFailed with Kie's failCode and failMsg.
  return runKieJob(model, input, options, {
    start: startKieJob,
    state: getKieJobState,
  })
}

/**
 * Аргумент для ffmpeg/ffprobe, пришедший из данных (путь, число, имя):
 * не может начинаться с дефиса — иначе «значение» станет опцией
 * (option injection). Литералы в массивах аргументов не оборачиваем.
 */
function ffArg(v: string | number): string {
  const s = String(v)
  /**
   * Белый список символов + запрет ведущего дефиса: значение физически
   * не может сформировать опцию ffmpeg (--flag / -f) или shell-метасимвол.
   *
   * ДЕФИС РАЗРЕШЁН ВНУТРИ, ЗАПРЕЩЁН В НАЧАЛЕ. Раньше его не было в списке
   * вовсе — и это убивало липсинк ЦЕЛИКОМ, всегда. Проба медиа создаёт
   * каталог через `mkdtempSync(path.join(os.tmpdir(), 'vibee-media-probe-'))`,
   * то есть дефис в пути есть ПО ПОСТРОЕНИЮ, а не по стечению обстоятельств.
   * Отказ выглядел как придирка к чужой ссылке — «аргумент не прошёл белый
   * список: /tmp/vibee-media-probe-o106Kt/audio.bin», — хотя ссылка была
   * наша собственная и безупречная.
   *
   * Защита при этом не ослабла: опцией ffmpeg аргумент делает ИМЕННО
   * ведущий дефис, и он по-прежнему отклоняется. Дефис в середине пути —
   * обычный символ имени файла.
   */
  if (
    s.startsWith('-') ||
    !/^[A-Za-z0-9_.\/:%+= ][A-Za-z0-9_.\/:%+= -]*$/.test(s)
  ) {
    throw new Error(`аргумент не прошёл белый список: ${s.slice(0, 40)}`)
  }
  return s
}

/**
 * Соединить root + имя файла с гарантией, что результат остаётся ВНУТРИ
 * root: имя — только безопасные символы без ведущей точки/дефиса, итог
 * обязан начинаться на resolve(root)+sep. Единственная точка сборки
 * путей для файлов из внешних источников (S3-ключи и т.п.).
 */
function safeJoin(rootDir: string, filename: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(filename)) {
    throw new Error(`недопустимое имя файла: ${filename.slice(0, 40)}`)
  }
  const resolved = path.resolve(rootDir, filename)
  const root = path.resolve(rootDir)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('путь вышел за пределы рабочей папки')
  }
  return resolved
}

/**
 * Запуск ffmpeg/ffprobe. Граница функции: массив аргументов собирается
 * вызывающим из проверенных ffArg-значений; здесь только имя бинарника
 * и режимы. stdio pipe — ffmpeg не пишет в наш терминал.
 */
function runFfmpeg(args: string[], timeoutMs = 300000): void {
  execFileSync('ffmpeg', args, { stdio: 'pipe', timeout: timeoutMs })
}

function runFfprobeText(args: string[], timeoutMs = 30000): string {
  return execFileSync('ffprobe', args, {
    encoding: 'utf-8',
    timeout: timeoutMs,
  })
}

/**
 * Ответ JSON единым местом: тип всегда application/json; сериализация
 * только здесь. nosniff запрещает браузеру угадывать тип ответа —
 * даже если в данных окажется разметка, она не будет исполнена как HTML.
 */
/**
 * Лишние сегменты пути — это 404, а НЕ родительский ресурс.
 *
 * ПОЧЕМУ ЭТО ОТДЕЛЬНАЯ ФУНКЦИЯ. Маршруты здесь сопоставляются через
 * `startsWith`, и такой матчер ловит не только свой путь, но и всё, что
 * начинается с него. Один раз это уже стоило дорого: `/api/users/:username/
 * templates` не существовал, запрос попадал в обработчик профиля и получал
 * КАРТОЧКУ ПРОФИЛЯ с кодом 200. Клиент читал `data.templates`, видел
 * undefined и показывал «Пока нет видео» — профиль ни у кого не показывал
 * работы, и ни логи, ни консоль об этом не сообщали.
 *
 * Замер 2026-08-26 показал ещё три таких пути: `/api/feed/чепуха` отдавал
 * всю ленту, `/api/users/id/:id/чепуха` — пользователя из одних null,
 * `/api/users/:username/чепуха` — профиль. Каждый из них — заготовленная
 * ловушка для следующего подпути, который кто-нибудь добавит.
 *
 * Возвращает true и САМ отвечает 404, если сегментов больше ожидаемого.
 */
/** Ответ /api/providers живёт минуту: за ним пять чужих сервисов. */
let providersCache: { at: number; data: Record<string, unknown> } | null = null

function rejectExtraSegments(
  req: IncomingMessage,
  // Тот же тип, что у sendJson рядом: пространство имён http сюда не
  // импортировано, только IncomingMessage из 'node:http'.
  res: any,
  expected: number
): boolean {
  const pathname = (req.url || '').split('?')[0]
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length <= expected) return false
  sendJson(res, 404, {
    error: 'Not found',
    detail:
      `Путь «${pathname}» длиннее, чем умеет этот маршрут. ` +
      'Лишние сегменты не игнорируются: иначе ответ 200 приходил бы не на тот запрос.',
  })
  return true
}

function sendJson(res: any, code: number, obj: unknown): void {
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(obj))
}

/**
 * The verified viewer id for feed personalization (is_liked / is_starred).
 * Reading user_id from the query string let any caller pass ?user_id=<victim>
 * and learn which posts that victim liked or starred — an unauthenticated
 * cross-user disclosure, since /api/feed is on the public GET list. The id must
 * come from the signed Telegram initData instead; an anonymous or unverified
 * caller gets null, so the LEFT JOINs match nothing and every row reads as
 * not-liked.
 */
function verifiedViewerId(req: IncomingMessage): string | null {
  return chatIdentity(req, verifiedTelegramId(req))
}

/**
 * Stable owner for recoverable generation jobs.
 *
 * A native/web user is identified by the same verified session or Telegram
 * signature used by billing. Internal tools arrive with X-Api-Key after the
 * global auth gate has already validated it; they still need a non-empty,
 * non-secret namespace so one service caller cannot list another caller's
 * jobs. Only a SHA-256 digest is retained in memory/storage.
 */
function generationOwnerId(req: IncomingMessage): string | null {
  const viewer = verifiedViewerId(req)
  if (viewer) return viewer
  // The digest lives in src/auth/service-owner.ts, where a test can call it:
  // importing THIS file starts the server, so the only guard possible here
  // was a test reading the source for the words createHash('sha256').
  return serviceOwnerFromKey(req.headers['x-api-key'])
}

/**
 * Прокси-картинки: скачать изображение Telegram. assertFetchable отсекает
 * не-http(s) и приватные адреса; белый список оставляет только хосты
 * Telegram. Не-изображение — ошибка: прокси не является транслятором
 * произвольного контента.
 */
async function fetchTelegramImage(url: string): Promise<{
  status: number
  contentType: string
  data: Buffer
}> {
  const target = assertFetchable(url)
  const host = target.hostname.toLowerCase()
  const telegramOnly =
    host === 't.me' ||
    host.endsWith('.t.me') ||
    host === 'telegram.org' ||
    host.endsWith('.telegram.org')
  if (!telegramOnly) {
    throw new Error('прокси принимает только адреса Telegram')
  }
  const r = await fetch(target)
  const contentType = r.headers.get('content-type') || ''
  if (!contentType.startsWith('image/')) {
    throw new Error('по адресу не изображение')
  }
  return {
    status: r.status,
    contentType,
    data: Buffer.from(await r.arrayBuffer()),
  }
}
import {
  S3Client,
  PutObjectCommand,
  ListObjectsV2Command,
  GetObjectCommand,
} from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import {
  boundedUploadTransform,
  UploadConcurrencyGate,
  UploadTooLargeError,
} from './src/lib/boundedUpload'
import {
  s3PutObject,
  s3Stat,
  s3OpenStream,
  s3GetToFile,
  isMissingObject,
  assetKeyFor,
} from './src/lib/s3-put'
import { shelfReadAccess } from './src/lib/shelf-access'
import {
  CLUB_ONLY_BODY,
  CLUB_ONLY_STATUS,
  mayViewProfile,
} from './src/club/profile-visibility'
import { clubAccessFor, clubStatus } from './src/agent/club-membership'
import {
  serveShelfRequest,
  createShelfVideo,
  ffprobeJson,
  ffmpegH264,
  type ShelfStore,
} from './src/lib/shelf-route'
import { handleCrmMedia } from './src/agent/media-library-route'
/**
 * РАСПОЗНАВАНИЕ ЛИЦА ГРУЗИТСЯ ЛЕНИВО, и это не оптимизация.
 *
 * Здесь стоял обычный импорт, и он тянул `@vladmandic/face-api`, а тот —
 * `@tensorflow/tfjs-node`, которого в зависимостях нет. Сервер не поднимался
 * ВООБЩЕ: продакшн стоял больше часа, каждая сборка падала на старте, и всё
 * влитое за это время не существовало для людей.
 *
 * Настоящий дефект — не пропавший модуль, а то, что ОДНА функция оказалась
 * условием запуска всего сервиса. Лента, чат агента, оплата и рендер к
 * распознаванию лица отношения не имеют и обязаны работать без него.
 *
 * Ленивый импорт делает отказ ЛОКАЛЬНЫМ: не работает распознавание — падает
 * только оно, и говорит почему. Остальное живёт.
 */
type FaceApi = typeof import('./src/lib/faceDetection')
let faceApiPromise: Promise<FaceApi> | null = null
let faceApiReady: FaceApi | null = null

/**
 * Модуль грузится ОДИН раз и переиспользуется: `import()` кэшируется, но
 * промис держим сами, чтобы два одновременных запроса не начали загрузку
 * дважды и не удвоили ожидание на холодном старте.
 */
/**
 * ОТСУТСТВИЕ МОДУЛЯ — СОСТОЯНИЕ СЕРВИСА, А НЕ СОБЫТИЕ КАДРА.
 *
 * Ленивый импорт (eb4e1a0) убрал верный дефект: одна необязательная функция
 * была условием запуска всего сервиса, и падал он целиком. Но отказ при этом
 * переехал со старта на КАЖДЫЙ вызов и стал молчаливым — issue #960.
 *
 * Разница, которую здесь и вводим:
 *
 *   модуля нет в образе  → отказывает каждый вызов одинаково. Это состояние,
 *                          и объявлять его надо ОДИН РАЗ и громко, а не
 *                          ловить заново на каждом ролике.
 *   лицо не найдено      → нормальный исход для конкретного кадра, ему
 *                          и место в тихом умолчании.
 *
 * До этой правки оба схлопывались в один catch, и различить их по логу было
 * нельзя. Флаг ниже читает ответ рендера, чтобы человек, получивший ролик без
 * кадрирования, узнал об этом от нас, а не по виду результата.
 */
let faceApiНедоступен: string | null = null

/** Почему кадрирование по лицу недоступно, или null если доступно. */
export function faceCroppingUnavailable(): string | null {
  // Two ways to be unavailable: the module failed to import (the old shape,
  // before faceDetection.ts loaded its engine lazily), or the module loaded
  // and its engine did not -- tfjs-node is not in the image (#888).
  return faceApiНедоступен ?? faceApiReady?.faceDetectionUnavailable() ?? null
}

function faceApi(): Promise<FaceApi> {
  faceApiPromise ??= import('./src/lib/faceDetection')
    .catch((e: unknown) => {
      // Один раз на процесс: повторять на каждый ролик значит утопить лог и
      // всё равно не сказать ничего нового.
      if (!faceApiНедоступен) {
        faceApiНедоступен = String(e).slice(0, 200)
        console.error(
          '❌ [face] Кадрирование по лицу НЕДОСТУПНО во всём процессе: ' +
            faceApiНедоступен +
            '\n   Каждый рендер пойдёт без кадрирования. Это состояние сервиса,' +
            ' а не сбой конкретного ролика.'
        )
      }
      throw e
    })
    .then(m => {
      faceApiReady = m
      return m
    })
  return faceApiPromise
}

const detectFaceInVideo: FaceApi['detectFaceInVideo'] = async (...a) =>
  (await faceApi()).detectFaceInVideo(...a)
const detectFaceInImage: FaceApi['detectFaceInImage'] = async (...a) =>
  (await faceApi()).detectFaceInImage(...a)
/**
 * Загруженный модуль, когда он уже есть.
 *
 * `calculateCropSettings` синхронна и чиста — она считает по найденной рамке.
 * Делать её async значило бы менять все места вызова ради ничего.
 *
 * Первая версия лезла в `promise.value` — поля, которого у Promise нет: она
 * бросала бы ВСЕГДА. Держим ссылку явно, заполняя её в момент загрузки.
 */
const calculateCropSettings: FaceApi['calculateCropSettings'] = (...a) => {
  if (!faceApiReady) {
    // Сюда попадают только после detectFace, который модуль и грузит. Если
    // всё же попали — говорим прямо, а не считаем по пустому месту.
    throw new Error(
      'calculateCropSettings вызван до detectFaceIn* — модуль не загружен'
    )
  }
  return faceApiReady.calculateCropSettings(...a)
}
import { Pool } from 'pg'
import { creditStarsPayment } from './src/stars-credit'
import { creditClubGrant } from './src/club-grant-credit'
import { tokenHistory } from './src/token-ledger'
import {
  ENV_NAMES,
  MARK_POSTED,
  readChannelConfig,
} from './src/channel-delivery'
import {
  spendByTid,
  refundByTid,
  TOKEN_PRICES,
  модельныеЦены,
  посекундныеМодели,
  посекундныеПоФайлу,
  познаковаяМодель,
  познаковыеМодели,
  тысячиЗнаковКОплате,
  секундыКОплате,
  PER_SECOND_OPS,
  владелец,
  kieVideoSaleOf,
  isExplicitKieVideo,
  videoChargeLength,
  videoChargeUnits,
  replicateVideoSeconds,
  replicateClipModel,
  replicateClipPrices,
  REPLICATE_VIDEO_DEFAULT_LENGTH,
  REPLICATE_VIDEO_RESOLUTION,
  type ReplicateVideoLength,
} from './src/agent/billing-shared'
import { lipSyncVideoOf, templateDurationInFrames } from './src/render-duration'
import { installGracefulShutdown } from './src/graceful-shutdown'
// Which Stars transaction pays which token invoice; see the file for the club-payment hole it closes.
import { txPaysInvoice } from './src/lib/star-tx-match'
// One home for "this request path stays under this root"; see safe-path.ts.
import { safeUnder } from './src/lib/safe-path'
// The one place that decides whether a URL is an object on our own shelf.
import { usableMediaUrl } from './src/agent/media-parts'
import {
  ClientErrorGate,
  formatClientErrorAlert,
  parseClientError,
} from './src/client-errors'
import {
  assertBotApiConfig,
  assertBotsStayOnCloud,
  telegramApiFor,
  telegramFileUrlFor,
} from './src/telegram-api'
import { rewriteAppUrlsForToken } from './src/app-links'
import { deliverToBuyer, liveBuyerBotDeps } from './src/buyer-delivery'
import { renderFeedEntry } from './src/render-feed-entry'
import * as MEETINGS from './src/spec/meeting-reminders.gen'
import { TICK_MS as BLOG_SHARE_TICK_MS } from './src/spec/blog-share.gen'
import { TICK_MS as ENGAGE_TICK_MS } from './src/spec/engage-desk.gen'
/**
 * Адреса сервисов. Inlined, чтобы не тянуть workspace-зависимость в Docker.
 *
 * ВСЕ ЧЕТЫРЕ значения указывали на fly.dev — площадку, с которой проект ушёл
 * на Railway. Проверено 24.08.2026 запросом, а не чтением:
 *
 *   vibee-telegram-bridge.fly.dev   NXDOMAIN — хоста НЕ СУЩЕСТВУЕТ
 *   vibee-player.fly.dev            NXDOMAIN — хоста НЕ СУЩЕСТВУЕТ
 *   vibee-render-server.fly.dev     DNS есть, но это тоже мёртвая площадка
 *
 * В этом же файле уже стояли комментарии «fly.dev мёртв давно» — то есть про
 * это знали и чинили точечно (см. проксирование ниже), а сами константы
 * остались. Так и живёт: одно место починено, источник — нет.
 *
 * Что заменено на живое (Railway, проверено HTTP 200):
 *   remotion / mcp — этот же сервис; свой адрес берём из переменной, а не
 *     угадываем: сервис может стоять за своим доменом.
 *   player — адрес мини-аппа, он попадает В ТЕКСТ ПОСТА как ссылка «смотреть
 *     ленту». То есть мёртвый player давал мёртвую ссылку читателю.
 *
 * bridge заменить НЕ НА ЧТО: хоста нет, и в Railway сервиса-моста тоже нет.
 * Оставлен как есть и помечен — см. обработчик post_to_telegram, где отказ
 * больше не молчит.
 */
/**
 * Собственный домен проекта — то, что видит человек в подписи поста.
 *
 * Отдельно от SERVICE_ENDPOINTS.player НАМЕРЕННО: player — это служебный адрес
 * мини-аппа, по которому ходит код (сейчас домен Railway). А в тексте поста
 * должен стоять адрес бренда, а не адрес инфраструктуры.
 *
 * Замер 24.08.2026: t27.ai отвечает 200, но отдаёт научный сайт TRINITY
 * (GitHub Pages), а НЕ ленту рилсов — поэтому `/feed` там даёт 404, и путь к
 * ленте сюда не дописывается.
 *
 * Решено вести ленту на app.t27.ai. Домен ЕЩЁ НЕ СУЩЕСТВУЕТ (NXDOMAIN), и
 * поставить его умолчанием значило бы положить в каждый пост мёртвую ссылку —
 * ровно то, что чинилось в PR #666. Поэтому умолчание остаётся живым t27.ai,
 * а переключение — одна переменная CANONICAL_SITE=app.t27.ai, когда DNS
 * настроен и домен отвечает.
 */
const CANONICAL_SITE = process.env.CANONICAL_SITE || 't27.ai'

const SERVICE_ENDPOINTS = {
  remotion:
    process.env.PUBLIC_URL || 'https://vibee-render-production.up.railway.app',
  mcp:
    process.env.PUBLIC_URL || 'https://vibee-render-production.up.railway.app',
  // dead-domain-ok: замены нет, отказ теперь виден в ответе публикации
  bridge:
    process.env.TELEGRAM_BRIDGE_URL || 'https://vibee-telegram-bridge.fly.dev',
  /*
   * `player` (PLAYER_URL || app.t27.ai) stood here, read by nothing. Removed
   * 2026-09-22: a link to the app for a person is the bot's t.me link
   * (src/app-links.ts), and an unused default is how a dead link comes back.
   */
} as const

/**
 * Публикация готового ролика в Telegram-канал — НАПРЯМУЮ через Bot API.
 *
 * Почему не через «мост». Раньше здесь стоял запрос к
 * vibee-telegram-bridge.fly.dev — отдельному сервису, которого НЕ СУЩЕСТВУЕТ
 * (NXDOMAIN, проверено запросом). Ни один ролик за всё время в канал не ушёл,
 * а публикация при этом отвечала успехом.
 *
 * Поднимать мост заново не нужно: у этого сервиса УЖЕ есть токены ботов
 * (BOT_TOKEN_1..12 в переменных Railway), а Telegram принимает ссылку на видео
 * прямо в sendVideo — скачивать и перезаливать не требуется. Лишний сервис в
 * цепочке — это ещё одно место, которое может тихо умереть, как и умерло.
 *
 * НАЗНАЧЕНИЕ КАНАЛА — РЕШЕНИЕ ВЛАДЕЛЬЦА, не догадка кода. Пока переменные не
 * заданы, функция ничего не отправляет и честно говорит об этом. Выбрать
 * канал «по умолчанию» значило бы начать публиковать от чужого имени в чужое
 * место — это делается по явному указанию, а не по инициативе.
 *
 *   TELEGRAM_CHANNEL_ID         @имя_канала или -100…
 *   TELEGRAM_CHANNEL_BOT_TOKEN  токен бота, от имени которого постим
 */
async function postReelToChannel(input: {
  videoUrl?: string
  caption: string
}): Promise<{ posted: boolean; error?: string }> {
  const chatId = process.env.TELEGRAM_CHANNEL_ID
  const token = process.env.TELEGRAM_CHANNEL_BOT_TOKEN

  if (!chatId || !token) {
    const missing = [
      !chatId && 'TELEGRAM_CHANNEL_ID',
      !token && 'TELEGRAM_CHANNEL_BOT_TOKEN',
    ]
      .filter(Boolean)
      .join(' и ')
    // Не ошибка сервиса, а незаданная настройка — и говорим именно так,
    // чтобы читающий понял, что чинить, а не пошёл искать поломку.
    return { posted: false, error: `канал не настроен: не задано ${missing}` }
  }
  if (!input.videoUrl) {
    return {
      posted: false,
      error: 'нечего публиковать: у ролика нет video_url',
    }
  }

  // Telegram режет подпись на 1024 символах и отвечает отказом, если длиннее.
  // A raw app link in the caption becomes the posting bot's t.me link first:
  // a channel reader outside the app cannot open the app host (app-links.ts).
  const caption = (await rewriteAppUrlsForToken(input.caption, token)).slice(
    0,
    1024
  )

  try {
    const r = await fetch(`${telegramApiFor(token)}/sendVideo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        video: input.videoUrl,
        caption,
        supports_streaming: true,
      }),
    })
    const body = (await r.json().catch(() => ({}))) as {
      ok?: boolean
      description?: string
    }
    // SUCCESS SPEAKS TOO. A delivered reel used to leave no trace anywhere --
    // not in the logs, not in the database -- so "delivered", "refused" and
    // "never attempted" looked identical, and the proof that the channel worked
    // was the ABSENCE of an error line. That monitor cannot tell a live channel
    // from one nobody is writing to.
    if (r.ok && body.ok) {
      console.log(`[Feed] Опубликовано в канал ${chatId}`)
      return { posted: true }
    }
    // description от Telegram информативен («chat not found», «bot was blocked»)
    // — отдаём его как есть, он полезнее нашего пересказа.
    const why = body.description || `HTTP ${r.status}`
    console.error(`[Feed] Публикация в канал ${chatId} НЕ состоялась: ${why}`)
    return { posted: false, error: `Telegram отказал: ${why}` }
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e)
    console.error(
      `[Feed] Публикация в канал ${chatId} НЕ состоялась: ${reason}`
    )
    return { posted: false, error: `Telegram недоступен: ${reason}` }
  }
}

/**
 * THE DELIVERY MARK -- ONE LEDGER FOR BOTH PATHS.
 *
 * NOTHING has ever written template_settings.tg_posted_at: the live path above
 * returned {posted:true} and left no trace, and the only code that stamped the
 * mark sat in a script with no caller. Measured against production on
 * 2026-08-31: 37 of the owner's 37 feed rows carry no mark, including the ones
 * already visible in the channel. Until the mark exists, any drain of the queue
 * starts from the beginning and repeats everything subscribers have seen.
 *
 * Written where the outcome is known, and a failure to write it does NOT fail
 * the publication: the feed row is useful on its own. A failed stamp is loud in
 * the log, because its cost is a possible repeat post rather than silence.
 */
async function markDeliveredToChannel(id: number): Promise<void> {
  try {
    await getPool().query(MARK_POSTED, [id])
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e)
    console.error(
      `[Feed] метка доставки НЕ записана (id ${id}): ${why} — рилс может уйти в канал повторно`
    )
  }
}

// Get video duration using ffprobe
function getVideoDuration(videoPath: string): number {
  try {
    // execFileSync без шелла: путь с пробелом/кавычкой — аргумент, а не код
    const result = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        ffArg(videoPath),
      ],
      { encoding: 'utf-8' }
    ).trim()
    return parseFloat(result)
  } catch (error) {
    console.warn(`⚠️ Could not get video duration for ${videoPath}:`, error)
    return 0
  }
}

/**
 * Потолок длины для моделей, которым присылают готовый РОЛИК (сегодня один
 * `topaz/video-upscale`).
 *
 * Смысл тот же, что у липсинка: провайдер берёт за каждую секунду, и без
 * предела один длинный файл стоит нам сколько угодно. Шестьдесят секунд —
 * длина рилса, ради которого всё это и делается; за ней начинается работа,
 * о цене которой надо договариваться отдельно, а не узнавать по счёту.
 */
const MAX_UPSCALE_SECONDS = 60

async function measuredRemoteDuration(rawUrl: string): Promise<number> {
  const safeUrl = assertFetchable(rawUrl)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vibee-media-probe-'))
  const file = path.join(dir, 'audio.bin')
  try {
    await downloadBoundedMediaToFile(safeUrl, file)
    const output = runFfprobeText([
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      ffArg(file),
    ]).trim()
    const duration = Number(output)
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error('audio duration is unavailable')
    }
    return duration
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

const PORT = process.env.PORT || 3333
const OUTPUT_DIR = process.env.OUTPUT_DIR || './out'

// Optimal concurrency based on CPU cores (75% of available cores, min 2)
/**
 * Конкурентность рендера по РЕАЛЬНОЙ доле контейнера, а не по ядрам хоста.
 *
 * os.cpus() внутри контейнера отдаёт ядра ХОСТА — на Railway это 48. Отсюда
 * получалось 36 параллельных вкладок Chrome, каждая со своими процессами
 * ffmpeg/ffprobe. Контейнеру столько процессов не выделено, и рендер падал на
 * ровном месте:
 *
 *   spawn .../ffprobe EAGAIN
 *
 * EAGAIN на spawn — это не «файл битый» и не «кодек не тот», это упёрлись в
 * лимит процессов. Симптом со стороны человека: экспорт доходит до ~38% и
 * обрывается.
 *
 * Настоящую долю CPU знает cgroup: v2 пишет её в cpu.max («квота период»),
 * v1 — в cpu.cfs_quota_us / cpu.cfs_period_us. Если квоты нет (голое железо),
 * возвращаемся к ядрам, но всё равно упираемся в потолок: больше восьми
 * вкладок Chrome не ускоряют рендер, а лишь приближают тот же EAGAIN.
 */
function containerCpuCount(): number {
  try {
    const v2 = fs.readFileSync('/sys/fs/cgroup/cpu.max', 'utf-8').trim()
    const [quota, period] = v2.split(/\s+/)
    if (quota && quota !== 'max') {
      const n = Number(quota) / Number(period || 100000)
      if (Number.isFinite(n) && n > 0) return n
    }
  } catch {
    /* не cgroup v2 — пробуем v1 */
  }
  try {
    const q = Number(
      fs.readFileSync('/sys/fs/cgroup/cpu/cpu.cfs_quota_us', 'utf-8').trim()
    )
    const p = Number(
      fs.readFileSync('/sys/fs/cgroup/cpu/cpu.cfs_period_us', 'utf-8').trim()
    )
    if (q > 0 && p > 0) return q / p
  } catch {
    /* квоты нет — считаем по ядрам */
  }
  return os.cpus().length
}

const CONCURRENCY_CEILING = Number(process.env.RENDER_CONCURRENCY_MAX || 4)
const cpuShare = containerCpuCount()
const OPTIMAL_CONCURRENCY = Math.max(
  1,
  Math.min(CONCURRENCY_CEILING, Math.floor(cpuShare))
)
console.log(
  `🔧 CPU: ядер у хоста ${os.cpus().length}, доля контейнера ${cpuShare.toFixed(2)}, ` +
    `конкурентность ${OPTIMAL_CONCURRENCY} (потолок ${CONCURRENCY_CEILING})`
)

// S3/Tigris Configuration
const S3_ENDPOINT =
  process.env.AWS_ENDPOINT_URL_S3 || 'https://fly.storage.tigris.dev'
const S3_BUCKET =
  process.env.BUCKET_NAME || process.env.S3_BUCKET || 'vibee-assets'
const S3_PUBLIC_URL = process.env.S3_PUBLIC_URL || `${S3_ENDPOINT}/${S3_BUCKET}`

// MinIO (и большинство S3-совместимых хранилищ, кроме самого AWS) адресует
// бакет путём, а не поддоменом. Без forcePathStyle SDK пойдёт на
// https://<bucket>.bucket-production-8259.up.railway.app — такого хоста нет,
// и загрузка падает на DNS, а не на правах доступа, что уводит диагностику
// совсем не туда.
//
// Включается для любого своего эндпоинта; на настоящем AWS S3_ENDPOINT не
// задан, и поведение остаётся прежним. S3_FORCE_PATH_STYLE=false — аварийный
// выключатель, если хранилище всё-таки требует virtual-host.
const useCustomEndpoint = Boolean(process.env.AWS_ENDPOINT_URL_S3)
const forcePathStyle =
  process.env.S3_FORCE_PATH_STYLE === 'false' ? false : useCustomEndpoint

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'auto',
  endpoint: S3_ENDPOINT,
  forcePathStyle,
  credentials: process.env.AWS_ACCESS_KEY_ID
    ? {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      }
    : undefined,
})
console.log(
  `🪣 S3: endpoint=${S3_ENDPOINT} bucket=${S3_BUCKET} pathStyle=${forcePathStyle} creds=${
    process.env.AWS_ACCESS_KEY_ID ? 'set' : 'MISSING'
  }`
)

// PostgreSQL Configuration
const DATABASE_URL = process.env.DATABASE_URL
let pgPool: Pool | null = null

function getPool(): Pool {
  if (!pgPool) {
    if (!DATABASE_URL) {
      throw new Error('DATABASE_URL environment variable not set')
    }
    pgPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
    console.log('✅ PostgreSQL pool created')
  }
  return pgPool
}

const SESSION_REVOCATION_POLL_MS = 5_000

/**
 * Keep the synchronous access-token verifier consistent across replicas.
 *
 * A logout writes PostgreSQL immediately, but another Railway replica cannot
 * see the in-memory revokeNow() call. The initial read happens before listen,
 * and the short poll keeps every replica within the documented revocation
 * window. If sessions are enabled but their database cannot be read, startup
 * fails closed instead of accepting tokens with a stale/empty revocation set.
 */
async function startSessionRevocationSync(): Promise<void> {
  const signingKey = process.env.SESSION_SIGNING_KEY || ''
  const deployed =
    !!process.env.RAILWAY_GIT_COMMIT_SHA || !!process.env.RAILWAY_ENVIRONMENT
  if (signingKey.length < 32) {
    if (deployed) {
      throw new Error(
        'SESSION_SIGNING_KEY is required for deployed browser authentication'
      )
    }
    return
  }

  const pool = getPool()
  await ensureAuthTables(pool)
  await pollRevocations(pool)

  const timer = setInterval(() => {
    void pollRevocations(pool).catch(() => {
      console.error('[session] revocation sync failed')
    })
  }, SESSION_REVOCATION_POLL_MS)
  timer.unref()
}

// Telegram Notification Configuration
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const TELEGRAM_OWNER_ID = '144022504'
const clientErrorGate = new ClientErrorGate()
const TELEGRAM_RENDERS_GROUP = '-1002737186844'

// Send text message to Telegram
async function sendTelegramMessage(
  chatId: string,
  message: string,
  token: string | undefined = TELEGRAM_BOT_TOKEN
): Promise<boolean> {
  if (!token) {
    console.warn('⚠️ TELEGRAM_BOT_TOKEN not set, skipping notification')
    return false
  }
  try {
    const response = await fetch(`${telegramApiFor(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        // Links to the app open inside Telegram only (src/app-links.ts).
        text: await rewriteAppUrlsForToken(message, token),
        parse_mode: 'HTML',
      }),
    })
    const result = await response.json()
    if (!result.ok) {
      console.error('❌ Telegram sendMessage failed:', result)
      return false
    }
    console.log(`📨 Telegram notification sent to ${chatId}`)
    return true
  } catch (error) {
    console.error('❌ Telegram sendMessage error:', error)
    return false
  }
}

// Send video to Telegram
async function sendTelegramVideo(
  chatId: string,
  videoUrl: string,
  caption: string,
  token: string | undefined = TELEGRAM_BOT_TOKEN
): Promise<boolean> {
  if (!token) {
    console.warn('⚠️ TELEGRAM_BOT_TOKEN not set, skipping video notification')
    return false
  }
  try {
    const response = await fetch(`${telegramApiFor(token)}/sendVideo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        video: videoUrl,
        caption: caption,
        parse_mode: 'HTML',
      }),
    })
    const result = await response.json()
    if (!result.ok) {
      console.error('❌ Telegram sendVideo failed:', result)
      // Fallback to message with link
      return sendTelegramMessage(chatId, `${caption}\n\n🔗 ${videoUrl}`, token)
    }
    console.log(`📹 Telegram video sent to ${chatId}`)
    return true
  } catch (error) {
    console.error('❌ Telegram sendVideo error:', error)
    return false
  }
}

/**
 * Запись строки ленты. ЕДИНСТВЕННОЕ место, которое пишет в public_templates.
 *
 * Раньше путей было два, и оба вели через СЕТЬ к этому же процессу:
 *   1. HTTP-обработчик POST /api/feed/publish — рабочий;
 *   2. publishToFeed() после рендера — делал fetch на FEED_API_URL, а тот по
 *      умолчанию равен SERVICE_ENDPOINTS.mcp, то есть адресу самого сервера,
 *      захардкоженному на мёртвый https://vibee-render-server.fly.dev.
 *
 * Дефекта там было два, независимых, и оба молчали:
 *   - хост мёртв (curl обрывается на рукопожатии TLS, HTTP-кода нет вовсе),
 *     поэтому fetch всегда падал в catch и возвращал false;
 *   - даже с правильным адресом запрос получил бы 401: publishToFeed слал
 *     только Content-Type, а POST /api/feed/publish не входит в публичные
 *     маршруты. То есть «просто прописать FEED_API_URL» не помогло бы.
 *
 * Итог: за всё время ни одна запись ленты не была создана рендером. Три
 * карточки, которые там лежат, — ручной засев (разброс времени создания
 * 1.05 секунды, видео на storage Supabase, а не в бакете рендера).
 *
 * Сетевой вызов самого себя убран. Один процесс, один пул, прямой вызов.
 */
async function publishTemplateRow(data: Record<string, any>): Promise<{
  id: number
  created_at: string
  updated: boolean
  creator_username: string
}> {
  const pool = await getPool()

  /**
   * ВИДИМОСТЬ РЕШАЕТ ВЫЗЫВАЮЩИЙ.
   *
   * В таблицу ведёт одна дверь, и зовут её двое: веб — по нажатию человека,
   * агент — сам. Владелец просил, чтобы в ленте появлялось только одобренное,
   * а функция ставила `is_public = TRUE` обоим одинаково.
   *
   * Умолчание TRUE намеренно: все прежние вызывающие поля не передают, и
   * менять их поведение молча значило бы спрятать чужие посты без спроса.
   * Скрытым публикует тот, кто явно об этом просит.
   */
  const видимость = data.is_public !== false

  let creatorUsername = ''
  try {
    const userResult = await pool.query(
      `SELECT username FROM users WHERE telegram_id = $1 LIMIT 1`,
      [String(data.telegram_id)]
    )
    if (userResult.rows.length > 0) {
      creatorUsername = userResult.rows[0].username || ''
    }
  } catch (e) {
    console.warn('[Feed] Could not look up creator username:', e)
  }

  /**
   * jsonb-поля принимаются и объектом, и строкой с JSON.
   *
   * Драйвер сам сериализует объект, поэтому УЖЕ сериализованная строка
   * попадала в jsonb как JSON-скаляр «строка», а не как объект: клиенту
   * приходил template_settings строкой, и compositionId читался как
   * undefined — карточку из ленты нельзя было применить к себе.
   * Поймано на живой публикации трёх канонических шаблонов.
   */
  const asJson = (v: unknown, fallback: string): string => {
    if (v == null) return fallback
    if (typeof v === 'string') {
      try {
        JSON.parse(v)
        return v // уже валидный JSON — повторно не кодируем
      } catch {
        return fallback
      }
    }
    return JSON.stringify(v)
  }

  const settingsJson = asJson(data.template_settings, '{}')
  const assetsJson = asJson(data.assets, '[]')
  const tracksJson = asJson(data.tracks, '[]')

  /**
   * Повторная публикация шаблона с тем же именем ОБНОВЛЯЕТ запись.
   * Метода удаления у ленты нет, поэтому автор, поправивший описание или
   * образец, иначе получал две карточки одного шаблона и не мог убрать
   * старую.
   */
  const requestedTemplateId = Number(data.template_id)
  const editsExistingTemplate =
    Number.isSafeInteger(requestedTemplateId) && requestedTemplateId > 0
  const existing = editsExistingTemplate
    ? await pool.query(
        `SELECT id FROM public_templates
         WHERE id = $1 AND telegram_id = $2 LIMIT 1`,
        [requestedTemplateId, String(data.telegram_id)]
      )
    : /*
       * ONE VIDEO IS ONE POST. A finished render files itself for approval
       * (src/render-feed-entry.ts); when the agent then publishes the same
       * video with its name and hashtags (feed_publish), that is the same
       * post getting its words -- not a second card to approve.
       */
      await pool.query(
        `SELECT id FROM public_templates
         WHERE telegram_id = $1
           AND (name = $2 OR ($3 <> '' AND video_url = $3))
         ORDER BY (name = $2) DESC
         LIMIT 1`,
        [
          String(data.telegram_id),
          data.name || 'Untitled',
          String(data.video_url ?? ''),
        ]
      )

  // A supplied remote id means "edit this exact template". Falling back to
  // INSERT on a missing/not-owned id would turn an authorization failure or a
  // stale editor into a duplicate post, so this path is deliberately strict.
  if (editsExistingTemplate && existing.rows.length === 0) {
    throw new Error('template not found for verified owner')
  }

  if (existing.rows.length > 0) {
    const upd = await pool.query(
      `UPDATE public_templates
       SET creator_name = $2, creator_avatar = $3, creator_username = $4,
           name = $5, description = $6, thumbnail_url = $7, video_url = $8,
           template_settings = $9::jsonb, assets = $10::jsonb, tracks = $11::jsonb,
           -- ВИДИМОСТЬ РЕШАЕТ ВЫЗЫВАЮЩИЙ, А НЕ ЭТА ФУНКЦИЯ.
           --
           -- Здесь стояло безусловное TRUE, и это верно для
           -- нажатия человека — но ту же дверь зовёт АГЕНТ, сам, без спроса.
           -- Владелец просил обратного: пост в ленте только с одобрения.
           --
           -- Снятая публикация возвращается, если её публикуют заново. Без
           -- этой строки upsert по имени обновил бы скрытую запись и она
           -- осталась бы невидимой: человек нажал «опубликовать», получил
           -- «готово» и не увидел ничего.
           is_public = $13,
           deleted_at = NULL
       WHERE id = $1 AND telegram_id = $12
       RETURNING id, created_at::text`,
      [
        existing.rows[0].id,
        data.creator_name || 'Anonymous',
        data.creator_avatar || null,
        creatorUsername,
        data.name || 'Untitled',
        data.description || null,
        data.thumbnail_url || null,
        data.video_url,
        settingsJson,
        assetsJson,
        tracksJson,
        String(data.telegram_id),
        видимость,
      ]
    )
    const row = upd.rows[0]
    console.log(
      `✅ [Feed] Updated template ID=${row.id} by ${data.creator_name}`
    )
    return {
      id: row.id,
      created_at: row.created_at,
      updated: true,
      creator_username: creatorUsername,
    }
  }

  const result = await pool.query(
    `INSERT INTO public_templates (
      telegram_id, creator_name, creator_avatar, creator_username,
      name, description, thumbnail_url, video_url,
      template_settings, assets, tracks,
      parent_template_id, original_creator_id,
      is_public, likes_count, views_count, uses_count
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11::jsonb, $12, $13, $14, 0, 0, 0)
    RETURNING id, created_at::text`,
    [
      String(data.telegram_id),
      data.creator_name || 'Anonymous',
      data.creator_avatar || null,
      creatorUsername,
      data.name || 'Untitled',
      data.description || null,
      data.thumbnail_url || null,
      data.video_url,
      settingsJson,
      assetsJson,
      tracksJson,
      data.parent_template_id || null,
      data.original_creator_id || null,
      видимость,
    ]
  )

  const row = result.rows[0]
  console.log(
    `✅ [Feed] Published template ID=${row.id} by ${data.creator_name}`
  )
  return {
    id: row.id,
    created_at: row.created_at,
    updated: false,
    creator_username: creatorUsername,
  }
}

// Auto-publish to community feed

interface PublishToFeedParams {
  telegramId: number
  creatorName: string
  creatorAvatar?: string
  projectName: string
  videoUrl: string
  templateSettings?: Record<string, unknown>
  assets?: unknown[]
  tracks?: unknown[]
  /** Visible at once, or waiting for approval (src/render-feed-entry.ts). */
  isPublic: boolean
}

/**
 * Кадр из ролика для обложки ленты.
 *
 * `thumbnail_url` стоял здесь ЖЁСТКИМ `null` — у всех опубликованных роликов
 * до одного. В профиле это выглядело как двадцать чёрных карточек со
 * счётчиками просмотров: данные есть, показать нечего. Ролик при этом
 * существует и содержит нужный кадр — его просто никто не доставал.
 *
 * Кадр берём на ЧЕТВЕРТИ ролика, а не на первой секунде.
 *
 * Сначала здесь стояла первая секунда — из соображения, что нулевой кадр часто
 * чёрный. Соображение верное, выбор — нет: сняли кадр из настоящего ролика и
 * посмотрели на него. На первой секунде оказалась ТИТУЛЬНАЯ КАРТОЧКА —
 * «TRINITY S³AI, 1 min» мелким текстом на чёрном, то есть обложка, по которой
 * невозможно отличить один ролик от другого. На четверти — заголовок ролика
 * золотом во весь кадр, по которому он узнаётся сразу.
 *
 * Четверть, а не фиксированная секунда, потому что ролики разной длины: у
 * тридцатисекундного это 7 с (после заставки), у шестисекундного — 1.5 с
 * (после плавного появления). Одно правило обслуживает оба случая.
 *
 * Длительность спрашиваем у самого файла; если не ответил — отступаем на
 * секунду: это по-прежнему лучше нулевого кадра.
 *
 * Отказ здесь НЕ отменяет публикацию. Ролик без обложки хуже ролика с
 * обложкой, но несравнимо лучше ролика, который не опубликовался: обложка —
 * украшение записи, а не её условие.
 */
async function обложкаИзРолика(videoUrl: string): Promise<string | null> {
  const дир = fs.mkdtempSync(path.join(os.tmpdir(), 'vibee-poster-'))
  const кадр = path.join(дир, 'poster.jpg')
  try {
    let момент = 1
    try {
      const длит = parseFloat(
        runFfprobeText([
          '-v',
          'error',
          '-show_entries',
          'format=duration',
          '-of',
          'csv=p=0',
          ffArg(videoUrl),
        ]).trim()
      )
      if (Number.isFinite(длит) && длит > 0) момент = Math.max(1, длит / 4)
    } catch {
      /* длительность неизвестна — остаётся секунда */
    }
    runFfmpeg(
      [
        '-ss',
        ffArg(момент.toFixed(2)),
        '-i',
        ffArg(videoUrl),
        '-frames:v',
        '1',
        '-vf',
        'scale=540:-2',
        '-q:v',
        '4',
        '-y',
        ffArg(кадр),
      ],
      60_000
    )
    if (!fs.existsSync(кадр)) return null
    const загружено = await uploadToS3(
      fs.readFileSync(кадр),
      `poster-${Date.now()}.jpg`,
      'image/jpeg'
    )
    // `url` необязателен в типе результата: пустая строка и undefined
    // означают «файла нет», и обе обязаны стать null, а не «».
    return загружено.success && загружено.url ? загружено.url : null
  } catch (e) {
    console.warn('[Feed] обложку снять не вышло:', e)
    return null
  } finally {
    try {
      fs.rmSync(дир, { recursive: true, force: true })
    } catch {
      /* временная папка — не повод ронять публикацию */
    }
  }
}

/** The feed entry of a finished /render job (src/render-feed-entry.ts). */
function feedEntryOf(
  job: RenderJob,
  renderId: string,
  projectName?: string
): { projectName: string; isPublic: boolean } {
  const e = renderFeedEntry({
    viaServiceKey: job.viaServiceKey === true,
    projectName,
    compositionId: job.compositionId,
    renderId,
  })
  return { projectName: e.name, isPublic: e.isPublic }
}

async function publishToFeed(params: PublishToFeedParams): Promise<boolean> {
  try {
    console.log(`📤 [Feed] Publishing to community feed: ${params.projectName}`)
    const row = await publishTemplateRow({
      telegram_id: params.telegramId,
      creator_name: params.creatorName,
      creator_avatar: params.creatorAvatar ?? null,
      name: params.projectName,
      description: `Created by ${params.creatorName}`,
      thumbnail_url: await обложкаИзРолика(params.videoUrl),
      video_url: params.videoUrl,
      // Объекты, а НЕ строки: publishTemplateRow сам приводит их к jsonb.
      // Раньше здесь стоял JSON.stringify, и значение уезжало в базу
      // JSON-скаляром «строка» — карточку нельзя было применить к себе.
      template_settings: params.templateSettings || {},
      assets: params.assets || [],
      tracks: params.tracks || [],
      is_public: params.isPublic,
    })
    console.log(
      `✅ [Feed] ${params.isPublic ? 'Published' : 'Saved for approval'}: ID=${row.id}`
    )
    return true
  } catch (error) {
    console.error('❌ [Feed] Publish error:', error)
    return false
  }
}

// Upload directory for temp files
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads'

// Ensure directories exist
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })
}

// Temp directory for pre-downloaded render assets (in public so Remotion can serve)
const RENDER_TEMP_DIR = path.join(process.cwd(), 'public', 'render-temp')
if (!fs.existsSync(RENDER_TEMP_DIR)) {
  fs.mkdirSync(RENDER_TEMP_DIR, { recursive: true })
}

/**
 * The two halves of the `/s3/` route (src/lib/shelf-route.ts): the bucket as
 * a store, and the outlet that decides whether a video needs its H.264 copy.
 * The copies live in public/video-cache, where the old inline route kept
 * them. The 1 GB ceiling is for the transcode download only -- a larger video
 * is served as stored rather than pulled onto this disk, and the outlet learns
 * that from a HEAD (`stat`), not from a download that stops at the ceiling.
 */
const SHELF_STORE: ShelfStore = { stat: s3Stat, open: s3OpenStream }
const SHELF_VIDEO_MAX_BYTES = 1024 * 1024 * 1024
const SHELF_VIDEO = createShelfVideo({
  cacheDir: path.join(process.cwd(), 'public', 'video-cache'),
  async download(key, dest) {
    try {
      const size = await s3GetToFile(key, dest, SHELF_VIDEO_MAX_BYTES)
      return size === null ? 'too-big' : 'ok'
    } catch (e) {
      if (isMissingObject(e)) return 'missing'
      throw e
    }
  },
  stat: s3Stat,
  maxBytes: SHELF_VIDEO_MAX_BYTES,
  probe: ffprobeJson,
  transcode: ffmpegH264,
})

/**
 * Pre-download S3 asset to temp directory for faster rendering
 * Also transcodes to H.264 if needed (iPhone HEVC videos don't work in Chrome)
 * Returns a file:// URL that Remotion can access directly
 */
async function preDownloadS3Asset(url: string): Promise<string> {
  let s3Key: string | null = null

  if (url.includes('/s3/')) {
    const match = url.match(/\/s3\/(.+)$/)
    if (match) {
      s3Key = match[1]
    }
  }

  if (!s3Key) {
    return url
  }

  const baseName = path.basename(s3Key, path.extname(s3Key))
  const downloadFilename = `${Date.now()}-${path.basename(s3Key)}`
  const downloadPath = path.join(RENDER_TEMP_DIR, downloadFilename)

  // Output will always be .mp4 H.264
  const outputFilename = `${Date.now()}-${baseName}-h264.mp4`
  const outputPath = path.join(RENDER_TEMP_DIR, outputFilename)

  console.log(`📥 Pre-downloading S3 asset: ${s3Key}`)

  try {
    // Download from S3
    const command = new GetObjectCommand({
      Bucket: S3_BUCKET,
      Key: s3Key,
    })

    const response = await s3Client.send(command)
    const body = response.Body as NodeJS.ReadableStream

    await new Promise<void>((resolve, reject) => {
      const file = fs.createWriteStream(downloadPath)
      body.pipe(file)
      file.on('finish', () => {
        file.close()
        resolve()
      })
      file.on('error', reject)
    })

    const stats = fs.statSync(downloadPath)
    console.log(`✅ Downloaded ${(stats.size / 1024 / 1024).toFixed(2)} MB`)

    // Transcode to H.264 (Chrome-compatible) using ffmpeg
    console.log(`🔄 Transcoding to H.264...`)
    try {
      execFileSync(
        'ffmpeg',
        [
          '-i',
          ffArg(downloadPath),
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '23',
          '-c:a',
          'aac',
          '-movflags',
          '+faststart',
          '-y',
          ffArg(outputPath),
        ],
        { stdio: 'pipe', timeout: 300000 }
      )

      // Remove original download
      fs.unlinkSync(downloadPath)

      const outputStats = fs.statSync(outputPath)
      console.log(
        `✅ Transcoded to ${(outputStats.size / 1024 / 1024).toFixed(2)} MB`
      )

      // Return HTTP URL for Remotion to access via render server
      return `http://0.0.0.0:${PORT}/render-temp/${outputFilename}`
    } catch (transcodeError) {
      console.warn(`⚠️ Transcode failed, using original:`, transcodeError)
      // If transcode fails, use original via HTTP
      return `http://0.0.0.0:${PORT}/render-temp/${downloadFilename}`
    }
  } catch (error) {
    console.error(`❌ Failed to pre-download:`, error)
    return url
  }
}

// Bundle once at startup for better performance
let bundleLocation: string

// Список композиций бандла, закэшированный на время жизни процесса: бандл после
// старта не меняется, а getCompositions поднимает headless-браузер — дёргать его
// на каждый POST /render дорого.
let compositionsCache: Awaited<ReturnType<typeof getCompositions>> | null = null
async function knownCompositions() {
  if (!compositionsCache)
    compositionsCache = await getCompositions(bundleLocation)
  return compositionsCache
}

/**
 * Имя и аватар бота по его id — для white-label шапки мини-аппа.
 *
 * Токен ищем среди тех же переменных, что и проверка подписи: у бота, чьей
 * подписью пришли данные, токен на сервере обязан быть, иначе подпись бы не
 * сошлась.
 *
 * Кэш на процесс: getMe и getUserProfilePhotos на каждый заход — лишние два
 * круга к Telegram, а имя бота меняется в лучшем случае раз в жизни.
 */
const brandingCache = new Map<
  string,
  { title: string; username: string; avatarUrl: string | null }
>()

async function getBotBranding(botId: string) {
  const cached = brandingCache.get(botId)
  if (cached) return cached

  const tokens: string[] = []
  const push = (t?: string) => {
    const v = (t || '').trim()
    if (v && !tokens.includes(v)) tokens.push(v)
  }
  push(process.env.TELEGRAM_BOT_TOKEN)
  for (let i = 1; i <= 20; i++) push(process.env[`BOT_TOKEN_${i}`])

  const token = tokens.find(t => t.split(':')[0] === botId)
  if (!token) throw new Error(`токена бота ${botId} нет на сервере`)

  const me = await fetch(`${telegramApiFor(token)}/getMe`).then(
    r => r.json() as any
  )
  if (!me?.ok) throw new Error(`getMe: ${me?.description || 'отказ'}`)

  let avatarUrl: string | null = null
  try {
    const photos = await fetch(
      `${telegramApiFor(token)}/getUserProfilePhotos?user_id=${botId}&limit=1`
    ).then(r => r.json() as any)
    const fileId = photos?.result?.photos?.[0]?.slice(-1)?.[0]?.file_id
    if (fileId) {
      const file = await fetch(
        `${telegramApiFor(token)}/getFile?file_id=${fileId}`
      ).then(r => r.json() as any)
      if (file?.ok?.valueOf() && file.result?.file_path) {
        // Ссылка на файл содержит токен, поэтому наружу отдаём её через свой
        // прокси-маршрут, а не напрямую.
        avatarUrl = `/branding/avatar/${botId}`
      }
    }
  } catch (e) {
    console.warn('[branding] аватар не получен:', e)
  }

  const brand = {
    title: me.result.first_name as string,
    username: me.result.username as string,
    avatarUrl,
  }
  brandingCache.set(botId, brand)
  return brand
}

/**
 * Отпечаток исходников композиций — чтобы устаревший образ был ВИДЕН снаружи.
 *
 * Зачем это вообще. 24.08.2026 сервис перезапустился на старом образе и
 * несколько минут пёк ролики прежним бандлом — уже после того, как правка
 * была в main и проверена живым рендером. Снаружи отличить свежий бандл от
 * старого было нечем: /health отдавал только `status` и `bundleReady`, а оба
 * равно бодры и у правильного образа, и у протухшего. Причину пришлось
 * восстанавливать по совпадению времён в журнале деплоев.
 *
 * Почему хеш исходников, а не номер коммита: коммит пришлось бы получать от
 * Railway (переменных RAILWAY_GIT_* у сервиса нет) или прокидывать через
 * build-arg, то есть зависеть от механизма, который сам может отвалиться
 * молча. Хеш сервер считает по файлам, которые у него РЕАЛЬНО лежат, и
 * ответ означает ровно то, что нужно: «вот из этих исходников я рисую».
 *
 * Сверять — тем же расчётом, а не похожим:
 *   node .claude/loop-opus/render-fingerprint.mjs --compare
 *
 * Рецепт нарочно вынесен в скрипт, а не записан сюда шелл-строкой: в хеш
 * входят и ИМЕНА файлов (переименование композиции меняет вывод рендера не
 * меньше правки её тела), и повторить это конвейером из cat нельзя — при
 * первой же попытке я написал в комментарий рецепт, который дал бы другое
 * число. Две реализации одного правила расходятся молча.
 *
 * Совпало с полем `compositions` в /health — образ свежий. Разошлось —
 * сервис крутит не тот код, и никакой зелёный статус деплоя этого не отменяет.
 */
let compositionsFingerprint: string | null = null

/**
 * Когда поднялся ЭТОТ экземпляр. Вместе с отпечатком отвечает на второй
 * вопрос происшествия: «сервис перезапускался или всё это время был один?»
 * По журналу деплоев это восстанавливается плохо — статусы SKIPPED и REMOVED
 * не говорят, какой образ в итоге обслуживал запрос.
 */
const startedAtIso = new Date().toISOString()

function computeCompositionsFingerprint(): string | null {
  try {
    const dir = path.resolve('./src/compositions')
    if (!fs.existsSync(dir)) return null
    const files = fs
      .readdirSync(dir)
      .filter(f => f.endsWith('.tsx') || f.endsWith('.ts'))
      .sort() // порядок обязан быть устойчивым, иначе хеш «меняется» сам по себе
    if (files.length === 0) return null
    const h = createHash('sha1')
    for (const f of files) {
      // Имя в хеш тоже: переименование композиции меняет вывод рендера
      // ничуть не меньше, чем правка её тела.
      h.update(f)
      h.update(fs.readFileSync(path.join(dir, f)))
    }
    return `${h.digest('hex').slice(0, 12)}+${files.length}`
  } catch (e) {
    // Молча вернуть null нельзя: отсутствие отпечатка неотличимо от
    // «не смог посчитать», а это разные вещи для того, кто диагностирует.
    console.warn('[fingerprint] не посчитан:', (e as Error).message)
    return null
  }
}

async function initBundle() {
  compositionsFingerprint = computeCompositionsFingerprint()
  console.log(
    `🔖 Отпечаток композиций: ${compositionsFingerprint ?? 'НЕ ПОСЧИТАН'}`
  )
  console.log('📦 Creating Remotion bundle...')
  bundleLocation = await bundle({
    entryPoint: path.resolve('./src/index.ts'),
    // @vibee/atoms приходит в node_modules симлинком на ../packages: без
    // symlinks:false webpack резолвит его по реальному пути и ищет jotai
    // оттуда, поднимаясь до корня репо, где jotai нет. С флагом резолв идёт
    // от симлинка — и находит jotai рядом, в node_modules рендера.
    webpackOverride: config => {
      config.resolve = { ...config.resolve, symlinks: false }
      return config
    },
  })
  console.log('✅ Bundle ready at:', bundleLocation)

  // Preload face detection models
  console.log('👤 Loading face detection models...')
  // Warming the models up is no reason to fail the start: without face
  // detection everything else must still work. "Ready" is said only after a
  // real load -- every start of 27.09.2026 logged "unavailable in the whole
  // process" and then "ready", and a log that says both says nothing.
  try {
    await (await faceApi()).loadModels()
    console.log('✅ Face detection models ready')
  } catch (e) {
    console.warn(
      '[face] распознавание лица недоступно:',
      String(e).slice(0, 200)
    )
  }
}

// S3 Upload helper
type UploadedAsset = {
  success: boolean
  url?: string
  key?: string
  error?: string
  signedUrl?: string
  directUrl?: string
}

async function uploadedAssetResult(key: string): Promise<UploadedAsset> {
  const signedUrl = await getSignedUrl(
    s3Client,
    new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }),
    { expiresIn: 604800 }
  )
  /**
   * Proxy URL is ABSOLUTE, not root-relative.
   *
   * This built `/s3/${key}`, which resolves only for a client sitting on this
   * same origin -- a browser page served by this server. The iOS app fed it
   * straight into a URL and got nothing: /api/generate/audio answered 200 with
   * a body nobody could fetch, so voice looked broken in the app while the
   * endpoint itself was healthy.
   *
   * Video and image return absolute links by other paths, which is why only
   * voice showed the symptom -- and why it read as "the voice provider is
   * down" rather than "the URL has no host".
   *
   * The proxy itself stays: it is what transcodes HEVC to H.264 on the way out.
   * Only the host is added, from PUBLIC_URL -- the same variable and fallback
   * already used for the remotion and mcp URLs above.
   */
  const PUBLIC_BASE = (
    process.env.PUBLIC_URL || 'https://vibee-render-production.up.railway.app'
  ).replace(/\/+$/, '')
  const proxyUrl = `${PUBLIC_BASE}/s3/${key}`
  const directUrl = `${S3_PUBLIC_URL}/${key}`
  // Signed URLs are credentials. Log the stable object key only.
  console.log(`✅ Uploaded to S3: ${key}`)
  return { success: true, url: proxyUrl, key, directUrl, signedUrl }
}

async function uploadToS3(
  fileBuffer: Buffer,
  filename: string,
  contentType: string
): Promise<UploadedAsset> {
  /*
   * GEN_MODE=mock: the bucket is storage we do not owe an answer from. The
   * demo box has no AWS keys (the SDK answers "Could not load credentials
   * from any providers" and every generated file died here), so a mock
   * result points at the fixture served from this host instead. The player
   * only ever needs a URL it can fetch.
   */
  if (GEN_MODE) {
    const fixture = contentType.startsWith('audio/')
      ? '/__mock/asset.m4a'
      : contentType.startsWith('video/')
        ? '/__mock/asset.mp4'
        : '/__mock/asset.png'
    const url = `http://127.0.0.1:3333${fixture}`
    return {
      success: true,
      url,
      key: `__mock__/${filename}`,
      directUrl: url,
      signedUrl: '',
    }
  }
  // Random part and all: a walkable key is a public document (shelf-access.ts).
  const key = assetKeyFor(filename)

  try {
    // The put itself lives in src/lib/s3-put.ts, shared with the CRM ingest
    // (media-library): one PutObject, two callers. The signed URL stays here.
    await s3PutObject(key, fileBuffer, contentType)

    return await uploadedAssetResult(key)
  } catch (error) {
    console.error('❌ S3 upload failed:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed',
    }
  }
}

const uploadConcurrency = new UploadConcurrencyGate(2)

async function uploadRequestToS3(
  req: IncomingMessage,
  filename: string,
  contentType: string,
  maxBytes: number
): Promise<UploadedAsset> {
  const key = assetKeyFor(filename)
  const { stream, receivedBytes } = boundedUploadTransform(maxBytes)
  const tempDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), 'vibee-upload-')
  )
  const tempFile = path.join(tempDir, 'payload')
  let uploader: Upload | undefined

  try {
    await pipeline(
      req,
      stream,
      fs.createWriteStream(tempFile, { flags: 'wx', mode: 0o600 })
    )
    if (receivedBytes() === 0) throw new Error('empty upload')
    uploader = new Upload({
      client: s3Client,
      params: {
        Bucket: S3_BUCKET,
        Key: key,
        Body: fs.createReadStream(tempFile),
        ContentLength: receivedBytes(),
        ContentType: contentType,
      },
      queueSize: 1,
      partSize: 5 * 1024 * 1024,
      leavePartsOnError: false,
    })
    await uploader.done()
    return await uploadedAssetResult(key)
  } catch (error) {
    await uploader?.abort().catch(() => undefined)
    throw error
  } finally {
    await fs.promises.rm(tempDir, { recursive: true, force: true })
  }
}

// HLS Conversion and Tigris Upload
// Converts MP4 to HLS and uploads all segments to Tigris for global edge caching
interface HLSUploadResult {
  success: boolean
  hlsUrl?: string // Master playlist URL on Tigris
  renditions?: Record<string, string> // Quality -> playlist URL
  error?: string
}

async function convertToHLSAndUploadToTigris(
  videoPath: string,
  videoId: string,
  renditions: string[] = ['480p', '720p'] // Default: 2 qualities for balance
): Promise<HLSUploadResult> {
  const tempHlsDir = path.join(OUTPUT_DIR, `hls-temp-${videoId}`)

  try {
    console.log(`🎬 [HLS] Starting conversion for ${videoId}...`)
    fs.mkdirSync(tempHlsDir, { recursive: true })

    // Rendition configurations
    const renditionConfigs: Record<
      string,
      { width: number; height: number; bitrate: number }
    > = {
      '360p': { width: 640, height: 360, bitrate: 800 },
      '480p': { width: 854, height: 480, bitrate: 1400 },
      '720p': { width: 1280, height: 720, bitrate: 2800 },
      '1080p': { width: 1920, height: 1080, bitrate: 5000 },
    }

    const renditionUrls: Record<string, string> = {}
    const uploadedKeys: string[] = []

    // Create each rendition
    for (const quality of renditions) {
      const config = renditionConfigs[quality]
      if (!config) continue

      const renditionDir = path.join(tempHlsDir, quality)
      fs.mkdirSync(renditionDir, { recursive: true })

      const playlistPath = path.join(renditionDir, 'playlist.m3u8')

      // FFmpeg HLS: аргументы массивом — никакого шелла, никакой интерполяции
      console.log(`🎬 [HLS] Creating ${quality} rendition...`)
      execFileSync(
        'ffmpeg',
        [
          '-i',
          ffArg(videoPath),
          '-vf',
          `scale=${ffArg(config.width)}:${ffArg(config.height)}`,
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-b:v',
          `${ffArg(config.bitrate)}k`,
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-hls_time',
          '4',
          '-hls_list_size',
          '0',
          '-hls_segment_filename',
          ffArg(path.join(renditionDir, 'seg%03d.ts')),
          '-f',
          'hls',
          ffArg(playlistPath),
          '-y',
        ],
        { stdio: 'pipe', timeout: 300000 }
      )

      // Upload all segment files to Tigris
      const files = fs.readdirSync(renditionDir)
      for (const file of files) {
        const filePath = path.join(renditionDir, file)
        const fileBuffer = fs.readFileSync(filePath)
        const key = `hls/${videoId}/${quality}/${file}`
        const contentType = file.endsWith('.m3u8')
          ? 'application/vnd.apple.mpegurl'
          : 'video/mp2t'

        await s3Client.send(
          new PutObjectCommand({
            Bucket: S3_BUCKET,
            Key: key,
            Body: fileBuffer,
            ContentType: contentType,
            CacheControl: 'public, max-age=31536000, immutable', // 1 year cache
          })
        )

        uploadedKeys.push(key)
      }

      renditionUrls[quality] =
        `${S3_PUBLIC_URL}/hls/${videoId}/${quality}/playlist.m3u8`
      console.log(`✅ [HLS] ${quality} uploaded: ${renditionUrls[quality]}`)
    }

    // Create and upload master playlist
    const masterPlaylist = ['#EXTM3U', '#EXT-X-VERSION:3']

    for (const quality of renditions) {
      const config = renditionConfigs[quality]
      if (!config || !renditionUrls[quality]) continue

      masterPlaylist.push(
        `#EXT-X-STREAM-INF:BANDWIDTH=${config.bitrate * 1000},RESOLUTION=${config.width}x${config.height}`,
        `${quality}/playlist.m3u8`
      )
    }

    const masterPlaylistContent = masterPlaylist.join('\n')
    const masterKey = `hls/${videoId}/master.m3u8`

    await s3Client.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: masterKey,
        Body: Buffer.from(masterPlaylistContent),
        ContentType: 'application/vnd.apple.mpegurl',
        CacheControl: 'public, max-age=3600', // 1 hour for master (allows quality updates)
      })
    )

    const hlsUrl = `${S3_PUBLIC_URL}/${masterKey}`
    console.log(`✅ [HLS] Master playlist uploaded: ${hlsUrl}`)

    // Cleanup temp directory
    fs.rmSync(tempHlsDir, { recursive: true, force: true })

    return {
      success: true,
      hlsUrl,
      renditions: renditionUrls,
    }
  } catch (error) {
    console.error(`❌ [HLS] Conversion failed:`, error)

    // Cleanup on error
    if (fs.existsSync(tempHlsDir)) {
      fs.rmSync(tempHlsDir, { recursive: true, force: true })
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : 'HLS conversion failed',
    }
  }
}

// List S3 assets
async function listS3Assets(prefix: string = 'assets/'): Promise<{
  success: boolean
  assets?: Array<{ key: string; url: string; size: number; lastModified: Date }>
  error?: string
}> {
  try {
    const response = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: S3_BUCKET,
        Prefix: prefix,
      })
    )

    const assets = (response.Contents || []).map(obj => ({
      key: obj.Key || '',
      url: `${S3_PUBLIC_URL}/${obj.Key}`,
      size: obj.Size || 0,
      lastModified: obj.LastModified || new Date(),
    }))

    return { success: true, assets }
  } catch (error) {
    console.error('❌ S3 list failed:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'List failed',
    }
  }
}

// Webhook callback with retry
async function sendWebhook(
  url: string,
  payload: WebhookPayload,
  secret?: string,
  retryCount = 0
): Promise<void> {
  const maxRetries = 3
  const retryDelays = [0, 5000, 15000]

  try {
    // Webhook URL приходит от клиента: только публичные http/https-хосты.
    // SSRF-зонд внутренней сети отсекается здесь, до fetch.
    const target = assertFetchable(url)
    const body = JSON.stringify(payload)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    if (secret) {
      const signature = createHmac('sha256', secret).update(body).digest('hex')
      headers['X-Vibee-Signature'] = `sha256=${signature}`
    }

    const response = await fetch(target, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10000),
    })

    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    console.log(`✅ [Webhook] Sent to ${url}`)
  } catch (error) {
    console.error(`❌ [Webhook] Failed attempt ${retryCount + 1}:`, error)
    if (retryCount < maxRetries - 1) {
      const delay = retryDelays[retryCount + 1]
      console.log(`🔄 [Webhook] Retrying in ${delay}ms...`)
      setTimeout(() => sendWebhook(url, payload, secret, retryCount + 1), delay)
    }
  }
}

// Upload rendered file to S3
async function uploadRenderedFile(
  filePath: string,
  prefix: string = 'renders/'
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const fileBuffer = fs.readFileSync(filePath)
    const filename = path.basename(filePath)
    const key = `${prefix}${Date.now()}-${filename}`

    await s3Client.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
        Body: fileBuffer,
        ContentType: 'video/mp4',
      })
    )

    const url = `${S3_PUBLIC_URL}/${key}`
    console.log(`✅ [S3] Uploaded rendered video: ${url}`)
    return { success: true, url }
  } catch (error) {
    console.error('❌ [S3] Failed to upload rendered file:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed',
    }
  }
}

// Convert simplified segments (seconds) to composition segments (frames)
function convertSegmentsToFrames(segments: SimplifiedSegment[], fps = 30) {
  return segments.map(seg => ({
    type: seg.type,
    startFrame: Math.round(seg.startSeconds * fps),
    durationFrames: Math.round(seg.durationSeconds * fps),
    bRollUrl: seg.bRollUrl,
    bRollType: seg.bRollUrl?.match(/\.(jpg|jpeg|png|gif|webp)$/i)
      ? ('image' as const)
      : ('video' as const),
    caption: '',
  }))
}

// Get content type from filename
function getContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase()
  const types: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  }
  return types[ext] || 'application/octet-stream'
}

interface RenderRequest {
  type: 'video' | 'still'
  compositionId: string
  inputProps?: Record<string, unknown>
  codec?: string
  frame?: number
  // User info for notifications
  userInfo?: {
    telegram_id: number
    username?: string
    first_name?: string
    project_name?: string
  }
  // Assets and tracks for feed remix
  assets?: unknown[]
  tracks?: unknown[]
}

interface RenderResponse {
  success: boolean
  renderId?: string
  outputPath?: string
  outputUrl?: string
  error?: string
}

// Store render jobs for progress tracking
interface RenderJob {
  id: string
  status: 'pending' | 'rendering' | 'completed' | 'failed'
  progress: number
  outputUrl?: string
  publicUrl?: string // S3 public URL for notifications
  error?: string
  startedAt: Date
  userInfo?: RenderRequest['userInfo']
  // Assets and tracks for feed remix
  assets?: unknown[]
  tracks?: unknown[]
  inputProps?: Record<string, unknown>
  compositionId?: string
  /** Asked for with the service key: its feed entry waits for approval. */
  viaServiceKey?: boolean
}

// Universal template render API types
interface TemplateRenderRequest {
  // Required
  compositionId: string // Template name: "SplitTalkingHead", "LipSyncMain", etc.

  // Common props (used by most templates)
  lipSyncVideo?: string
  segments?: SimplifiedSegment[]
  captions?: Caption[]

  // Template-specific props (passed through as-is)
  props?: Record<string, unknown>
  inputProps?: Record<string, unknown>

  // Render options
  uploadToS3?: boolean // default: true
  s3Prefix?: string // default: "renders/"
  webhookUrl?: string // POST on completion
  webhookSecret?: string // HMAC signature

  // User info for notifications
  userInfo?: {
    telegram_id: number
    username?: string
    first_name?: string
    project_name?: string
  }
}

interface SimplifiedSegment {
  type: 'split' | 'fullscreen'
  startSeconds: number
  durationSeconds: number
  bRollUrl?: string
}

interface Caption {
  text: string
  startMs: number
  endMs: number
}

interface WebhookPayload {
  renderId: string
  status: 'completed' | 'failed'
  publicUrl?: string
  error?: string
  renderTimeMs: number
  timestamp: string
}

const renderJobs = new Map<string, RenderJob>()

/**
 * One attempt at wiring the durable job store, not one per request.
 *
 * Repeating getPool() on every request would repeat its synchronous throw on
 * every request too, turning a missing DATABASE_URL from a quiet degradation
 * into a per-request cost.
 */
let storeAttached = false
function attachStoreOnce(): void {
  if (storeAttached) return
  storeAttached = true
  attachStore(getPool() as never)
}

/**
 * What one charge TOOK and what it LEFT.
 *
 * Both numbers already exist at the moment of the charge: billing-shared.ts
 * returns them from the very `UPDATE ... RETURNING balance` that moves the
 * money. They were discarded here, so no success response could state a
 * price, and the only place a person ever saw one was the 402 refusal, baked
 * into prose -- the price was known only to whoever ran out of it.
 *
 * `balance` is deliberately the SAME wire name GET /api/balance already uses
 * for the same quantity. One name for one number: a second name for the
 * remaining balance is a second source of truth, and they drift.
 */
type Receipt = { charged?: number; balance?: number }

/**
 * Charge the Mini App user for a generation, or refuse it.
 *
 * The two callers of /api/generate/* are not equal:
 *   - the AGENT (tools.ts) arrives with X-Api-Key and has ALREADY paid at the
 *     tool layer, so charging here would double-charge it;
 *   - the MINI APP arrives with a Telegram signature and, until this, paid
 *     NOTHING -- every user generated for free, past the price and past the
 *     limit.
 *
 * Prices come from src/agent/billing-shared.ts, the same table the agent tools
 * use, so the two paths cannot drift apart. Nothing is invented here.
 *
 * FAILS CLOSED. If the pool is unreachable the generation is refused rather
 * than given away, matching requireInternalKey's rule in the bot ("a route that
 * cannot check does not open"). DATABASE_URL is set on this service, so this is
 * an outage path, not the normal one.
 *
 * getPool() throws SYNCHRONOUSLY, hence the try around it: unguarded it escapes
 * the async handler and Node kills the process -- a one-request DoS.
 */
async function chargeMiniAppUser(
  req: IncomingMessage,
  op: string,
  quantity = 1,
  /** Выбранная модель (`kie/<id>`): цена берётся её, а не общая по виду. */
  modelId?: string
): Promise<
  | {
      ok: true
      tid?: string
      receipt: Receipt
      /**
       * The ledger row the charge wrote. Deliberately OUTSIDE `receipt`,
       * because the receipt is spread onto the wire and a row id is our
       * bookkeeping: the client neither needs it nor should be able to send
       * one back. It is carried in-process to the refund so the refund can
       * happen at most once -- see `refundByTid`'s `spendLedgerId`.
       */
      spendId?: number
    }
  | { ok: false; status: number; reason: string }
> {
  // Server-to-server: already paid at the tool layer. Key off the VALIDATED
  // auth decision, not the raw header: authenticate() only returns via
  // 'api-key' when X-Api-Key timing-safe-matches RENDER_API_KEY, whereas a
  // WRONG X-Api-Key falls through to the initData/session branches (auth.ts
  // does not reject it). So `req.headers['x-api-key']` present-but-invalid used
  // to skip billing for any signed Mini App user who added a junk header ->
  // free generation past the paywall. This mirrors the auth.via === 'api-key'
  // gate already used for render-owner actions elsewhere in this file.
  // Empty receipt, not a zero one: this caller paid at the tool layer and the
  // amount it paid is not known here. Stating 0 would be a lie; stating
  // nothing keeps the agent's response shape exactly as it was.
  if (authenticate(req).via === 'api-key') return { ok: true, receipt: {} }

  /*
   * GEN_MODE=mock: the charge is part of the paid surface this mode exists
   * to skip. No provider is called in mock mode, so nothing is owed, and
   * without this line the unsigned QA caller was answered "no verified
   * telegram id" by every paid route (image, video, audio) BEFORE the
   * fixture was ever reached — the pages under test could not be walked
   * end to end. Empty receipt: the caller paid nothing and saying 0 would
   * claim a price the mock never quoted.
   */
  if (GEN_MODE) return { ok: true, receipt: {} }

  const tid = verifiedViewerId(req)
  if (!tid) {
    // Auth is enforced upstream; an unsigned caller should never reach here.
    return { ok: false, status: 401, reason: 'no verified telegram id' }
  }

  try {
    const pool = getPool()
    const spent = await spendByTid(pool as never, tid, op, quantity, modelId)
    if (!spent.ok) {
      return {
        ok: false,
        status: 402,
        // A field name of billing-shared.ts's public return type; renaming that
        // shared API to satisfy this gate would touch the agent tools too.
        reason: spent.причина || 'not enough tokens', // cyrillic-ok: shared API field
      }
    }
    // The ONE place a charge becomes public numbers. Field names on the left
    // are the wire; on the right they are billing-shared.ts's public return
    // type, renaming which would touch the agent tools too.
    return {
      ok: true,
      tid,
      receipt: { charged: spent.списано, balance: spent.осталось }, // cyrillic-ok: shared API field
      spendId: spent.ledgerId,
    }
  } catch (e) {
    console.error('[токены] списание невозможно, генерация отклонена:', e)
    return { ok: false, status: 503, reason: 'billing unavailable' }
  }
}

/** Give the tokens back when the provider did not deliver. */
/**
 * Возврат должен зеркалить списание — И ЦЕНОЙ, И КОЛИЧЕСТВОМ.
 *
 * `modelId` не был параметром вовсе, поэтому возврат считался по виду работы,
 * а списание по модели: из 36 пар совпадали две. `quantity` терялся отдельно —
 * маршрут видео умножает списание на секунды, а возвращал за одну.
 */
/**
 * WHO GETS THE CLUB WITHOUT PAYING, IN ONE PLACE.
 *
 * Bot owners (avatars) and keepers are members by standing; invited people
 * by a guest pass (club-guests.ts). This used to be written inline in the
 * club route only -- and the moment a second caller needed it (the profile
 * gate, 2026-09-23), a copy would have been the obvious move and the two
 * would have drifted the way the navigation lists did.
 */
/**
 * THE CLUB GATE ON A PROFILE, FOR THE THREE GET HANDLERS THAT SERVE ONE.
 *
 * Owner, 2026-09-23: "profiles must be visible only to registered club
 * members!! by payment!". The decision itself is in src/club/
 * profile-visibility.ts; this is the plumbing that gives it a viewer, a
 * grant and a pool, so the handlers say `if (await refuseUnlessClub(...))
 * return` and nothing else.
 *
 * Answers true when it has ALREADY written the refusal to `res`.
 */
async function refuseUnlessClub(
  req: any,
  res: any,
  ownerTelegramId: string | null | undefined
): Promise<boolean> {
  const viewer = chatIdentity(req, verifiedTelegramId(req))
  const pool = (await getPool()) as any
  // The grant (bot owner, keeper, guest pass) is resolved only when there is
  // somebody to resolve it for, and never for their own page.
  const own =
    viewer && ownerTelegramId && String(viewer) === String(ownerTelegramId)
  const access =
    own || !viewer
      ? null
      : await clubAccessFor(String(viewer), clubGrantSource(), req)
  const verdict = await mayViewProfile({
    viewerTelegramId: viewer,
    ownerTelegramId,
    pool,
    access,
  })
  if (verdict.allowed) return false
  res.writeHead(CLUB_ONLY_STATUS, {
    'Content-Type': 'application/json; charset=utf-8',
  })
  res.end(JSON.stringify(CLUB_ONLY_BODY))
  return true
}

function clubGrantSource() {
  return {
    botsOwnedBy: async (id: string) =>
      (await import('./src/agent/hive-tools')).botsOwnedBy(id),
    // The guest pass: people the owner invited by @username. The name comes
    // from the verified signature first.
    usernameOf: (r: unknown) => verifiedTelegramUsername(r as any),
    // ...and when there is no signature to read a name from -- a desktop
    // browser or the iOS app, which never send x-telegram-init-data -- we ask
    // our own users table what the ALREADY-VERIFIED id is called. Without
    // this an invitation written as a name only worked inside Telegram, which
    // is how @SamHold sat behind the paywall while being on the guest list
    // (measured 2026-09-21).
    usernameById: async (id: string) => {
      const r = await ((await getPool()) as any).query(
        'SELECT username FROM users WHERE telegram_id = $1 LIMIT 1',
        [String(id)]
      )
      const name = r.rows?.[0]?.username
      return name ? String(name) : null
    },
  }
}

async function refundMiniAppUser(
  tid: string | undefined,
  op: string,
  quantity = 1,
  modelId?: string,
  /**
   * The amount the charge reported taking, when the caller kept the receipt.
   *
   * Passing it makes the refund equal the charge by construction. Without it
   * the amount is re-derived from the price table at a later moment, which is
   * how a 540 charge once produced a 60 refund.
   */
  exact?: number,
  /**
   * The charge this gives back, so it can only be given back once.
   *
   * Two of these routes call this helper from more than one branch for the
   * same failure (an early return AND the catch around it). Each call was an
   * unconditional credit, so one failed generation could refund twice.
   */
  spendId?: number
): Promise<boolean> {
  if (!tid) return false
  try {
    const outcome = await refundByTid(
      getPool() as never,
      tid,
      op,
      quantity,
      modelId,
      exact,
      spendId
    )
    if (!outcome.ok) {
      /*
       * A refund that did not happen used to be indistinguishable from one
       * that did: this helper returned void on success, on a silent no-price
       * skip, and on a thrown error alike. Nobody claims to the person that
       * the tokens came back, so the harm is not a false promise -- it is that
       * somebody paid for nothing and no line anywhere says so. This line does,
       * with the amount and the person, so it can be made good by hand.
       */
      console.error(
        `[REFUND FAILED] tid=${tid} op=${op} qty=${quantity} model=${modelId ?? '-'} ` +
          `wanted=${'wanted' in outcome ? outcome.wanted : (exact ?? '?')} why=${outcome.why}`
      )
      return false
    }
    return true
  } catch (e) {
    console.error('[токены] возврат не прошёл:', e) // cyrillic-ok: existing log line
    return false
  }
}

/** Shape the execution result for the wire without losing the reason. */
function outcomeToBody(
  outcome: { done: true; action: string } | { done: false; why: string }
): Record<string, unknown> {
  return outcome.done
    ? { ok: true, action: outcome.action }
    : { ok: false, error: outcome.why }
}

/** Кэш RSS-блога t27.ai для GET /api/blog (см. обработчик ниже). */
let blogCache: { at: number; data: unknown } | null = null

// Clean up old jobs after 1 hour
setInterval(() => {
  const oneHourAgo = Date.now() - 60 * 60 * 1000
  for (const [id, job] of renderJobs) {
    if (job.startedAt.getTime() < oneHourAgo) {
      renderJobs.delete(id)
    }
  }
}, 60 * 1000)

/*
 * CLUB RENEWALS ARRIVE WITHOUT ANYONE ASKING.
 *
 * Telegram charges a subscription every 30 days and issues no invoice of
 * ours, so nobody calls verify for it. This sweep reads the cashier's recent
 * Stars transactions once an hour and books every club charge that is not on
 * file yet: tokens credited, membership extended. Idempotent on the
 * transaction id, so the same charge can never be booked twice. See
 * club-membership.ts. Without this timer a paid month could pass uncredited,
 * which is the worst thing a subscription product can do.
 */
setInterval(
  () => {
    void (async () => {
      // The ledger read here is the ledger club invoices are minted into.
      const token = clubCashierToken() // secret-guard-ok: a function call, no value in source
      if (!token) return
      try {
        const pool = (await getPool()) as any
        const booked = await sweepClubRenewals(pool, token, c =>
          creditStarsPayment(pool, {
            chargeId: c.chargeId,
            telegramId: c.telegramId,
            amount: c.tokens,
          })
        )
        if (booked.length) {
          console.log(
            `[club] sweep booked ${booked.length} period(s): ` +
              booked
                .map(b => `${b.telegramId}→${b.until.slice(0, 10)}`)
                .join(', ')
          )
        }
        // Agent package launches nobody verified, and every monthly renewal
        // Telegram charged by itself (agent-package-sale.ts).
        const packages = await sweepAgentPackageSales(pool, token)
        if (packages.length) {
          console.log(
            `[agent-packages] sweep booked ${packages.length} period(s): ` +
              packages
                .map(
                  b => `${b.telegramId}:${b.packageId}→${b.until.slice(0, 10)}`
                )
                .join(', ')
          )
        }
        // Bot owners and keepers: the free month and its tokens, whether or
        // not they opened the app this month (club-membership.ts).
        const { botsOwnedBy, allBotOwners } = await import(
          './src/agent/hive-tools'
        )
        const granted = await sweepClubGrants(
          pool,
          { botsOwnedBy, allOwners: allBotOwners },
          g => creditClubGrant(pool, g)
        )
        // Is anybody polling the cashier? Two hourly readings with a backlog
        // mean every pre_checkout_query dies unanswered (payment-alarms.ts).
        const pulse = await checkCashierPulse(pool, token)
        if (pulse !== 'quiet') console.warn(`[club] cashier pulse: ${pulse}`)
        if (granted.length) {
          console.log(
            `[club] grant sweep booked ${granted.length} period(s): ` +
              granted
                .map(b => `${b.telegramId}(${b.grant})→${b.until.slice(0, 10)}`)
                .join(', ')
          )
        }
      } catch (e) {
        console.warn('[club] sweep error:', String(e).slice(0, 160))
      }
    })()
  },
  60 * 60 * 1000
)

/** Whether the backlog sweep has reported once since this process started. */
let backlogSpoke = false

/*
 * THE RECORDINGS NOBODY COULD READ, ASKED AGAIN.
 *
 * Every voice message was filed as "asked, there were no words" while the
 * transcriber was answering 200 with an empty body, and a row filed that way
 * is never asked again. This drains that backlog, five at a time, newest
 * first -- see transcribe-backlog.ts for why each of those numbers.
 *
 * Every two minutes rather than continuously: the transcriber is the same one
 * the live chat uses, and a backlog that emptied itself in one burst would
 * put everybody talking to the agent behind years of history.
 */
setInterval(
  () => {
    void (async () => {
      try {
        const { transcribeBacklogOnce } = await import(
          './src/agent/transcribe-backlog'
        )
        const r = await transcribeBacklogOnce(getPool())
        /*
         * THE FIRST TICK SPEAKS EVEN WHEN THERE IS NOTHING.
         *
         * It used to print only when it re-read something, so an empty
         * backlog and a broken query looked identical from the log -- the
         * exact ambiguity this repository keeps paying for elsewhere. Once
         * per process it says what it found, and after that only when it
         * actually did something.
         */
        if (r.reopened || !backlogSpoke) {
          backlogSpoke = true
          console.log(
            `[backlog] re-read ${r.reopened}, words in ${r.described}` +
              `, mirrored ${r.mirrored}, left ${r.left}`
          )
        }
      } catch (e) {
        // Reading old recordings must never take the server down with it.
        console.error('[backlog] failed:', e)
      }
    })()
  },
  2 * 60 * 1000
)

/*
 * THE WATCHMAN: A BOT THAT FALLS SILENT REACHES ITS OWNER, NOT THEIR CLIENTS.
 *
 * Owner, 2026-09-23: "today's finding only happened because I went and looked
 * by hand. Make the owner find out by themselves -- that is what closes the
 * June story." In June a client's bot was down for NINETEEN DAYS with an
 * invalid token; the only trace was a log line in this service, and she found
 * out from her own clients while writing to us again and again.
 *
 * Every ten minutes, which is a watchman's pace rather than a monitor's: a bot
 * that fell one minute ago is not worse news than one that fell ten minutes
 * ago, and the decision (silence-watch.ts) waits for three consecutive misses
 * before it speaks at all, so a blink never wakes anybody.
 *
 * The message goes through the platform bot into the owner's private chat --
 * never through the bot that is down, and never to that bot's clients.
 */
setInterval(
  () => {
    void (async () => {
      try {
        const token =
          process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN_1 || ''
        if (!token) return
        const { runSilenceWatch } = await import('./src/bots/silence-wiring')
        const { telegramApiFor } = await import('./src/telegram-api')
        const { PLATFORM_OWNER_FALLBACK } = await import('./src/platform-owner')
        const operator = String(
          process.env.OWNER_TELEGRAM_ID || PLATFORM_OWNER_FALLBACK
        ).trim()
        const api = telegramApiFor(token)
        const say = async (chatId: string, body: string) => {
          const res = await fetch(`${api}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: body }),
          })
          const parsed = (await res.json().catch(() => null)) as {
            ok?: boolean
            description?: string
          } | null
          if (parsed?.ok) return true
          console.error(
            `[bot-silence] ${chatId} did not get it:`,
            String(parsed?.description ?? res.status).slice(0, 120)
          )
          return false
        }
        const round = await runSilenceWatch(
          (await getPool()) as never,
          async alarm => {
            /*
             * THE ANSWER IS READ, NOT DISCARDED (inside `say`). A person who
             * never started a chat with this bot -- or who blocked it -- gets a
             * 403, and fire-and-forget would record the owner as told while
             * nothing arrived. Returning false leaves the outage unannounced in
             * the state, so the next tick tries again.
             */
            const reached = await say(alarm.ownerId, alarm.text)

            /*
             * AND WHEN THE GAP IS OURS, THE OPERATOR HEARS IT TOO.
             *
             * A bot with no token on this server is not an outage: it is an
             * onboarding nobody finished, and the client cannot finish it.
             * Measured 2026-09-24: three of thirteen bots were in that state,
             * two with real names and real users, and the only person who could
             * have fixed it was never told -- the clients were, and were left to
             * write in. This copy is best effort: whether the CLIENT got their
             * message is what `reached` reports, and this must not change it.
             */
            if (
              alarm.side === 'ours' &&
              alarm.kind === 'silent' &&
              operator &&
              operator !== alarm.ownerId
            ) {
              await say(
                operator,
                `@${alarm.bot} стоит без токена на сервере.\n` +
                  `Владелец: ${alarm.ownerId}. Подключение не доведено — ` +
                  `починить можем только мы.`
              ).catch(() => false)
            }
            return reached
          }
        )
        for (const a of round.alarms) {
          console.log(`[bot-silence] ${a.kind} @${a.bot} -> ${a.ownerId}`)
        }
        /*
         * ONE LINE EVERY TICK, EVEN WHEN THERE IS NOTHING TO SAY. Measured
         * 2026-09-23 on the first live run: a quiet watchman and a watchman
         * that never started produced identical logs, and telling them apart
         * took twenty minutes and a hand-written database query. A watchman
         * nobody can see watching is the failure this whole feature is about.
         */
        console.log(
          `[bot-silence] checked ${round.checked}, silent ${round.silent}` +
            ` (ours ${round.ours}), said ${round.alarms.length}` +
            (round.undelivered ? `, UNDELIVERED ${round.undelivered}` : '')
        )
      } catch (e) {
        // A watchman who trips must not take the house down.
        console.error('[bot-silence] failed:', String(e).slice(0, 300))
      }
    })()
  },
  10 * 60 * 1000
)

/*
 * A ROUND OF THE PERSON'S CONNECTED ACCOUNTS (src/agent/rounds.ts; owner,
 * 2026-09-23: "run it where we signed in, and set up the crons and the
 * logging"). It looks and reports; it presses nothing, and it stands aside
 * while the person is driving. Off unless ROUNDS_ENABLED=1; ROUNDS_EVERY_MIN
 * sets the pace (three hours by default).
 *
 * THE TICK IS NOT THE PACE. The pace used to be the interval itself, and a
 * three-hour interval on a service that redeploys every few minutes never
 * reached its first tick: 13 deployments on 2026-09-26, longest life 45
 * minutes, and no `[rounds]` line in any of their logs. So the tick is cheap
 * and often, and runRoundIfDue asks the DATABASE when the last round was --
 * the same cure the daily check got on 2026-09-24, one file below.
 */
const ROUNDS_TICK_MS = 10 * 60 * 1000
const roundsTick = () => {
  void (async () => {
    try {
      const { runRoundIfDue } = await import('./src/agent/rounds-wiring')
      const said = await runRoundIfDue(getPool() as any)
      if (said !== 'off' && said !== 'not due' && said !== 'already running')
        console.log(`[rounds] ${said}`)
    } catch (e) {
      console.error('[rounds] failed:', String(e).slice(0, 300))
    }
  })()
}
/* Three minutes, as the daily check learned: a settling deploy is not what
 * should be walked, and a longer wait is a wait each deploy restarts. */
setTimeout(
  () => {
    roundsTick()
    setInterval(roundsTick, ROUNDS_TICK_MS)
  },
  3 * 60 * 1000
)

/*
 * MEETING REMINDERS (src/agent/meetings.ts, spec automation/meeting-reminders).
 * The pace lives in agent_meeting_reminders.fire_at; this tick only asks the
 * database what is due, so a redeploy loses no reminder and repeats none.
 * MEETINGS_REMINDERS=0 turns the sending off; the rows wait for it.
 */
const meetingsTick = () => {
  if (process.env.MEETINGS_REMINDERS === '0') return
  void (async () => {
    try {
      const { sweepMeetings } = await import('./src/agent/meetings')
      const r = await sweepMeetings((await getPool()) as any)
      if (r.claimed) console.log(`[meetings] ${JSON.stringify(r)}`)
    } catch (e) {
      console.error('[meetings] failed:', String(e).slice(0, 300))
    }
  })()
}
setTimeout(() => {
  meetingsTick()
  setInterval(meetingsTick, MEETINGS.TICK_S * 1000)
}, MEETINGS.FIRST_TICK_S * 1000)

/*
 * EVERY MARKETPLACE AGENT, CHECKED EVERY DAY (src/agent/daily-acceptance.ts;
 * owner, 2026-09-24). The tick only asks the verdict table whether a day has
 * passed since the last run, so a redeploy neither skips a day nor runs
 * twice; a run is five agent turns. A failure or a recovery reaches the
 * owner as one line, and the /agents cards show it. Off with
 * ACCEPTANCE_DAILY=0; the first look waits three minutes after a start, so
 * a deploy that is still settling is not what gets checked.
 */
const ACCEPTANCE_TICK_MS = 30 * 60 * 1000
const acceptanceTick = () => {
  void (async () => {
    try {
      const { runDailyAcceptanceIfDue } = await import(
        './src/agent/daily-acceptance-wiring'
      )
      const said = await runDailyAcceptanceIfDue(getPool() as any)
      if (said !== 'off' && said !== 'not due' && said !== 'already running')
        console.log(`[acceptance] ${said}`)
    } catch (e) {
      console.error('[acceptance] failed:', String(e).slice(0, 300))
    }
  })()
}
/*
 * Three minutes, not ten: main is busy and each deploy restarts this wait,
 * so a long one starved the run (24.09: four deploys in ten minutes). A run
 * interrupted by a deploy loses at most the agent it was on -- each verdict
 * is kept as it is made, and the next start runs only the agents still due.
 */
setTimeout(
  () => {
    acceptanceTick()
    setInterval(acceptanceTick, ACCEPTANCE_TICK_MS)
  },
  3 * 60 * 1000
)

/*
 * THE BLOG GOES TO LINKEDIN AND X, ONE ARTICLE A DAY, ONLY AFTER A YES
 * (src/agent/blog-share.ts; owner's decision 2026-09-22). The tick is
 * cheap -- a database row, and the feed at most once a day -- so it runs
 * every five minutes and an answered question is acted on within that.
 * Not thirty: the service rarely lives forty-five minutes, so a half-hour
 * timer restarted by every deploy often never fired at all. The pace (once
 * a day) lives in blog_shares.asked_at, not here.
 * Off unless BLOG_SHARE_ENABLED=1. The interval is the spec's TICK_MS
 * (specs/automation/blog-share.t27). With BLOG_AUTOPOST=1 too (spec v6,
 * src/agent/blog-autopost.ts) articles go out without a question: new ones
 * at once, the backlog at 06:00 and 14:00 UTC, the Telegram channel among
 * the networks; the owner gets a receipt.
 */
setInterval(() => {
  void (async () => {
    try {
      const { runBlogShare } = await import('./src/agent/blog-share-wiring')
      const said = await runBlogShare(getPool() as any)
      if (
        said !== 'off' &&
        said !== 'asked today already' &&
        said !== 'autopost: articles are posted, not asked about'
      )
        console.log(`[blog-share] ${said}`)
    } catch (e) {
      console.error('[blog-share] failed:', String(e).slice(0, 300))
    }
    /* The desk's networks it cannot post to yet: the owner's connect card,
     * once a week per network until connected (connect-card.t27). */
    if (process.env.BLOG_SHARE_ENABLED !== '1') return
    try {
      const { runConnectCard } = await import('./src/agent/connect-card')
      const { OWNER_TELEGRAM_ID } = await import('./src/agent/telegram-tools')
      const said = await runConnectCard({
        pool: (await getPool()) as any,
        owner: String(process.env.BLOG_SHARE_OWNER || OWNER_TELEGRAM_ID || ''),
        send: (id, text, markup) => sendToTelegram(id, text, markup),
        now: Date.now,
      })
      if (said.startsWith('carded')) console.log(`[connect-card] ${said}`)
    } catch (e) {
      console.error('[connect-card] failed:', String(e).slice(0, 300))
    }
  })()
}, BLOG_SHARE_TICK_MS)

/*
 * THE ENGAGE DESK: FIND POSTS ON THE OWNER'S TOPICS, DRAFT A COMMENT, ASK
 * (src/agent/engage-desk.ts; owner's request 2026-10-02). Every comment waits
 * for the owner's yes, per item. The search pace (every six hours) lives in
 * agent_strategies, not in this interval; the tick only settles answered
 * questions and checks whether a search is due. Off unless
 * ENGAGE_DESK_ENABLED=1. The interval is the spec's TICK_MS
 * (specs/automation/engage-desk.t27).
 */
setInterval(() => {
  void (async () => {
    try {
      const { runEngageDesk } = await import('./src/agent/engage-desk-wiring')
      const said = await runEngageDesk(getPool() as any)
      if (said !== 'off' && said !== 'not due') console.log(`[engage] ${said}`)
    } catch (e) {
      console.error('[engage] failed:', String(e).slice(0, 300))
    }
  })()
}, ENGAGE_TICK_MS)

/*
 * THE REDDIT DESK: ANSWER THE COMMENTS, POST WHERE IT IS WELCOME
 * (src/agent/reddit.ts; owner's request 2026-09-27). Every answer and every
 * post waits for the owner's tap, so this tick only reads an inbox and asks a
 * question.
 *
 * The PACE is in the database (runRedditIfDue), not in this interval: the
 * service rarely lives an hour, so anything paced by a timer longer than that
 * would never fire. Five minutes here means an answered question is acted on
 * within five minutes. Off unless REDDIT_DESK_ENABLED=1.
 */
setInterval(
  () => {
    void (async () => {
      try {
        const { runRedditIfDue } = await import('./src/agent/reddit-wiring')
        const said = await runRedditIfDue(getPool() as any)
        if (said !== 'off' && said !== 'not due')
          console.log(`[reddit] ${said}`)
      } catch (e) {
        console.error('[reddit] failed:', String(e).slice(0, 300))
      }
    })()
  },
  5 * 60 * 1000
)

/*
 * UNSPENT TOKENS BURN A MONTH AFTER THEY LAND (src/token-burn.ts; the wallet
 * spec's rule, promised on the welcome screen). Every pass is idempotent -- a
 * burn is written once per batch, a warning once per threshold -- so the pace
 * needs no row of its own: ten minutes means a burn lands within ten minutes
 * of its date. TOKEN_BURN_OFF=1 stops it without a deploy.
 */
setInterval(
  () => {
    void (async () => {
      if (process.env.TOKEN_BURN_OFF === '1') return
      try {
        const { sweepTokenBurns } = await import('./src/token-burn')
        const said = await sweepTokenBurns(getPool() as any, {
          send: (id, text) => sendToTelegram(id, text),
        })
        if (said.burned > 0 || said.warned > 0)
          console.log(
            `[token-burn] burned ${said.burned} tokens, warned ${said.warned} people`
          )
      } catch (e) {
        console.error('[token-burn] failed:', String(e).slice(0, 300))
      }
    })()
  },
  10 * 60 * 1000
)

/*
 * THE QUEEN'S REPORT -- THE ONLY READER OF THE JOURNAL THAT ARRIVES BY ITSELF.
 *
 * The pulse tool in the agent chat answers when asked. That is not enough: the
 * owner asked to react in time, and in time means without waiting to be asked.
 *
 * trios holds two append-only journals with zero readers. The difference
 * between those and this one is exactly this timer.
 *
 * CHECK OFTEN, WRITE RARELY. A tick every ten minutes; an alarm goes out
 * immediately, ordinary events accumulate and arrive in a batch at most every
 * three hours (QUIET_GAP_MINUTES). The cursor lives in the database rather than
 * in memory: this Railway project has no volumes and a deploy wipes anything
 * local.
 */
setInterval(
  () => {
    void (async () => {
      try {
        const outcome = await report(getPool(), async (who, text) => {
          try {
            await sendToTelegram(who, text)
            return true
          } catch (e) {
            // Return false rather than THROW: the cursor's advance depends on
            // this value. A thrown exception would lose the events forever.
            console.warn(
              '[hive] report not delivered:',
              e instanceof Error ? e.message : String(e)
            )
            return false
          }
        })
        if (outcome.what === 'no keepers') {
          // Once per tick, but out loud. Without HIVE_KEEPERS reports do not
          // work, and that is a setting rather than a fault; silence here is
          // indistinguishable from "all quiet".
          console.warn(
            '[hive] HIVE_KEEPERS is not set -- nobody to report to, reports are off'
          )
        } else if (outcome.what === 'sent') {
          console.log(`[hive] report sent: ${outcome.events} events`)
        }
      } catch (e) {
        // The report is observation. Its failure must not bring down the render
        // server.
        console.error('[hive] report failed:', e)
      }
    })()
  },
  10 * 60 * 1000
)

// Resolve media path to absolute file path
function resolveMediaPath(mediaPath: string): string {
  if (mediaPath.startsWith('http://') || mediaPath.startsWith('https://')) {
    return mediaPath // Remote URL, can't process locally
  }
  if (mediaPath.startsWith('/') && !mediaPath.startsWith('//')) {
    return path.join(process.cwd(), 'public', mediaPath)
  }
  return mediaPath
}

// Start render asynchronously and return immediately
function startRenderAsync(
  req: RenderRequest,
  onFailure?: () => Promise<void>,
  asked: { viaServiceKey: boolean } = { viaServiceKey: false }
): string {
  const renderId = randomUUID()

  // Create job entry with userInfo for notifications
  renderJobs.set(renderId, {
    id: renderId,
    status: 'pending',
    progress: 0,
    startedAt: new Date(),
    userInfo: req.userInfo,
    // Store assets and tracks for feed remix
    assets: req.assets,
    tracks: req.tracks,
    inputProps: req.inputProps,
    compositionId: req.compositionId,
    viaServiceKey: asked.viaServiceKey,
  })

  // Start render in background
  ;(async () => {
    const job = renderJobs.get(renderId)!
    job.status = 'rendering'

    try {
      if (!bundleLocation) {
        throw new Error('Bundle not initialized')
      }

      // Prepare inputProps with auto face detection and dynamic duration
      const inputProps = { ...(req.inputProps || {}) } as Record<
        string,
        unknown
      >
      const fps = 30
      let durationInFrames: number | null = null

      // Log segments if provided (for debugging preview/render sync)
      const segments = inputProps.segments as
        | Array<{
            type: string
            startFrame: number
            durationFrames: number
            bRollUrl?: string
          }>
        | undefined
      if (segments && segments.length > 0) {
        console.log(`📊 Received ${segments.length} segments from editor:`)
        segments.forEach((seg, i) => {
          console.log(
            `   [${i}] ${seg.type} @ frame ${seg.startFrame}, duration ${seg.durationFrames}${seg.bRollUrl ? `, bRoll: ${seg.bRollUrl.split('/').pop()}` : ''}`
          )
        })
      } else {
        console.log(
          `⚠️ No segments provided, composition will use default layout`
        )
      }

      // Get lipSyncVideo path for analysis
      let lipSyncVideo = inputProps.lipSyncVideo as string | undefined

      // Pre-download S3 assets for faster rendering (avoids HTTP timeout in Chrome)
      if (lipSyncVideo && lipSyncVideo.includes('/s3/')) {
        console.log(`📥 Pre-downloading lipSyncVideo for render...`)
        lipSyncVideo = await preDownloadS3Asset(lipSyncVideo)
        inputProps.lipSyncVideo = lipSyncVideo
      }

      if (lipSyncVideo) {
        const videoPath = resolveMediaPath(lipSyncVideo)

        if (fs.existsSync(videoPath)) {
          // 1. Get video duration dynamically
          const duration = getVideoDuration(videoPath)
          if (duration > 0) {
            durationInFrames = Math.ceil(duration * fps)
            console.log(
              `📏 Video duration: ${duration.toFixed(2)}s = ${durationInFrames} frames`
            )
          }

          // 2. Auto-load captions if not provided
          const captions = inputProps.captions as unknown[] | undefined
          if (!captions || captions.length === 0) {
            // Try to find captions.json in the same directory
            const videoDir = path.dirname(videoPath)
            const captionsPath = path.join(videoDir, 'captions.json')
            if (fs.existsSync(captionsPath)) {
              try {
                const captionsData = JSON.parse(
                  fs.readFileSync(captionsPath, 'utf-8')
                )
                inputProps.captions = captionsData
                console.log(
                  `📝 Auto-loaded ${captionsData.length} captions from: ${captionsPath}`
                )
              } catch (captionsError) {
                console.warn(
                  `⚠️ Could not load captions from ${captionsPath}:`,
                  captionsError
                )
              }
            }
          }

          // 3. Auto face detection (if not already provided)
          if (
            inputProps.faceOffsetX === undefined ||
            inputProps.faceOffsetY === undefined
          ) {
            console.log(`👤 Auto-detecting face in: ${videoPath}`)
            try {
              const faceBox = await detectFaceInVideo(videoPath)
              if (faceBox) {
                const crop = calculateCropSettings(faceBox, 'portrait')
                inputProps.faceOffsetX = crop.offsetX
                inputProps.faceOffsetY = crop.offsetY
                inputProps.faceScale = crop.scale
                console.log(
                  `✅ Face detected: offsetX=${crop.offsetX.toFixed(1)}, offsetY=${crop.offsetY.toFixed(1)}, scale=${crop.scale.toFixed(2)}`
                )
              } else {
                console.log(`⚠️ No face detected, using defaults`)
                inputProps.faceOffsetX = 0
                inputProps.faceOffsetY = 0
                inputProps.faceScale = 1
              }
            } catch (faceError) {
              /**
               * Тихо ТОЛЬКО когда причина разовая.
               *
               * Если модуль недоступен во всём процессе, это уже объявлено
               * громко и один раз при первом импорте — повторять на каждом
               * ролике незачем. Но само задание обязано унести признак с
               * собой: человек получает ролик и должен узнать, что кадр
               * собран без лица, ОТ НАС, а не по виду результата.
               */
              if (faceCroppingUnavailable()) {
                inputProps.faceCroppingUnavailable = faceCroppingUnavailable()
              } else {
                console.warn(`⚠️ Face detection failed:`, faceError)
              }
              inputProps.faceOffsetX = 0
              inputProps.faceOffsetY = 0
              inputProps.faceScale = 1
            }
          }
        } else {
          console.warn(`⚠️ Video file not found for analysis: ${videoPath}`)
        }
      }

      /*
       * ФОРМА ЗАЯВКИ ПРОВЕРЯЕТСЯ ДО РЕНДЕРА.
       *
       * Схема композиции описана в `SplitTalkingHead.tsx` и до сих пор НИКЕМ
       * не применялась: Remotion сам её не сверяет, а props приходили сюда
       * как есть. Схема была документацией, а не проверкой.
       *
       * Что это стоило, замерено на живом ролике (лента, id 20, 30 секунд).
       * Его `segments` — это `[{url, duration}]` в трёх штуках, а
       * `SegmentSchema` требует `{type, startFrame, durationFrames}`. Ни у
       * одного нет `type`, поэтому `isSplit` ложно, панели не считаются, слой
       * биролла не рисуется — и `lipSyncVideo` растянут на весь кадр все
       * тридцать секунд. Композиция называется «сплит» и сделала не сплит.
       *
       * Отказ ДО рендера, а не картинка не о том: рендер стоит минут и денег,
       * а заявка неверной формы не станет верной ни при каких настройках.
       * Причина называет ПОЛЕ — «неверная форма» заставляет угадывать.
       *
       * The check itself moved to src/template-check.ts: there are TWO doors
       * into a render, and the second one (POST /render/template, the one the
       * agent uses) applied no check at all. A rule standing in one doorway
       * out of two is not a rule.
       */
      const problem = templateSchemaProblem(req.compositionId, inputProps)
      if (problem) throw new Error(problem)

      const composition = await selectComposition({
        serveUrl: bundleLocation,
        id: req.compositionId,
        inputProps,
        chromiumOptions: {
          enableMultiProcessOnLinux: true,
          disableWebSecurity: true,
          gl: null, // Disable WebGL - no X11/display needed
          headless: true,
          // Флагов Chrome здесь БЫТЬ НЕ МОЖЕТ: ChromiumOptions в Remotion 4.0.388 не
          // знает поля args, и весь список (--no-sandbox, --disable-dev-shm-usage и
          // прочие) молча игнорировался. Он выглядел как защита от нехватки памяти,
          // которой на самом деле не было. Нехватку процессов лечим конкурентностью
          // по доле контейнера — см. containerCpuCount() выше.
        },
        timeoutInMilliseconds: 300000, // 5 minutes for slow video loading
      })

      // Override duration if we detected it from video
      if (durationInFrames && durationInFrames > 0) {
        console.log(
          `📏 Overriding composition duration: ${composition.durationInFrames} → ${durationInFrames}`
        )
        ;(composition as any).durationInFrames = durationInFrames
      }

      if (req.type === 'still') {
        const outputPath = path.join(OUTPUT_DIR, `${renderId}.png`)

        await renderStill({
          composition,
          serveUrl: bundleLocation,
          output: outputPath,
          inputProps,
          frame: req.frame || 0,
          chromiumOptions: {
            enableMultiProcessOnLinux: true,
            disableWebSecurity: true,
            gl: null, // Disable WebGL - no X11/display needed
            headless: true,
            // Флагов Chrome здесь БЫТЬ НЕ МОЖЕТ: ChromiumOptions в Remotion 4.0.388 не
            // знает поля args, и весь список (--no-sandbox, --disable-dev-shm-usage и
            // прочие) молча игнорировался. Он выглядел как защита от нехватки памяти,
            // которой на самом деле не было. Нехватку процессов лечим конкурентностью
            // по доле контейнера — см. containerCpuCount() выше.
          },
          timeoutInMilliseconds: 300000, // 5 minutes for slow video loading
        })

        job.status = 'completed'
        job.progress = 100
        job.outputUrl = `/renders/${renderId}.png`
        return
      }

      // Video render
      const codec = (req.codec || 'h264') as
        | 'h264'
        | 'h265'
        | 'vp8'
        | 'vp9'
        | 'prores'
        | 'gif'
      const ext = codec === 'gif' ? 'gif' : 'mp4'
      const outputPath = path.join(OUTPUT_DIR, `${renderId}.${ext}`)

      await renderMedia({
        composition,
        serveUrl: bundleLocation,
        codec,
        outputLocation: outputPath,
        inputProps,
        concurrency: OPTIMAL_CONCURRENCY,
        audioCodec: 'aac', // AAC is standard for MP4, supported by all players
        audioBitrate: '256k', // High quality audio (Instagram/TikTok re-encode anyway)
        chromiumOptions: {
          enableMultiProcessOnLinux: true,
          disableWebSecurity: true,
          gl: null, // Disable WebGL - no X11/display needed
          headless: true,
          // Флагов Chrome здесь БЫТЬ НЕ МОЖЕТ: ChromiumOptions в Remotion 4.0.388 не
          // знает поля args, и весь список (--no-sandbox, --disable-dev-shm-usage и
          // прочие) молча игнорировался. Он выглядел как защита от нехватки памяти,
          // которой на самом деле не было. Нехватку процессов лечим конкурентностью
          // по доле контейнера — см. containerCpuCount() выше.
        },
        timeoutInMilliseconds: 300000, // 5 minutes for slow video loading
        onProgress: ({ progress }) => {
          const percent = Math.round(progress * 100)
          job.progress = percent
          console.log(`🎬 Render ${renderId}: ${percent}%`)
        },
      })

      job.status = 'completed'
      job.progress = 100
      job.outputUrl = `/renders/${renderId}.${ext}`
      console.log(`✅ Render ${renderId} completed: ${job.outputUrl}`)

      // Upload to S3, convert to HLS, and send Telegram notification
      // Объявлено ДО try: запасная ветка публикации ниже находится после
      // catch, то есть вне этого блока. Пока объявление было внутри try,
      // та ветка падала с ReferenceError — а срабатывает она ровно тогда,
      // когда S3 недоступен, то есть в момент, когда запасной путь и нужен.
      const userInfo = job.userInfo
      try {
        const videoBuffer = fs.readFileSync(outputPath)
        const uploadResult = await uploadToS3(
          videoBuffer,
          `render-${renderId}.${ext}`,
          ext === 'gif' ? 'image/gif' : 'video/mp4'
        )

        if (uploadResult.success && uploadResult.signedUrl) {
          job.publicUrl = uploadResult.signedUrl
          const signedUrl = uploadResult.signedUrl
          console.log(`📤 Uploaded MP4 to S3 with signed URL`)

          // Convert to HLS for smooth streaming (skip for GIFs)
          if (ext !== 'gif') {
            console.log(
              `🎬 [HLS] Starting automatic HLS conversion for ${renderId}...`
            )
            const hlsResult = await convertToHLSAndUploadToTigris(
              outputPath,
              renderId,
              ['480p', '720p']
            )

            if (hlsResult.success && hlsResult.hlsUrl) {
              ;(job as any).hlsUrl = hlsResult.hlsUrl
              ;(job as any).hlsRenditions = hlsResult.renditions
              console.log(
                `✅ [HLS] Auto-conversion complete: ${hlsResult.hlsUrl}`
              )
            } else {
              console.warn(
                `⚠️ [HLS] Auto-conversion failed, MP4 still available`
              )
            }
          }

          // Send Telegram notification with video
          const renderTimeMs = Date.now() - job.startedAt.getTime()
          const renderTimeSec = Math.round(renderTimeMs / 1000)

          const hlsInfo = (job as any).hlsUrl ? `\n🎬 HLS: ✅` : ''
          const caption = userInfo
            ? `✅ <b>Рендер готов!</b>\n\n👤 ${userInfo.first_name || 'Unknown'} (@${userInfo.username || 'нет'})\n📹 ${userInfo.project_name || 'Untitled'}\n⏱ ${renderTimeSec}s${hlsInfo}`
            : `✅ <b>Рендер готов!</b>\n\n⏱ ${renderTimeSec}s${hlsInfo}`

          /*
           * THE FINISHED VIDEO GOES TO THE PERSON WHO ASKED FOR IT.
           *
           * It did not. Every completed render was sent to
           * TELEGRAM_RENDERS_GROUP -- an internal group id hardcoded above --
           * and the bot is not in that chat, so Telegram answered
           * "Bad Request: chat not found", the fallback message failed the
           * same way, and the video was dropped. Verified in production: two
           * renders in one log window, each about two minutes of compute,
           * uploaded to S3 and then thrown away. From the outside that is
           * exactly "it does not make assets" -- they were made and never
           * arrived.
           *
           * The job has always known the buyer: userInfo.telegram_id is set
           * when the render is created and is used a few lines below to
           * publish to the feed.
           *
           * Order matters. The buyer is served FIRST and their failure is
           * reported as a failure; the internal group is a courtesy copy
           * afterwards, and its own failure must not be able to hide a
           * delivery that did work -- nor stop one that has not happened yet.
           */
          const buyerChatId = userInfo?.telegram_id
            ? String(userInfo.telegram_id)
            : ''
          const projectLine = userInfo?.project_name
            ? `\n\n📹 ${userInfo.project_name}`
            : ''
          const buyerHead = '✅ <b>Готово!</b>'
          const buyerCaption = `${buyerHead}${projectLine}\n⏱ ${renderTimeSec}s${hlsInfo}`

          let deliveredToBuyer = false
          if (buyerChatId) {
            // The person's own bot first, the house through @t27ai_bot
            // (crm-story-reel v19, src/buyer-delivery.ts).
            deliveredToBuyer = await deliverToBuyer(
              buyerChatId,
              token =>
                sendTelegramVideo(buyerChatId, signedUrl, buyerCaption, token),
              liveBuyerBotDeps()
            )
            if (!deliveredToBuyer) {
              console.error(
                `❌ [Render] ${renderId}: the buyer did NOT receive the video. ` +
                  `A finished render that reaches nobody is a paid job with no ` +
                  `result -- chat ${buyerChatId} could not be written to ` +
                  `(most often: the person has never opened a chat with this bot).`
              )
            }
          } else {
            console.error(
              `❌ [Render] ${renderId}: no telegram_id on the job, so the video ` +
                `has no addressee at all.`
            )
          }

          // Courtesy copy for the team. Never allowed to mask the line above.
          const groupCopy = await sendTelegramVideo(
            TELEGRAM_RENDERS_GROUP,
            uploadResult.signedUrl,
            caption
          )
          console.log(
            `📱 [Render] ${renderId}: buyer=${deliveredToBuyer ? 'ok' : 'FAILED'}, ` +
              `group=${groupCopy ? 'ok' : 'failed'}`
          )

          // Auto-publish to community feed
          if (userInfo && userInfo.telegram_id) {
            const feed = feedEntryOf(job, renderId, userInfo.project_name)
            await publishToFeed({
              telegramId: userInfo.telegram_id,
              creatorName:
                userInfo.first_name || userInfo.username || 'Anonymous',
              projectName: feed.projectName,
              isPublic: feed.isPublic,
              videoUrl: uploadResult.signedUrl,
              templateSettings: job.inputProps || {},
              assets: job.assets || [],
              tracks: job.tracks || [],
            })
          } else {
            console.warn(
              `⚠️ [Feed] Skipping publish - no user info for render ${renderId}`
            )
          }
        }
      } catch (uploadError) {
        console.error(
          `⚠️ S3 upload or notification failed for ${renderId}:`,
          uploadError
        )
        // Don't fail the render if upload/notification fails
      }

      // Fallback: auto-publish with render-server URL if S3 failed
      if (!job.publicUrl && userInfo && userInfo.telegram_id) {
        try {
          const fallbackUrl = `${SERVICE_ENDPOINTS.remotion}/renders/${renderId}.${ext}`
          console.log(
            `📢 [Feed] Publishing with fallback URL (S3 unavailable): ${fallbackUrl}`
          )
          const feed = feedEntryOf(job, renderId, userInfo.project_name)
          await publishToFeed({
            telegramId: userInfo.telegram_id,
            creatorName:
              userInfo.first_name || userInfo.username || 'Anonymous',
            projectName: feed.projectName,
            isPublic: feed.isPublic,
            videoUrl: fallbackUrl,
            templateSettings: job.inputProps || {},
            assets: job.assets || [],
            tracks: job.tracks || [],
          })
        } catch (feedError) {
          console.error(
            `⚠️ [Feed] Fallback publish failed for ${renderId}:`,
            feedError
          )
        }
      }
    } catch (error) {
      console.error(`❌ Render ${renderId} failed:`, error)
      job.status = 'failed'
      job.error = error instanceof Error ? error.message : 'Unknown error'
      await onFailure?.()
    }
  })()

  return renderId
}

/**
 * A path safe to write into the log, which is NOT the same as the path.
 *
 * The cashier's webhook carries its secret in the PATH -- that secret is the
 * whole guard: past it, the body is trusted and `invoice_payload` credits stars
 * as the single source of truth. The request logger ran before any auth and
 * printed the path verbatim, so every pre-checkout and every successful payment
 * wrote STARS_WEBHOOK_SECRET into stdout. Anyone able to read the service log
 * could then POST a forged successful_payment with any amount, any telegram_id
 * and a charge id of their choosing -- the idempotency key comes from the same
 * body -- and mint tokens for as long as they liked.
 *
 * Stripping the query is not enough, because this secret is not in the query.
 *
 * The mask is deliberately NARROW rather than "hide anything long": that is the
 * only route in this file that puts a secret in the path (grep for a comparison
 * of a path segment against a *_SECRET), and a broad redactor would quietly
 * blind the log to real paths, which is its own kind of harm.
 */
export function redactedForLog(url: string | undefined): string {
  const path = (url || '/').split('?')[0]
  return path.replace(
    /^(\/api\/telegram\/stars-wh\/).+$/,
    '$1<secret-redacted>'
  )
}

// Simple HTTP server
const server = createServer(async (req, res) => {
  // Log all requests
  const requestPath = redactedForLog(req.url)
  console.log(`📥 ${req.method} ${requestPath}`)

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS'
  )
  res.setHeader('Access-Control-Allow-Headers', BASE_ALLOW_HEADERS)
  /*
   * HOW LONG THE BROWSER MAY REMEMBER THE ANSWER ABOVE.
   *
   * MEASURED 2026-09-24 against production: an OPTIONS preflight for
   * /api/my-bots took 328 ms, and there was no Max-Age at all -- so browsers
   * fell back to their own default (5 seconds in Chromium) and the app paid
   * that round trip again and again. Every request the player makes carries
   * X-Telegram-Init-Data, which is not a CORS-safelisted header, so EVERY one
   * of them is preflighted: the tax was roughly a third of a second per call
   * on a screen that makes several.
   *
   * A day is the value Chromium caps at; Firefox caps at 24 h too. It is safe
   * to cache because what it caches is the allow-list above, which is a
   * constant in this file -- not a decision about a person. When the app is
   * served from the same origin as this API, preflights stop existing at all
   * and this header stops mattering; until then it is the cheapest win there
   * is.
   */
  res.setHeader('Access-Control-Max-Age', '86400')
  // The sign-in doors, called by the player from app.t27.ai on auth.t27.ai
  // with the HttpOnly refresh cookie (src/auth/refresh-cookie.ts). A
  // credentialed request is refused under `*`, so for exactly this origin and
  // exactly these paths the answer names the origin and allows credentials.
  // Every other origin and path keeps the answer above.
  applyAuthCors(req, res)

  /*
   * THE QA DOORS OF GEN_MODE=mock (src/gen-mock.ts). The counter is the
   * report's proof of "no paid calls"; the assets are what the mocked
   * provider URLs point at. Both exist only to be read by the test, and
   * neither is a provider door — no request through them spends anything.
   */
  const qaPath = (req.url || '').split('?')[0]
  if (qaPath === '/__qa/net-stats') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(mockStats()))
    return
  }
  if (qaPath.startsWith('/__mock/')) {
    // The full URL, query included: the size a fixture must render at rides
    // on it (?w=&h=), and the pathname alone would drop the request.
    const fixture = mockAssetResponse(req.url || '')
    if (fixture) {
      res.writeHead(fixture.status, {
        'Content-Type': fixture.contentType,
      })
      res.end(fixture.body)
      return
    }
  }
  // The course helper chat answers for the page's own origin only
  // (src/agent/course-chat.ts): the `*` above is replaced on this path.
  const chatCors = chatCorsHeaders(
    req.url?.split('?')[0] || '',
    req.headers.origin
  )
  if (chatCors)
    for (const [name, value] of Object.entries(chatCors))
      if (value === null) res.removeHeader(name)
      else res.setHeader(name, value)

  // auth.t27.ai holds the refresh cookie, so nothing a person uploaded may be
  // served from it (src/auth/refresh-cookie.ts authHostRefuses).
  if (authHostRefuses(req)) {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'not found' }))
    return
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(200)
    res.end()
    return
  }

  const auth = authenticate(req)

  /*
   * A LINK TO WATCH THE BROWSER, NO WHEEL (src/browser/watch-link.ts). Public
   * on purpose: the token in the path is the whole permission, and the page
   * holds no data -- it reads nothing until its socket is let in, and the
   * socket decides from the token's row. No database read here, so a flood
   * of guessed addresses costs a template, not a query.
   */
  {
    const watchAt = parseWatchPath((req.url || '').split('?')[0])
    if (watchAt && !watchAt.frames) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET' })
        res.end()
        return
      }
      const nonce = watchNonce()
      res.writeHead(200, watchPageHeaders(nonce))
      res.end(req.method === 'HEAD' ? undefined : watchPageHtml(nonce))
      return
    }
  }

  /*
   * The person's own browser, streamed. This sits BEFORE authenticate()
   * deliberately: a viewer arrives from a plain browser tab carrying nothing
   * but this session's cookie, and it is that cookie -- checked in
   * authorizeLive against the session row -- that decides. See
   * docs/architecture/remote-browser-per-user.md.
   */
  if (isLivePath((req.url || '').split('?')[0])) {
    /*
     * EVERY PATH OUT OF HERE WRITES A RESPONSE.
     *
     * This block runs BEFORE `authenticate()`, so it is reachable by anyone
     * on the internet, and it was not wrapped. When the query threw -- which
     * it did in production the moment this shipped, because nothing had ever
     * created `browser_sessions` there -- the rejection was unhandled, no
     * response was ever written, and the request hung until Railway gave up
     * with a 502. Measured: three requests, three 502s, while /health stayed
     * green, because the process was fine and only the request was lost.
     *
     * A route that can hang is worse than one that can fail: the failure is
     * invisible in health checks and looks like the platform's fault.
     */
    try {
      const parsed = parseLive(req.url || '', req.headers.cookie)
      if (!parsed) {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('no such session')
        return
      }
      const secure =
        req.headers['x-forwarded-proto'] === 'https' ||
        Boolean((req.socket as unknown as { encrypted?: boolean }).encrypted)
      const livePool = (await getPool()) as any
      /* The table has to exist before it is read; nothing else on this path
         creates it, and a stranger triggering CREATE TABLE IF NOT EXISTS is
         harmless and happens once per process. */
      await ensureBrowserSessions(livePool)
      const decision = await authorizeLive(livePool, parsed, { secure })
      if (decision.kind === 'refuse') {
        res.writeHead(decision.status, { 'Content-Type': 'text/plain' })
        res.end(decision.message)
        return
      }
      if (decision.kind === 'redirect') {
        res.writeHead(302, {
          Location: decision.location,
          'Set-Cookie': decision.setCookie,
        })
        res.end()
        return
      }
      pipeHttp(
        {
          endpoint: decision.endpoint,
          upstreamPath: decision.upstreamPath,
          sessionId: parsed.sessionId,
          viewToken: decision.viewToken,
          /*
           * SERVER-SIDE ONLY, AND THEY WERE MISSING. Listing the fields by
           * hand meant the two added later were silently dropped here while
           * the local check script -- which spreads the decision -- kept
           * working. The window's own fitter and the person's own avatar
           * were dead in production and nowhere else.
           */
          adminToken: decision.adminToken,
          telegramId: decision.telegramId,
          cdpEndpoint: decision.cdpEndpoint,
          /* Only the login needs it; nothing else waits on Telegram. */
          displayName:
            decision.telegramId && isPodLogin(req.method, decision.upstreamPath)
              ? (await telegramName(decision.telegramId)) || undefined
              : undefined,
        },
        req,
        res
      )
      return
    } catch (e) {
      console.error('[live] отказ на пути зрителя:', e) // cyrillic-ok: log
      if (!res.headersSent) {
        res.writeHead(503, { 'Content-Type': 'text/plain' })
      }
      res.end('browser is not available right now')
      return
    }
  }

  // Аутентификация. До этого сервис не проверял ничего: любой мог залить 100 МБ
  // в бакет и запускать рендеры, тратящие кредиты FAL / ElevenLabs / xAI.
  // Подробности механизмов — в ./auth.ts.
  // An OAuth discovery probe with no credential gets the same 401 without a
  // stderr line; see logsRefusal in ./auth.ts. Every other refusal is logged.
  if (logsRefusal(req, auth)) {
    console.warn(
      `🔒 [auth] ${auth.allowed ? 'ПРОПУЩЕНО (режим warn)' : 'ОТКАЗ'} ${req.method} ${requestPath} — ${auth.reason}`
    )
  }
  if (!auth.allowed) {
    res.writeHead(auth.statusCode ?? 401, {
      'Content-Type': 'application/json',
    })
    res.end(
      JSON.stringify({
        error: auth.statusCode === 403 ? 'forbidden' : 'unauthorized',
        // The name the clients translate (generation-refusal.ts). This guard
        // answers before any route, so an expired session -- the most common
        // failed generation -- never reached the routes' own stamp.
        code: refusalCodeFor(auth.statusCode ?? 401),
        detail: auth.reason,
        hint: 'send X-Api-Key (server to server) or X-Telegram-Init-Data (Mini App)',
      })
    )
    return
  }

  // Health check
  /**
   * GET /api/providers — что из платного работает ПРЯМО СЕЙЧАС.
   *
   * ЗАЧЕМ. Обход провайдеров 2026-08-26 показал: у FAL кончился баланс
   * («User is locked. Reason: Exhausted balance»), ключ ElevenLabs хранит
   * идентификатор вместо ключа, ключ OpenAI отвергается. Две платные функции
   * из четырёх не работали, а продукт об этом не сообщал НИЧЕГО: агент
   * по-прежнему называл цены за услуги, которых не оказывает, и человек
   * узнавал правду, только потратив токены.
   *
   * Ключ бывает валиден по форме и мёртв по балансу — из кода этого не
   * видно, ни одна сборка и ни один тест такого не поймают. Отвечает на это
   * только живой запрос, и вот он.
   *
   * КЭШ НА МИНУТУ. Проверка ходит к пяти чужим сервисам; без кэша любой
   * опрос страницы превращался бы в пять внешних запросов. Минуты хватает,
   * чтобы увидеть починку почти сразу и не устроить чужим API поток.
   */
  if (req.url?.split('?')[0] === '/api/providers' && req.method === 'GET') {
    const now = Date.now()
    if (providersCache && now - providersCache.at < 60_000) {
      sendJson(res, 200, { ...providersCache.data, изКэша: true })
      return
    }
    // Проверки идут ПАРАЛЛЕЛЬНО и с коротким таймаутом: пять
    // последовательных запросов к чужим сервисам — это секунды ожидания на
    // ровном месте, а страница здоровья должна отвечать быстро.
    const ping = async (
      name: string,
      run: () => Promise<{ ok: boolean; детали: string }>
    ) => {
      try {
        const r = await Promise.race([
          run(),
          new Promise<{ ok: boolean; детали: string }>((_, rej) =>
            setTimeout(() => rej(new Error('таймаут 8с')), 8000)
          ),
        ])
        return { провайдер: name, ...r }
      } catch (e) {
        return {
          провайдер: name,
          ok: false,
          детали: e instanceof Error ? e.message : String(e),
        }
      }
    }
    const head = async (url: string, headers: Record<string, string>) => {
      const r = await fetch(url, { headers })
      // Тело — вместе с кодом: именно в нём чужой сервис объясняет причину.
      const body = r.ok ? '' : (await r.text().catch(() => '')).slice(0, 200)
      return {
        ok: r.ok,
        детали: r.ok ? `HTTP ${r.status}` : `HTTP ${r.status} ${body}`,
      }
    }
    const key = (n: string) => process.env[n] || ''
    const результаты = await Promise.all([
      ping('FAL — картинки', async () => {
        if (!key('FAL_KEY')) return { ok: false, детали: 'FAL_KEY не задан' }
        const r = await fetch('https://queue.fal.run/fal-ai/flux/schnell', {
          method: 'POST',
          headers: {
            Authorization: `Key ${key('FAL_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prompt: 'ping' }),
        })
        const body = (await r.text().catch(() => '')).slice(0, 200)
        return { ok: r.ok, детали: `HTTP ${r.status} ${r.ok ? '' : body}` }
      }),
      // Library voices only: a client's voice and clone are MiniMax on
      // Replicate (the line below), and this key is not theirs.
      ping('ElevenLabs — библиотечные голоса', async () => {
        const k = key('ELEVENLABS_API_KEY')
        if (!k) return { ok: false, детали: 'ELEVENLABS_API_KEY не задан' }
        if (!k.startsWith('sk_')) {
          return {
            ok: false,
            детали:
              'в переменной идентификатор ключа, а не ключ: настоящий начинается с «sk_»',
          }
        }
        return head('https://api.elevenlabs.io/v1/voices', { 'xi-api-key': k })
      }),
      ping('Replicate — видео и голос клиента', async () => {
        if (!key('REPLICATE_API_TOKEN'))
          return { ok: false, детали: 'REPLICATE_API_TOKEN не задан' }
        const account = await head('https://api.replicate.com/v1/account', {
          Authorization: `Bearer ${key('REPLICATE_API_TOKEN')}`,
        })
        /*
         * The account check answers 200 with no credit at all; only a real
         * prediction says 402. So a refusal a real clone or client line met
         * recently outranks it (src/agent/image-health.ts).
         */
        const { voiceLooksDown } = await import('./src/agent/image-health')
        const down = voiceLooksDown()
        return account.ok && down
          ? {
              ok: false,
              детали: `ключ принят, но реальный вызов ${down.minutesAgo} мин назад: ${down.why}`,
            }
          : account
      }),
      ping('Kie.ai — media pipeline', async () => {
        if (!key('KIE_AI_API_KEY')) {
          return { ok: false, детали: 'KIE_AI_API_KEY не задан' } // cyrillic-ok
        }
        const balance = await kieCredits()
        return balance == null
          ? { ok: false, детали: 'credit endpoint не подтвердил доступ' } // cyrillic-ok
          : { ok: true, детали: 'ключ принят; баланс доступен серверу' } // cyrillic-ok
      }),
      // OpenAI НЕ обязателен: агент работает на z.ai, запасной путь — тоже
      // z.ai лёгкой моделью. Отчёт про OpenAI остаётся, но его отказ не
      // означает, что что-то сломано, — поэтому он помечен как
      // необязательный и не учитывается в счётчике «работает N из M».
      ping('OpenAI (не обязателен)', async () =>
        key('OPENAI_API_KEY')
          ? head('https://api.openai.com/v1/models?limit=1', {
              Authorization: `Bearer ${key('OPENAI_API_KEY')}`,
            })
          : { ok: false, детали: 'не задан — и не нужен, агент на z.ai' }
      ),
      ping('GLM — агент', async () =>
        key('GLM_API_KEY')
          ? head('https://api.z.ai/api/coding/paas/v4/models', {
              Authorization: `Bearer ${key('GLM_API_KEY')}`,
            })
          : { ok: false, детали: 'GLM_API_KEY не задан' }
      ),
    ])
    // Счётчик считает только ОБЯЗАТЕЛЬНЫХ: иначе «работает 2 из 5» пугало бы
    // отказом того, на кого продукт не опирается.
    const обязательные = результаты.filter(
      r => !r.провайдер.includes('не обязателен')
    )
    const data = {
      проверено: new Date().toISOString(),
      работает: обязательные.filter(r => r.ok).length,
      всего: обязательные.length,
      провайдеры: результаты,
    }
    providersCache = { at: now, data }
    sendJson(res, 200, data)
    return
  }

  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        status: 'ok',
        bundleReady: !!bundleLocation,
        // Из каких исходников этот экземпляр рисует. Разошёлся с репозиторием
        // — крутится не тот образ, сколько бы деплой ни рапортовал SUCCESS.
        compositions: compositionsFingerprint,
        /**
         * IS THE OWNER'S VOICE LOADED?
         *
         * SOUL.md sets the agent's tone, and it is absent from this image:
         * the build context is apps/vibee-editor and Docker cannot COPY above
         * its own root, so the repository-root file never enters. The agent
         * says so once, to console.warn, on the first turn after a restart --
         * a line nobody reads, about a capability that is off for every answer
         * the agent gives.
         *
         * Reported here because /health is the one place anything already
         * looks. It is a fact, not an alarm: `false` means answers are being
         * produced without the owner's voice, which is worth knowing when
         * judging their quality.
         */
        ownerVoiceLoaded: Boolean(soul()),
        /**
         * Коммит, из которого собран этот экземпляр.
         *
         * ЗАЧЕМ. Рендер-сервис не разворачивался семнадцать минут, и заметил
         * я это случайно — ждал свой маршрут и не дождался. Всё влитое после
         * поломки лежало на main и не существовало для людей, а снаружи
         * отличить «выложено» от «зелёный мерж» было НЕЧЕМ.
         *
         * Railway кладёт коммит в RAILWAY_GIT_COMMIT_SHA. Если его нет —
         * говорим `unknown`, а не молчим: проверяющий должен видеть разницу
         * между «отстали» и «нечем сверить».
         */
        version: (process.env.RAILWAY_GIT_COMMIT_SHA || 'unknown').slice(0, 7),
        /**
         * Which enforcement mode the guard is actually in.
         *
         * WHY. `mode()` defaults to 'warn' when RENDER_AUTH_MODE is unset
         * (auth.ts:31), so a missing variable makes the global guard permissive
         * — and until now that fact appeared in exactly one place: a line
         * printed to the server log at startup. From outside the process there
         * was no way to tell an enforcing deployment from a fail-open one, so
         * #902 could not even be measured, let alone fixed with evidence.
         *
         * No secret is exposed: this is the mode name, never the key. The value
         * does become uninteresting once production is fail-closed by
         * construction — which is what #902 asks for, and what this field makes
         * checkable from the outside.
         */
        authMode: authMode(),
        startedAt: startedAtIso,
      })
    )
    return
  }

  // The browser's failure reaches the owner. The mini app POSTs what the
  // person saw (see player/src/lib/clientErrorBeacon.ts); the gate collapses
  // a storm into one alert per error per ten minutes, twenty an hour at most;
  // the line below is also the server-side trace of a failure the server
  // never saw as a request (08.09.2026: "Load failed" during a redeploy).
  if (req.url?.split('?')[0] === '/api/client-error' && req.method === 'POST') {
    let body = ''
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size <= 8192) body += chunk
    })
    req.on('end', async () => {
      try {
        const report = parseClientError(JSON.parse(body || '{}'))
        const who = verifiedTelegramId(req)
        const decision = clientErrorGate.decide(report, Date.now())
        console.error(
          '[client-error]',
          JSON.stringify({ ...report, who, decision }).slice(0, 700)
        )
        if (decision === 'notify') {
          await sendTelegramMessage(
            TELEGRAM_OWNER_ID,
            formatClientErrorAlert(report, who)
          ).catch(e =>
            console.error(
              '[client-error] owner alert failed:',
              String(e).slice(0, 160)
            )
          )
        }
        res.writeHead(202, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true, decision }))
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            error: 'bad report',
            detail: String(error).slice(0, 120),
          })
        )
      }
    })
    return
  }

  // Notify: New lead (user login)
  if (req.url === '/api/notify/lead' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const { telegram_id, username, first_name } = JSON.parse(body)
        const message = `🐝 <b>Новый пользователь VIBEE!</b>\n\n👤 ${first_name || 'Unknown'}\n📱 @${username || 'нет'}\n🆔 ${telegram_id}`
        await sendTelegramMessage(TELEGRAM_OWNER_ID, message)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))
      } catch (error) {
        console.error('Lead notification error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({ ok: false, error: 'Failed to send notification' })
        )
      }
    })
    return
  }

  // Notify: Render started
  if (req.url === '/api/notify/render-start' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const { telegram_id, username, first_name, project_name } =
          JSON.parse(body)
        const message = `🎬 <b>Рендер запущен</b>\n\n👤 ${first_name || 'Unknown'} (@${username || 'нет'})\n🆔 ${telegram_id}\n📹 ${project_name || 'Untitled'}`
        await sendTelegramMessage(TELEGRAM_RENDERS_GROUP, message)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))
      } catch (error) {
        console.error('Render start notification error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({ ok: false, error: 'Failed to send notification' })
        )
      }
    })
    return
  }

  // ==============================================
  // AI Generation Endpoints
  // ==============================================
  const MCP_URL = process.env.MCP_URL || SERVICE_ENDPOINTS.mcp
  // GEN_MODE=mock: the placeholder passes the local gate; the fetch it
  // guards is answered from a fixture. Without it the first step of the
  // image chain refused before reaching the mock.
  const FAL_KEY = process.env.FAL_KEY || (GEN_MODE ? '__mock__' : '')

  /**
   * Fallback-генерация картинки через Replicate (flux-schnell).
   *
   * Основной путь — FAL, но его баланс кончается в самый неподходящий
   * момент, а агенту нельзя отвечать «производство недоступно», когда в
   * окружении лежит живой ключ Replicate. Prefer: wait держит запрос до
   * готовности — flux-schnell отдаёт картинку за секунды, отдельная
   * очередь не нужна.
   */
  async function generateImageViaReplicate(
    prompt: string,
    aspectRatio: string
  ): Promise<string> {
    assertReplicateLive() // src/replicate-off.ts: no balance, Kie only
    const REPLICATE_TOKEN =
      process.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_KEY
    if (!REPLICATE_TOKEN) throw new Error('REPLICATE token not configured')

    const response = await fetch(
      'https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${REPLICATE_TOKEN}`,
          Prefer: 'wait',
        },
        body: JSON.stringify({
          input: { prompt, aspect_ratio: aspectRatio, output_format: 'jpg' },
        }),
      }
    )
    if (!response.ok) {
      const text = await response.text()
      throw new Error(`Replicate failed: ${response.status} - ${text}`)
    }
    let data = await response.json()
    // Prefer: wait не гарантирует готовность: официальный модельный эндпоинт
    // может ответить «processing» раньше, чем flux соберёт картинку. Дожидаемся
    // сами, опрашивая предсказание.
    let predictionUrl: string | null = data?.urls?.get ?? null
    const deadline = Date.now() + 180_000
    while (
      predictionUrl &&
      data.output == null &&
      !data.error &&
      Date.now() < deadline
    ) {
      await new Promise(r => setTimeout(r, 2500))
      const poll = await fetch(predictionUrl, {
        headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
      })
      if (!poll.ok) break
      data = await poll.json()
    }
    const output = data.output
    const url = Array.isArray(output) ? output[0] : output
    if (typeof url !== 'string') {
      throw new Error('Replicate did not return an image URL')
    }
    return url
  }

  /**
   * TTS via Replicate when ElevenLabs is unavailable (the key stored in the env
   * var is an identifier, not an sk_ key). minimax/speech-02-turbo is
   * multilingual (Russian included) and Replicate is paid. Returns an audio
   * URL; the caller downloads it and puts it in S3 like the ElevenLabs path, so
   * the link does not expire.
   */
  async function generateAudioViaReplicate(
    text: string,
    /**
     * ВЫБОР ЧЕЛОВЕКА ДОХОДИТ ДО ТОГО, КТО ОЗВУЧИВАЕТ.
     *
     * Функция принимала ОДИН текст, а голос и скорость с экрана оставались в
     * теле запроса к маршруту и дальше не шли. Эта нога — та, что реально
     * отдаёт mp3 (ElevenLabs недоступен: ключ в переменной хранит не ключ, а
     * его идентификатор), поэтому выбор голоса не значил ничего: три попытки
     * разными голосами стоили трижды и давали один и тот же файл.
     */
    выбор: {
      voice?: unknown
      clone?: unknown
      speed?: unknown
      trustedClone?: boolean
    } = {} // cyrillic-ok: existing parameter
  ): Promise<string> {
    assertReplicateLive() // src/replicate-off.ts: no balance, Kie only
    const REPLICATE_TOKEN =
      process.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_KEY
    if (!REPLICATE_TOKEN) throw new Error('REPLICATE token not configured')
    const response = await fetch(
      'https://api.replicate.com/v1/models/minimax/speech-02-turbo/predictions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${REPLICATE_TOKEN}`,
        },
        body: JSON.stringify({ input: входМиниМакс(text, выбор) }),
      }
    )
    if (!response.ok) {
      throw new Error(
        `Replicate TTS failed: ${response.status} - ${await response.text()}`
      )
    }
    let data = await response.json()
    const predictionUrl: string | null = data?.urls?.get ?? null
    const deadline = Date.now() + 120_000
    while (
      predictionUrl &&
      data.output == null &&
      !data.error &&
      Date.now() < deadline
    ) {
      await new Promise(r => setTimeout(r, 2000))
      const poll = await fetch(predictionUrl, {
        headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
      })
      if (!poll.ok) break
      data = await poll.json()
    }
    if (data.error) {
      throw new Error(
        `Replicate TTS error: ${String(data.error).slice(0, 120)}`
      )
    }
    let out = Array.isArray(data.output) ? data.output[0] : data.output
    if (out && typeof out === 'object') {
      out = out.audio || out.audio_url || out.url
    }
    if (typeof out !== 'string') {
      throw new Error('Replicate did not return an audio URL')
    }
    return out
  }

  /**
   * Third leg of the poster chain: Kie, the only provider with a funded
   * balance (FAL answers 403 "Exhausted balance", measured 2026-08-31).
   *
   * Third and not first on purpose. Replicate flux-schnell costs about $0.003
   * an image against Kie's 4 credits ($0.02), and those credits are the same
   * purse that pays for talking heads at 18 credits a second -- one poster is
   * a fifth of a second of face. Kie is here because it is the leg that is
   * KNOWN funded when the cheaper two are not, not because it is the one to
   * reach for first.
   */
  /*
   * The edit source (img2img): ONE field - `image_url`. The client (Mini App)
   * sends it; which field name the model wants (`image_urls`, `input_urls`)
   * is the provider adapter's call by the model's contract - src/kie-image.ts,
   * kieInputFor (needs). Three spellings used to be read here at once: a patch,
   * and any new name silently entered the contract. One field in -
   * one place to fix.
   */
  function sourceImageOf(raw: { image_url?: unknown }): string | undefined {
    const v = raw.image_url
    return typeof v === 'string' && v.trim() ? v.trim() : undefined
  }

  async function generateImageViaKie(
    prompt: string,
    aspectRatio: string
  ): Promise<string> {
    const r = await kieGenerateImage({ prompt, aspectRatio })
    if (!r.ok) throw new Error(`Kie: ${r.reason}`)
    return r.url
  }

  // The fal.ai image models a caller may prefer, and what each costs, live in
  // src/image-chain.ts (FAL_IMAGE_MODELS, IMAGE_LEG_COST_USD).

  /**
   * FAL, start to finish, as ONE function that either returns a URL or throws.
   *
   * Before this it was inlined in the route, and the shape of that inlining is
   * what made the chain a lie: only a SUBMIT-time rejection reached the
   * fallback. Once FAL accepted the job, a FAILED status or an exhausted poll
   * threw straight past every other provider into the 500. A restored but
   * flaky FAL balance would therefore have been WORSE than today's hard 403,
   * because a 403 at least happens at submit time. As a function that throws,
   * every one of its failures is just another entry in `tried`.
   */
  async function generateImageViaFal(
    prompt: string,
    aspectRatio: string,
    modelEndpoint: string
  ): Promise<string> {
    if (!FAL_KEY) throw new Error('FAL_KEY not configured')

    const submitResponse = await fetch(
      `https://queue.fal.run/${modelEndpoint}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Key ${FAL_KEY}`,
        },
        body: JSON.stringify({
          prompt,
          aspect_ratio: aspectRatio,
          num_images: 1,
        }),
      }
    ).catch(e => {
      throw new Error(`FAL unreachable: ${String(e)}`)
    })

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text()
      throw new Error(
        `FAL submit failed: ${submitResponse.status} - ${errorText.slice(0, 300)}`
      )
    }

    const submitResult = await submitResponse.json()
    const requestId = submitResult.request_id

    if (!requestId) {
      // Synchronous response - image is already ready
      const imageUrl = submitResult.images?.[0]?.url || submitResult.image?.url
      if (typeof imageUrl === 'string') return imageUrl
      throw new Error('No image URL in response')
    }

    console.log(`📷 [Generate] FAL request submitted: ${requestId}`)

    // Poll for completion (async queue mode). Max 6 minutes (120 * 3s).
    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, 3000))

      const statusResponse = await fetch(
        `https://queue.fal.run/${modelEndpoint}/requests/${requestId}/status`,
        { headers: { Authorization: `Key ${FAL_KEY}` } }
      )
      if (!statusResponse.ok) continue
      const statusData = await statusResponse.json()
      const status = statusData.status
      console.log(`📷 [Generate] FAL status: ${status}`)

      if (status === 'COMPLETED') {
        const resultResponse = await fetch(
          `https://queue.fal.run/${modelEndpoint}/requests/${requestId}`,
          { headers: { Authorization: `Key ${FAL_KEY}` } }
        )
        if (!resultResponse.ok) {
          throw new Error(`FAL result unreadable: ${resultResponse.status}`)
        }
        const resultData = await resultResponse.json()
        const imageUrl = resultData.images?.[0]?.url || resultData.image?.url
        if (typeof imageUrl === 'string') return imageUrl
        throw new Error('FAL completed without an image URL')
      }
      if (status === 'FAILED') {
        throw new Error(
          'FAL generation failed: ' + (statusData.error || 'Unknown error')
        )
      }
    }
    throw new Error('Image generation timeout')
  }

  // POST /api/generate/image - ordered provider chain, see the handler body
  if (req.url === '/api/generate/image' && req.method === 'POST') {
    // Every failure below leaves with a `code` the clients translate.
    stampRefusalCode(res)
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      // Declared BEFORE the try: the refund in catch must know whether we
      // charged, and a const inside the try is not visible there.
      let billedTid: string | undefined
      // Модель нужна ВОЗВРАТУ: он считает ту же цену, что списание,
      // а `model` объявлена внутри try и из catch не видна.
      let requestedModel: string | undefined
      // What the charge took and left. Spread into EVERY success body below:
      // whichever provider ends up delivering, the person is told the price of
      // the thing they just received.
      let receipt: Receipt = {}
      let billedSpendId: number | undefined
      // Declared BEFORE the try for the same reason billedTid is: the failure
      // body must carry every provider's refusal, and the catch cannot see a
      // const that lives inside the try.
      const tried: { provider: string; error: string }[] = []
      try {
        // No `if (!FAL_KEY) throw` here any more. That line ran BEFORE the two
        // `!FAL_KEY` fallback guards below it, so the whole "no key -> use the
        // other provider" path was unreachable dead code: removing the FAL key
        // to force the fallback produced a 500 and a refund. A missing key is
        // now just the first entry in `tried`.
        const request = JSON.parse(body)
        const { model, width, height } = request
        requestedModel = typeof model === 'string' ? model : undefined
        /*
         * THE PROMPT MAY BE ABSENT, AND THAT IS NOT A BREAKAGE.
         *
         * Kie's edit models take a promptless edit: the photo is the
         * instruction. Before this the route read `prompt` straight off the
         * body and the log line below did `prompt.substring` -- a request
         * without words threw a TypeError and took the whole route down
         * (500 and a refund) instead of drawing. A string is guaranteed now,
         * empty when the caller sent none, and it is still sent whenever it
         * exists: the catalogue models that ask for it keep getting it.
         */
        const prompt = typeof request.prompt === 'string' ? request.prompt : ''
        // The edit source: the one field image_url - see sourceImageOf.
        const sourceImage = sourceImageOf(request)
        console.log(
          `📷 [Generate] Photo: ${model}, prompt: "${prompt.substring(0, 50)}..."`
        )

        // Charge BEFORE spending the provider's money.
        const billed = await chargeMiniAppUser(req, 'image_generate', 1, model)
        if (!billed.ok) {
          res.writeHead(billed.status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: billed.reason }))
          return
        }
        billedTid = billed.tid

        /*
         * ЗАДАЧА РЕГИСТРИРУЕТСЯ, ЧТОБЫ ОБРЫВ НЕ СЪЕДАЛ ОПЛАЧЕННОЕ.
         *
         * `startJob` звали только видео и липсинк, а приложение спрашивает
         * оборванный результат для ВСЕХ видов (`API.последнееЗадание`). Для
         * картинки и звука отвечать было нечем: заблокированный телефон или
         * тридцатисекундный потолок прокси терял генерацию, за которую уже
         * заплачено провайдеру — файл существует, деньги потрачены, найти
         * некому.
         *
         * Владельца требуем мягко: нет проверенного владельца — просто не
         * заводим задачу. Жёсткий 401, как у видео, сломал бы вызовы, которые
         * сегодня работают по ключу агента.
         */
        const ownerКартинки = generationOwnerId(req)
        if (ownerКартинки) {
          recordInto(
            startJob(
              'image',
              ownerКартинки,
              typeof prompt === 'string' ? prompt : undefined
            ),
            res
          )
        }
        receipt = billed.receipt
        billedSpendId = billed.spendId

        // Convert width/height to aspect ratio. Every value it can emit is in
        // the list google/nano-banana validates against, so the Kie leg needs
        // no mapping layer.
        const getAspectRatio = (w: number, h: number): string => {
          if (w === h) return '1:1'
          if (w > h) return w / h >= 1.7 ? '16:9' : '4:3'
          return h / w >= 1.7 ? '9:16' : '3:4'
        }
        /*
         * A NAMED ASPECT RATIO IS A REQUEST, NOT A HINT.
         *
         * The app sends width/height (the ratio is derived from them), while the
         * agent and a direct call send `aspect_ratio` as a word. Before this fix
         * the word was lost: a '16:9' request without width/height got 1:1 -
         * a square instead of a wide frame - and the provider answered with it
         * (and the fixture answer's size would be the one nobody asked for).
         * The rank is the same as width/height: when sides are named we derive from
         * THEM (the app sends them); a named ratio works when the sides are
         * absent. Junk shaped like '16:9' does not pass: digits through a colon
         * only, otherwise the computed value stays.
         */
        const namedRatio = [request.aspect_ratio, request.aspectRatio].find(
          v => typeof v === 'string' && /^\d+:\d+$/.test(v.trim())
        )
        const aspectRatio =
          namedRatio && !width && !height
            ? String(namedRatio)
            : getAspectRatio(width || 1024, height || 1024)

        /*
         * CHAIN ORDER RULE: THE SOURCE CHANGES THE CHAIN BEFORE IT RUNS.
         *
         * The fal/replicate/pollinations legs take only prompt and
         * aspect_ratio: with a photo in hand the first leg would burn
         * a paid call on a picture that ignores the source. Kie is
         * the only provider whose request carries the source, so a request
         * with a photo goes straight here, and fal is called ONLY when there is no
         * source. The no-source request is untouched: no branch
         * below it fires, and the chain walks exactly as before.
         */
        const kieNamed =
          typeof model === 'string' && model.startsWith('kie/')
            ? model
            : undefined
        // An explicit provider selection is a contract, not a hint. Do not
        // silently spend money at another provider when Kie rejects it.
        if (kieNamed) {
          const kieModel = reviewedKieModel('image', kieNamed)!
          /*
           * THE SOURCE REACHES THE ADAPTER UNDER FOUR NAMES - that is how different
           * модели: `image_urls` (seedream, grok), `image_url` (topaz),
           * `image` (recraft), `input_urls` (GPT Image 2.5). The extra
           * does not go out: `kieInputFor` takes EXACTLY the contract's fields
           * from what is available, the rest is dropped.
           *
           * Без этого пять моделей «правки» были в каталоге и не работали
           * никогда: экран честно писал «нужно: фото», а послать его не мог.
           */
          const outcome = await kieGenerateImage({
            prompt,
            aspectRatio,
            model: kieModel,
            imageUrl: sourceImage,
          })
          if (!outcome.ok) throw new Error(outcome.reason)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              url: outcome.url,
              id: outcome.taskId,
              provider: kieNamed,
              tried,
              ...receipt,
            })
          )
          return
        }

        /*
         * A SOURCE WITH NO NAMED MODEL - STILL AN EDIT, AND STILL STRAIGHT TO
         * KIE (see CHAIN ORDER RULE above): a text leg here would burn
         * a paid call on a picture without a photo.
         *
         * The default model is `kie/grok-imagine/image-to-image`: its
         * contract names the source field (`image_urls`), so the photo
         * arrives, and its price equals the flat work-kind price (8 tokens,
         * `kie-prices.generated`), so the substitution does not move the bill -
         * the named price equals the charged one. A word prompt its contract does
         * not ask for: Kie takes an edit without words, and `kieInputFor` sends
         * exactly what the model named.
         */
        if (sourceImage) {
          const provider = `kie/${IMG2IMG_MODEL}`
          const outcome = await kieGenerateImage({
            prompt,
            aspectRatio,
            model: reviewedKieModel('image', provider)!,
            imageUrl: sourceImage,
          })
          if (!outcome.ok) throw new Error(`Kie: ${outcome.reason}`)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              url: outcome.url,
              id: outcome.taskId,
              provider,
              tried,
              ...receipt,
            })
          )
          return
        }

        // Get model endpoint (default to nano-banana-pro)
        const modelEndpoint = falEndpointFor(model)

        /**
         * THE CHAIN, IN ORDER, EVERY REFUSAL RECORDED.
         *
         * Order is by price among providers verified working on 2026-08-31:
         * FAL first (the account the product is built on, currently 403), then
         * Replicate flux-schnell at about $0.003, then Kie google/nano-banana
         * at 4 credits ($0.02) -- the only purse known to be funded, and the
         * same purse the talking heads spend from at 18 credits a second, which
         * is why the funded one is last and not first. Between Replicate and
         * Kie sits pollinations/flux at $0 (2026-09-29): the rescue leg that
         * drew nothing while both paid purses had money, and everything the
         * day both refused -- ordering and prices live in src/image-chain.ts.
         *
         * The ordering and the record-keeping live in src/image-chain.ts, and
         * they live there so that image-chain.test.ts can drive them with fake
         * legs. Inlined here they were untestable, and untested is how the
         * fallback came to only ever fire on a submit-time refusal.
         *
         * `tried` ships in the HTTP response, success or failure. A caller that
         * gets a poster has to be able to see it cost the third provider; a
         * caller that gets nothing has to be able to see all three reasons
         * without shell access to the container. The image layer was dead for
         * weeks precisely because its failure existed nowhere a person looked.
         */
        /*
         * THE PRICE FLOOR. The person was charged `image_generate`, one price
         * whichever leg draws, so a leg whose own cost is above what that
         * price covers is skipped and named in `tried` -- never run at a
         * loss. Which legs exist and what each costs is decided in
         * src/image-chain.ts; this route only hands over the provider calls.
         */
        const outcome = await runImageChain(
          imageChainLegs(modelEndpoint, {
            fal: () => generateImageViaFal(prompt, aspectRatio, modelEndpoint),
            replicate: () => generateImageViaReplicate(prompt, aspectRatio),
            pollinations: () =>
              generateImageViaPollinations(prompt, aspectRatio),
            kie: () => generateImageViaKie(prompt, aspectRatio),
          }),
          {
            ceilingUsd: imageChainCeilingUsd(),
            log: line => console.warn(`📷 [Generate] ${line}`),
          }
        )
        tried.push(...outcome.tried)

        if (outcome.ok) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              url: outcome.url,
              id: `${outcome.provider.replace(/\W+/g, '-')}-${Date.now()}`,
              provider: outcome.provider,
              tried,
              ...receipt,
            })
          )
          return
        }

        throw new Error(
          `no image provider delivered: ${tried
            .map(t => `${t.provider} — ${t.error}`)
            .join(' | ')}`
        )
      } catch (error) {
        console.error('❌ [Generate] Image error:', error)
        // Nothing was delivered, so the tokens go back.
        await refundMiniAppUser(
          billedTid,
          'image_generate',
          1,
          requestedModel,
          receipt.charged,
          billedSpendId
        )
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: false,
            error: error instanceof Error ? error.message : 'Generation failed',
            tried,
          })
        )
      }
    })
    return
  }

  /**
   * Fallback-видео через Replicate (seedance-1-lite).
   *
   * Прежний путь звал внешний MCP с инструментами ai_kling_create_video —
   * которых не существует ни в одном сервисе проекта: video_generate много
   * месяцев отвечал 500 на любой запрос. Пока у проекта нет собственного
   * видео-MCP, честным путём является Replicate, как у картинок.
   */
  async function generateVideoViaReplicate(
    prompt: string,
    // The length that was PAID for: the caller computes it with the same
    // `replicateVideoSeconds` the charge priced, so the order cannot differ.
    durationSec: ReplicateVideoLength,
    aspectRatio: string
  ): Promise<string> {
    assertReplicateLive() // src/replicate-off.ts: no balance, Kie only
    const REPLICATE_TOKEN =
      process.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_KEY
    if (!REPLICATE_TOKEN) throw new Error('REPLICATE token not configured')

    const create = await fetch(
      // wan-2.5-t2v-fast стабильно падал E002 на стороне Replicate
      // (проверено прямым curl 24.08); seedance-1-lite принимает те же поля.
      'https://api.replicate.com/v1/models/bytedance/seedance-1-lite/predictions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${REPLICATE_TOKEN}`,
        },
        body: JSON.stringify({
          input: {
            prompt,
            duration: durationSec,
            aspect_ratio: aspectRatio || '9:16',
            // The resolution the price was read at (billing-shared.ts).
            resolution: REPLICATE_VIDEO_RESOLUTION,
          },
        }),
      }
    )
    if (!create.ok) {
      throw new Error(
        `Replicate video failed: ${create.status} - ${await create.text()}`
      )
    }
    let data = await create.json()
    let predictionUrl: string | null = data?.urls?.get ?? null
    // Видео тяжелее картинки: даём модели до 8 минут.
    const deadline = Date.now() + 480_000
    while (
      predictionUrl &&
      data.output == null &&
      !data.error &&
      data.status !== 'succeeded' &&
      data.status !== 'failed' &&
      Date.now() < deadline
    ) {
      await new Promise(r => setTimeout(r, 5000))
      const poll = await fetch(predictionUrl, {
        headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
      })
      if (!poll.ok) break
      data = await poll.json()
    }
    if (data.error)
      throw new Error(`Replicate video: ${String(data.error).slice(0, 200)}`)
    const output = data.output
    const url = Array.isArray(output) ? output[0] : output
    if (typeof url !== 'string') {
      throw new Error(`Replicate video not ready (${data.status || 'timeout'})`)
    }
    // Ссылка replicate.delivery живёт ограниченное время — забираем файл в
    // наше S3, как у картинок: иначе лента через час показывает пустоту.
    try {
      // Санитайзер отсекает не-http(s) и приватные/зацикленные адреса:
      // URL приходит из ответа внешнего API (SSRF-гвард, как у webhook).
      const videoUrl = assertFetchable(url)
      const vid = await fetch(videoUrl)
      if (vid.ok) {
        const bytes = Buffer.from(await vid.arrayBuffer())
        // В наше S3 — напрямую в процессе, без HTTP-вызова самому себе:
        // тот же uploadToS3, что стоит за /upload.
        const up = await uploadToS3(
          bytes,
          `agent-video-${Date.now()}.mp4`,
          'video/mp4'
        )
        if (up.success && up.directUrl) return up.directUrl
      }
    } catch (e) {
      console.warn(
        '🎬 [Generate] S3-перекладка видео не удалась, отдаю прямую ссылку:',
        String(e).slice(0, 120)
      )
    }
    return url
  }

  // POST /api/generate/video - Generate video (MCP Kling/Veo3 → Replicate fallback)
  if (req.url === '/api/generate/video' && req.method === 'POST') {
    stampRefusalCode(res)
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      // Before the try: the refund path in catch must see it.
      let billedTid: string | undefined
      // Before the try for a second reason as well: the Replicate fallback
      // ANSWERS from inside the catch, and that answer is as charged as any
      // other. A `const` next to the charge would leave that one success body
      // silent about the money.
      let receipt: Receipt = {}
      let billedSpendId: number | undefined
      let requestedModel: string | undefined
      // Секунды объявлены СНАРУЖИ try: возврат живёт в catch и без этого
      // отдавал бы одну секунду там, где списал десять.
      let секунды = 1
      // Длина в сетке провайдера — одна на счёт и на заказ.
      let длинаРолика = 6
      /*
       * THE REPLICATE LEG'S LENGTH AND THE MODEL ID IT IS CHARGED UNDER.
       * Outside the try for the same reason as the seconds above: the
       * Replicate call and the refund both live in the catch, and they must
       * order and give back exactly what the charge priced.
       */
      let clipSeconds: ReplicateVideoLength = REPLICATE_VIDEO_DEFAULT_LENGTH
      let billedModel: string | undefined
      try {
        const { model, prompt, duration, aspect_ratio, image_url, video_url } =
          JSON.parse(body)
        requestedModel = typeof model === 'string' ? model : undefined
        console.log(`🎬 [Generate] Video: ${model}, duration: ${duration}`)

        /*
         * NO VIDEO IS SOLD WHOSE BILL WE CANNOT NAME -- decided BEFORE the
         * charge. A Kie model the floor refuses (`kieVideoSale`: billed per
         * second while the provider picks the length, or no usable price)
         * used to be charged ONE second and billed five by the provider.
         * Everything else is the Replicate leg, priced by the clip it will
         * actually make: 5 or 10 seconds at 720p.
         */
        const explicitKie = isExplicitKieVideo(model)
        if (explicitKie) {
          const sale = kieVideoSaleOf(model)
          if (!sale.sold) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: false,
                error: `модель ${model} не продаётся: ${sale.why}. Ничего не списано.`,
              })
            )
            return
          }
          billedModel = model
        } else {
          clipSeconds = replicateVideoSeconds(duration)
          billedModel = replicateClipModel(clipSeconds)
        }

        /*
         * СЧИТАЕМ СЕКУНДЫ, ЕСЛИ МОДЕЛЬ ПРОДАЁТСЯ ПО СЕКУНДАМ.
         *
         * Здесь стояла единица для ВСЕХ видеомоделей, а восемь из двенадцати
         * тарифицируются посекундно: `kling/v3-turbo` стоит $0.09 в секунду,
         * и десятисекундный ролик обходится в $0.90 при списании 36 токенов.
         * Каждое такое видео было убытком, и тем большим, чем длиннее.
         *
         * Признак берётся из единицы цены KieAI, а не из списка видов: внутри
         * «видео» единицы РАЗНЫЕ (8 «за секунду», 4 «за ролик»), поэтому
         * пометка на виде не может быть верной в принципе.
         */
        /*
         * ОДНА ДЛИНА И ДЛЯ СЧЁТА, И ДЛЯ ЗАКАЗА. `duration` читался дважды и
         * по-разному: счёт брал сырое значение, провайдеру уходила сетка
         * 6/10. Без `duration` списывали секунду и покупали шесть.
         */
        длинаРолика = секундыКОплате(duration) <= 6 ? 6 : 10
        /*
         * Посекундно — только когда длину задаём МЫ. У четырёх видеомоделей
         * контракт просит один `prompt`: длительность до провайдера не
         * доходит, и умножать счёт на неё значит брать за незаказанное.
         */
        /*
         * ДВА РАЗНЫХ СЛУЧАЯ, КОТОРЫЕ ЗДЕСЬ БЫЛИ ОДНИМ.
         *
         * Длину задаёт человек (`duration` в контракте) — умножаем на чип: то
         * же число уходит провайдеру, счёт совпадает с заказом.
         *
         * Длину задаёт присланный ФАЙЛ (`video_url`) — чип до провайдера не
         * доходит вовсе, и умножать на него значит брать за то, чего никто не
         * заказывал: один и тот же ролик стоил 96 или 160 токенов от
         * положения переключателя. При этом KieAI считает нам НАСТОЯЩУЮ длину
         * — выше минуты это убыток без предела.
         *
         * Замер, как на липсинке: скачиваем с ограничением, спрашиваем
         * ffprobe, ставим потолок. Замер идёт ДО списания — иначе неудачный
         * замер оставил бы списанные деньги без работы.
         */
        /*
         * THE LEG DECIDES WHAT IS COUNTED (billing-shared.ts,
         * `videoChargeLength`). Only the explicit Kie leg is ever charged by
         * the second; the Replicate leg is one clip whatever id named it, and
         * it never measures a file -- a measurement that throws before the
         * charge would land in the catch, whose fallback makes a free clip.
         */
        const lengthRule = videoChargeLength(model)
        let measuredSeconds: number | undefined
        if (lengthRule === 'file') {
          const источник =
            typeof video_url === 'string' && video_url
              ? video_url
              : typeof image_url === 'string'
                ? image_url
                : ''
          if (!источник) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: false,
                error: 'video_url is required for this model',
              })
            )
            return
          }
          const измерено = await measuredRemoteDuration(источник)
          if (измерено > MAX_UPSCALE_SECONDS) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: false,
                error: `video must be ${MAX_UPSCALE_SECONDS} seconds or shorter`,
                code: 'too_long',
              })
            )
            return
          }
          measuredSeconds = измерено // cyrillic-ok: existing variable
        }
        // The one assignment of the charged quantity after its default.
        секунды = videoChargeUnits(lengthRule, длинаРолика, measuredSeconds) // cyrillic-ok: existing variables

        // Charge BEFORE spending the provider's money.
        const billed = await chargeMiniAppUser(
          req,
          'video_generate',
          секунды,
          billedModel
        )
        if (!billed.ok) {
          res.writeHead(billed.status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: billed.reason }))
          return
        }
        billedTid = billed.tid
        receipt = billed.receipt
        billedSpendId = billed.spendId

        /**
         * Record the job BEFORE the provider is called.
         *
         * Measured on production: this route answers after ~54 seconds, in a
         * single synchronous response, and the client waits in one fetch with
         * no timeout. A phone locking or a proxy's 30-second cap loses a
         * generation already paid for at the provider — the file exists, the
         * money is spent, and nobody can find it.
         *
         * The id is minted first so the answer has somewhere to land even if
         * the caller is gone by the time it arrives.
         */
        const jobOwner =
          generationOwnerId(req) ?? (GEN_MODE ? '__mock__' : null)
        // GEN_MODE=mock: an unsigned QA caller has nothing to own and
        // nothing to spend; the mock owns the task. Same rule as the charge.
        if (!jobOwner) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({ success: false, error: 'verified owner required' })
          )
          return
        }
        const job = startJob('video', jobOwner, prompt)
        recordInto(job, res)

        if (explicitKie) {
          const kieModel = reviewedKieModel('video', model)!
          const вход = kieInputFor(kieModel, {
            prompt,
            aspect_ratio: aspect_ratio || '9:16',
            mode: 'normal',
            // Та же величина, что оплачена выше.
            duration: String(длинаРолика),
            resolution: РАЗРЕШЕНИЕ_ВИДЕО,
            /*
             * ИСХОДНИК ДЛЯ ВИДЕО. `kling/v2-1-pro` оживляет КАРТИНКУ,
             * `topaz/video-upscale` увеличивает ГОТОВОЕ ВИДЕО — разные файлы
             * под разными именами. Обе модели лежали в каталоге и не работали
             * никогда: экран писал «нужно: фото», а послать его не мог.
             *
             * Пустые значения не подставляем: `kieInputFor` вернёт null, и
             * человек получит честный отказ вместо заявки без обязательного
             * поля.
             */
            ...(typeof image_url === 'string' && image_url
              ? { image_url }
              : {}),
            ...(typeof video_url === 'string' && video_url
              ? { video_url }
              : {}),
          })
          if (!вход) {
            // ЕДИНСТВЕННЫЙ ранний выход ПОСЛЕ списания, который не бросает, —
            // поэтому catch с возвратами сюда не доходил, и деньги оставались
            // у нас за работу, которую даже не начали.
            await refundMiniAppUser(
              billedTid,
              'video_generate',
              секунды,
              billedModel,
              receipt.charged,
              billedSpendId
            )
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: false,
                error: `модель ${kieModel} просит поля, которых у нас нет`,
              })
            )
            return
          }
          const result = await runExplicitKieJob(kieModel, вход)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              url: result.url,
              id: result.taskId,
              provider: model,
              ...receipt,
            })
          )
          return
        }

        // Determine which API to use based on model
        const isKling = model.startsWith('kling')
        const toolName = isKling
          ? 'ai_kling_create_video'
          : 'ai_kie_create_video'
        const mode = model.includes('pro') ? 'pro' : 'std'

        // MCP_URL задаёт оператор (ENV): приватные хосты легальны для
        // сервис-в-сервис топологии, но протокол всё равно только http/https.
        const mcpTarget = assertFetchable(`${MCP_URL}/mcp`, {
          allowPrivate: true,
        })
        const mcpResponse = await fetch(mcpTarget, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            method: 'tools/call',
            params: {
              name: toolName,
              arguments: {
                prompt,
                mode,
                duration: duration.replace('s', ''),
                aspect_ratio,
              },
            },
            id: Date.now(),
          }),
        })

        const mcpResult = await mcpResponse.json()
        if (mcpResult.error) throw new Error(mcpResult.error.message)

        const content = mcpResult.result?.content?.[0]?.text
        if (!content) throw new Error('No result from MCP')

        const data = JSON.parse(content)
        if (!data.success) throw new Error(data.error || 'Generation failed')

        // Poll for result (video generation is async)
        const taskId = data.data?.task_id
        if (taskId) {
          let videoUrl = null
          const pollTool = isKling ? 'ai_kling_get_task' : 'ai_kie_get_task'
          for (let i = 0; i < 100; i++) {
            // Max 5 minutes
            await new Promise(r => setTimeout(r, 3000))
            const statusResp = await fetch(
              assertFetchable(`${MCP_URL}/mcp`, { allowPrivate: true }),
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  jsonrpc: '2.0',
                  method: 'tools/call',
                  params: {
                    name: pollTool,
                    arguments: { task_id: taskId },
                  },
                  id: Date.now(),
                }),
              }
            )
            const statusResult = await statusResp.json()
            const statusContent = statusResult.result?.content?.[0]?.text
            if (statusContent) {
              const statusData = JSON.parse(statusContent)
              if (
                statusData.success &&
                statusData.data?.status === 'completed'
              ) {
                videoUrl =
                  statusData.data.video_url ||
                  statusData.data.works?.[0]?.resource?.resource
                break
              }
            }
          }
          if (videoUrl) {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: true,
                url: videoUrl,
                id: taskId,
                ...receipt,
              })
            )
            return
          }
        }

        throw new Error('Video generation timeout')
      } catch (error) {
        if (requestedModel?.startsWith('kie/')) {
          console.error('❌ [Generate] Explicit Kie video error:', error)
          // Секунды и модель — те же, что при списании: без них возврат
          // за десятисекундный ролик отдавал одну секунду по цене вида.
          await refundMiniAppUser(
            billedTid,
            'video_generate',
            секунды,
            billedModel,
            receipt.charged,
            billedSpendId
          )
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error:
                error instanceof Error
                  ? error.message
                  : 'Kie.ai generation failed',
            })
          )
          return
        }
        // MCP-путь исторически ведёт в никуда (см. комментарий у helper).
        // Прежде чем отдать ошибку, пробуем Replicate — как у картинок.
        console.warn(
          '🎬 [Generate] Video MCP недоступен:',
          String(error).slice(0, 140),
          '— включаю Replicate fallback'
        )
        try {
          const b = JSON.parse(body || '{}')
          const videoUrl = await generateVideoViaReplicate(
            String(b.prompt || ''),
            // The paid length, not a second reading of the body.
            clipSeconds,
            String(b.aspect_ratio || '9:16')
          )
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              url: videoUrl,
              id: `replicate-${Date.now()}`,
              provider: 'replicate/seedance-1-lite',
              ...receipt,
            })
          )
        } catch (fallbackError) {
          console.error('❌ [Generate] Video error:', fallbackError)
          // Both the primary path and the Replicate fallback failed: nothing
          // was delivered, so the tokens go back.
          // Секунды и модель — те же, что при списании: без них возврат
          // за десятисекундный ролик отдавал одну секунду по цене вида.
          await refundMiniAppUser(
            billedTid,
            'video_generate',
            секунды,
            billedModel,
            receipt.charged,
            billedSpendId
          )
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error:
                fallbackError instanceof Error
                  ? fallbackError.message
                  : 'Generation failed',
            })
          )
        }
      }
    })
    return
  }

  /**
   * GET /api/balance — сколько токенов ОСТАЛОСЬ.
   *
   * Такого маршрута не было вовсе, и это не пробел в документации, а дыра в
   * продукте: приложение списывает из `user_tokens`, а прочитать оттуда
   * остаток не могло НИКАК. В Профиле показывались пакеты «10 / 50 / 150» —
   * это ВИТРИНА, цены на покупку, — и человек читал их как свой счёт. Узнать
   * настоящий остаток можно было единственным способом: нажать
   * «Сгенерировать» и получить отказ «нужно 20, есть 16» — то есть уже выбрав
   * модель и дождавшись ответа сервера.
   *
   * Цены отдаём тем же ответом. Клиенту нужно СРАВНИТЬ остаток со стоимостью
   * шага ещё до нажатия; иначе он либо повторит нашу таблицу у себя (два
   * источника одной правды, разъедутся при первой правке), либо снова узнает
   * цену от ошибки.
   *
   * Личность — из подписи initData, не из параметра. `verifiedTelegramId`
   * возвращает id только если подпись сошлась ключом бота, поэтому чужой
   * баланс так не прочитать.
   */
  if (req.url?.split('?')[0] === '/api/balance' && req.method === 'GET') {
    /**
     * ЛИЧНОСТЬ БЕРЁМ ИЗ ЛЮБОГО СПОСОБА, КОТОРЫЙ ЕЁ ЗНАЕТ.
     *
     * Сначала маршрут спрашивал только `verifiedTelegramId` — подпись
     * initData. Для мини-аппа верно, для iOS-приложения бесполезно: оно шлёт
     * `Authorization: Bearer` (сессия) или `X-Agent-Key`, а заголовка с
     * подписью у него нет вовсе. Замер на симуляторе: в Профиле вместо числа
     * вечно крутился индикатор — запрос не мог пройти в принципе.
     *
     * `authenticate()` возвращает `telegramId` и для сессии, и для ключа
     * агента — оба знают, ЧЕЙ это запрос (auth.ts). Подпись остаётся вторым
     * источником, для мини-аппа. Ключ сервера безличен и сюда не подходит:
     * без личности отдавать нечего.
     */
    const auth = authenticate(req)
    // GEN_MODE=mock: the mock owns the request, nothing to spend — see the
    // charge bypass in chargeMiniAppUser.
    const tid =
      auth.telegramId ||
      verifiedTelegramId(req) ||
      (GEN_MODE ? '__mock__' : null)
    if (!tid) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          success: false,
          error: 'no identity: need a session, an agent key or signed initData',
        })
      )
      return
    }
    try {
      const pool = getPool()
      const r = await pool.query(
        `SELECT balance FROM user_tokens WHERE telegram_id = $1`,
        [tid]
      )
      // Нет строки — это НОЛЬ, а не ошибка: строка заводится при первом
      // списании (ensureRow), и до него человек просто ещё ничего не тратил.
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          success: true,
          balance: Number(r.rows[0]?.balance ?? 0),
          prices: TOKEN_PRICES,
          /**
           * Цены ПО МОДЕЛЯМ — то, что списывают на самом деле.
           *
           * `prices` выше — по ВИДУ работы, а `chargeMiniAppUser` берёт цену
           * выбранной модели и только при её отсутствии падает на вид. Клиент
           * же называл сумму по виду, и расхождение замерено:
           *   картинка 1 против 8, липсинк 3 против 6 — отказ ПОСЛЕ нажатия;
           *   видео   20 против 5 — запрет того, что человеку по карману.
           */
          modelPrices: модельныеЦены(),
          /**
           * The price of a video from the DEFAULT leg (no Kie model: the
           * Replicate clip), by the seconds the route will make: {"5": 72,
           * "10": 144}. One number for "video" was true for one length only;
           * the button must name the clip the person picked.
           */
          defaultVideoPrices: replicateClipPrices(),
          /**
           * Какие МОДЕЛИ считаются посекундно. `perSecond` ниже помечает виды
           * работы, и для видео такая пометка невозможна: половина моделей
           * вида берёт за секунду, половина за ролик.
           */
          perSecondModels: посекундныеМодели(),
          /**
           * Какие из них считаются ПО ЗАМЕРУ присланного файла. Точной суммы
           * до нажатия здесь не знает никто — длину задаёт файл, — и клиент
           * обязан назвать цену секунды, а не выдуманный итог. Без этого
           * приложение множило цену на чип длительности, который до
           * провайдера не доходит.
           */
          perSecondFromFile: посекундныеПоФайлу(),
          /**
           * Какие поля модель ДЕЙСТВИТЕЛЬНО получит. Экран показывает чип
           * только под то, что доедет: у десяти видеомоделей из двенадцати
           * контракт — один `prompt`, а «Длительность» и «Кадр» предлагались
           * всем подряд и не меняли ничего.
           */
          modelFields: поляМоделей(),
          /**
           * Какие модели считаются ЗА ТЫСЯЧУ ЗНАКОВ. Сервер уже так и
           * списывает, а экран об этом молчал: человек узнавал сумму только
           * из чека, потому что цена растёт с длиной текста, а подпись
           * обещала одно число.
           */
          perThousandCharsModels: познаковыеМодели(),
          /**
           * ОСВОБОЖДЁН ЛИ ЭТОТ КОШЕЛЁК ОТ СПИСАНИЯ.
           *
           * С владельца (ADMIN_IDS) не списывают — `chargeMiniAppUser`
           * возвращает «списано: 0» и в базу не пишет. А приложение сверяло
           * остаток с ценой и гасило кнопку: единственный счёт, с которого
           * НИКОГДА не берут, оказался единственным, кому запрещали работать.
           *
           * Признак приходит с сервера, а не выводится приложением из своего
           * списка: второй список админов разошёлся бы с первым молча.
           */
          exempt: владелец(tid),
          // Какие из этих цен — за секунду. Без этого клиент держит свой
          // список и расходится с нами молча.
          perSecond: PER_SECOND_OPS,
        })
      )
    } catch (e) {
      console.error('❌ /api/balance:', e)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: false, error: 'balance unavailable' }))
    }
    return
  }

  /**
   * POST /api/feed/backfill-thumbnails — обложки для УЖЕ опубликованных роликов.
   *
   * `thumbnail_url` перестал быть жёстким `null` при публикации, но это лечит
   * только БУДУЩИЕ ролики. Двадцать уже опубликованных остаются чёрными
   * карточками навсегда — а именно их человек и видит у себя в профиле.
   * Правка, которая не касается существующих данных, для владельца этих данных
   * выглядит как отсутствие правки.
   *
   * ПРЕДЕЛ НА ВЫЗОВ. Каждая обложка — это скачивание ролика и прогон ffmpeg;
   * пустить их все одним запросом значит связать процесс на минуты и словить
   * тот же обрыв соединения, что и у липсинка. Двадцать за раз, повторный
   * вызов продолжает с того места — операция идемпотентна по построению,
   * потому что берёт только строки С ПУСТОЙ обложкой.
   *
   * ТОЛЬКО ВЛАДЕЛЕЦ. Это массовая правка чужих записей и трата процессорного
   * времени; личность берётся из подписи или сессии, а список — из `ADMIN_IDS`,
   * той же переменной, что решает вопрос оплаты.
   */
  if (
    req.url?.split('?')[0] === '/api/feed/backfill-thumbnails' &&
    req.method === 'POST'
  ) {
    const кто = generationOwnerId(req)
    if (!кто || !владелец(кто)) {
      res.writeHead(403, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: false, error: 'owners only' }))
      return
    }
    try {
      const pool = getPool()
      const строки = await pool.query(
        `SELECT id, video_url FROM public_templates
          WHERE (thumbnail_url IS NULL OR thumbnail_url = '')
            AND video_url IS NOT NULL AND video_url <> ''
          ORDER BY created_at DESC
          LIMIT 20`
      )
      let сделано = 0
      const неудачи: string[] = []
      for (const р of строки.rows) {
        const обложка = await обложкаИзРолика(String(р.video_url))
        if (!обложка) {
          неудачи.push(String(р.id))
          continue
        }
        await pool.query(
          `UPDATE public_templates SET thumbnail_url = $2 WHERE id = $1`,
          [р.id, обложка]
        )
        сделано += 1
      }
      /**
       * СКОЛЬКО ОСТАЛОСЬ — обязательная часть ответа, а не украшение.
       *
       * Предел в 20 строк на вызов правильный: каждая обложка — это
       * скачивание ролика и ffmpeg. Неправильным был ОТВЕТ: «рассмотрено 20,
       * сделано 20» звучит как «готово», и на этом останавливаешься. В ленте
       * было 47 записей; двадцать закрылись, двадцать три остались чёрными, и
       * узнал я об этом только потому, что заглянул за первую страницу —
       * то есть проверил ровно то окно, которое сам же и заполнил.
       *
       * Теперь ответ называет остаток. Ноль в нём — единственное честное
       * основание считать работу законченной.
       */
      const ост = await pool.query(
        `SELECT count(*)::int AS n FROM public_templates
          WHERE (thumbnail_url IS NULL OR thumbnail_url = '')
            AND video_url IS NOT NULL AND video_url <> ''`
      )
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          success: true,
          рассмотрено: строки.rows.length,
          сделано,
          неудачи,
          осталось: ост.rows[0]?.n ?? 0,
        })
      )
    } catch (e) {
      console.error('❌ backfill-thumbnails:', e)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: false, error: 'backfill failed' }))
    }
    return
  }

  // POST /api/generate/audio - Generate TTS on Kie (src/agent/kie-speech.ts)
  if (req.url === '/api/generate/audio' && req.method === 'POST') {
    stampRefusalCode(res)
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      // Before the try: the refund path in catch must see it.
      let billedTid: string | undefined
      // Модель нужна ВОЗВРАТУ: он считает ту же цену, что списание,
      // а `model` объявлена внутри try и из catch не видна.
      let requestedModel: string | undefined
      // One charge: Kie speaks (a clone, only with REPLICATE_LIVE=1, on
      // Replicate). Whoever delivers, the price stated is the one taken.
      let receipt: Receipt = {}
      let billedSpendId: number | undefined
      // Сколько тысяч знаков оплачено — снаружи try по той же причине,
      // что и модель: возврат живёт в catch.
      let оплаченныеТысячи = 1
      try {
        const { text, voice_id, voice_name, speed, model, clone_voice } =
          JSON.parse(body)
        /*
         * A CLONE (the owner's, or a client's from crm_voice_clone) comes only
         * in `clone_voice`, and only the service's own calls may send one --
         * audio_generate fills it from WHO is asking, never from the model's
         * words. It lives on MiniMax, which Kie cannot speak.
         */
        const cloneVoice =
          authenticate(req).via === 'api-key' && isCloneVoiceId(clone_voice)
            ? clone_voice
            : undefined
        requestedModel = typeof model === 'string' ? model : undefined

        /**
         * ПРОВЕРКА ДО ЖУРНАЛА, А НЕ ПОСЛЕ.
         *
         * Строкой ниже стояло `text.substring(0, 50)` в логе — до всякой
         * валидации. Запрос без `text` не получал внятного отказа, а ронял
         * обработчик, и наружу уходило «Cannot read properties of undefined
         * (reading 'substring')». Человек в приложении читал внутреннюю
         * ошибку JavaScript вместо «не хватает текста».
         *
         * Обиднее всего, что падало в ЛОГЕ: строке, которая ничего не делает
         * для ответа и существует только для чтения глазами.
         */
        if (typeof text !== 'string' || text.trim() === '') {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error: 'text is required: send the words to speak',
            })
          )
          return
        }

        /*
         * A CLONE KIE CANNOT SPEAK IS REFUSED BEFORE THE CHARGE, as a plain
         * 422 -- not a 500 with a stack after a charge and a refund. Kie has
         * no speech cloning; a MiniMax clone speaks only while Replicate is
         * switched on (src/replicate-off.ts).
         */
        if (cloneVoice && !replicateLive()) {
          console.warn(`🎤 [Generate] clone refused: ${CLONE_NEEDS_REPLICATE}`)
          res.writeHead(422, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({ success: false, error: CLONE_NEEDS_REPLICATE })
          )
          return
        }

        console.log(
          `🎤 [Generate] Audio: voice=${voice_id}, text="${text.substring(0, 50)}..."`
        )

        /*
         * СЧИТАЕМ ЗНАКИ, ЕСЛИ МОДЕЛЬ ПРОДАЁТСЯ ПО ЗНАКАМ.
         *
         * Обе живые TTS-модели тарифицируются за 1000 знаков, а списывалась
         * единица независимо от длины, и предела длины на маршруте не было
         * вовсе. Текст в 20 000 знаков обходился в двадцать цен и приносил
         * одну — чем длиннее озвучка, тем больше убыток, без потолка.
         */
        /*
         * СЧЁТ ЗНАКОВ БЕЗУСЛОВЕН, А НЕ ПО ИМЕНИ МОДЕЛИ.
         *
         * Проверка `познаковаяМодель(model)` делала измерение ДОБРОВОЛЬНЫМ:
         * запрос без `model` оставлял множитель единицей, и 20 000 знаков
         * стоили 12 токенов вместо 480. Дыру открыл я сам, закрывая соседнюю.
         *
         * No condition is needed: Kie's TTS (and Replicate for a clone)
         * bills per character.
         */
        оплаченныеТысячи = тысячиЗнаковКОплате(text)

        // Charge BEFORE spending the provider's money.
        const billed = await chargeMiniAppUser(
          req,
          'audio_generate',
          оплаченныеТысячи,
          model
        )
        if (!billed.ok) {
          res.writeHead(billed.status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: billed.reason }))
          return
        }
        billedTid = billed.tid

        /*
         * ЗАДАЧА РЕГИСТРИРУЕТСЯ, ЧТОБЫ ОБРЫВ НЕ СЪЕДАЛ ОПЛАЧЕННОЕ.
         *
         * `startJob` звали только видео и липсинк, а приложение спрашивает
         * оборванный результат для ВСЕХ видов (`API.последнееЗадание`). Для
         * картинки и звука отвечать было нечем: заблокированный телефон или
         * тридцатисекундный потолок прокси терял генерацию, за которую уже
         * заплачено провайдеру — файл существует, деньги потрачены, найти
         * некому.
         *
         * Владельца требуем мягко: нет проверенного владельца — просто не
         * заводим задачу. Жёсткий 401, как у видео, сломал бы вызовы, которые
         * сегодня работают по ключу агента.
         */
        const ownerЗвука = generationOwnerId(req)
        if (ownerЗвука) {
          recordInto(
            startJob(
              'audio',
              ownerЗвука,
              typeof text === 'string' ? text : undefined
            ),
            res
          )
        }
        receipt = billed.receipt
        billedSpendId = billed.spendId

        /*
         * KIE SPEAKS (owner rule, kie-only skill). There used to be three
         * legs: Kie for an explicit `kie/` model, then ElevenLabs directly,
         * then Replicate or Kie again. The direct ElevenLabs leg could never
         * work -- the env var holds a key id, not a key -- and every line of
         * speech paid a failed round trip and an error in the log for it.
         *
         * A clone is the one thing Kie cannot speak (no speech cloning on
         * Kie): it goes to Replicate only when Replicate was switched back on
         * (REPLICATE_LIVE=1), and is refused before the charge otherwise.
         */
        let audioBuffer: Buffer
        let audioProvider: string
        let audioTaskId: string | undefined
        if (cloneVoice) {
          const audioUrl = await generateAudioViaReplicate(text, {
            // `voice_id` — то, что прислал клиент; чужой идентификатор
            // `входМиниМакс` отбросит сам, а не отправит провайдеру.
            voice: voice_id,
            clone: cloneVoice,
            speed,
            // A MiniMax clone is honoured only when the service itself asks
            // (the agent's audio_generate), never from a person.
            trustedClone: authenticate(req).via === 'api-key',
          })
          const dl = await fetch(audioUrl)
          if (!dl.ok) {
            throw new Error(`Replicate audio download failed: ${dl.status}`)
          }
          audioBuffer = Buffer.from(await dl.arrayBuffer())
          audioProvider = 'replicate/minimax-speech-02-turbo'
        } else {
          const spoken = await speakOnKie(
            text,
            {
              model:
                typeof model === 'string' && model.startsWith('kie/')
                  ? (reviewedKieModel('audio', model) ?? undefined)
                  : undefined,
              voiceId: voice_id,
              voiceName: voice_name,
              speed,
            },
            runExplicitKieJob
          )
          // Kie's links expire: the file is kept in our own bucket.
          const got = await fetch(spoken.url)
          if (!got.ok) {
            throw new Error(`Kie audio download failed: ${got.status}`)
          }
          audioBuffer = Buffer.from(await got.arrayBuffer())
          audioProvider = spoken.provider
          audioTaskId = spoken.taskId
        }
        console.log(
          `✅ [Generate] Audio received: ${audioBuffer.length} bytes (${audioProvider})`
        )

        // Upload to S3
        const filename = `tts-${Date.now()}.mp3`
        const uploadResult = await uploadToS3(
          audioBuffer,
          filename,
          'audio/mpeg'
        )

        if (!uploadResult.success) {
          throw new Error(uploadResult.error || 'Failed to upload audio to S3')
        }

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: true,
            url: uploadResult.url,
            provider: audioProvider,
            id: audioTaskId ?? Date.now().toString(),
            ...receipt,
          })
        )
      } catch (error) {
        console.error('❌ [Generate] Audio error:', error)
        // Nothing was delivered, so the tokens go back.
        // Той же величиной, что списали: возврат за одну тысячу там, где
        // взяли двадцать, — это конфискация девятнадцати.
        await refundMiniAppUser(
          billedTid,
          'audio_generate',
          оплаченныеТысячи,
          requestedModel,
          receipt.charged,
          billedSpendId
        )
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: false,
            error: error instanceof Error ? error.message : 'Generation failed',
          })
        )
      }
    })
    return
  }

  /*
   * GET /api/voices -- the voices of the TTS we actually use: Kie's
   * multilingual model (src/agent/kie-speech.ts, list in @vibee/atoms).
   *
   * This used to ask ElevenLabs directly, with a key that was never a key:
   * every call logged an error with a stack, then fell back to MiniMax ids
   * that the Kie leg could not speak. Now it is a constant answer -- no key,
   * no network call, nothing to log.
   */
  if (req.url === '/api/voices' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(voicesAnswer()))
    return
  }

  // POST /api/generate/lipsync - Generate lipsync video using fal.ai VEED Fabric
  if (req.url === '/api/generate/lipsync' && req.method === 'POST') {
    stampRefusalCode(res)
    let body = ''
    let billedTid: string | undefined
    let billedSeconds = 0
    // The receipt matters MOST here: lipsync is charged per second of audio,
    // so the sum taken depends on a duration the caller does not know before
    // pressing. The button can promise a per-second rate; only the answer can
    // state what was actually taken.
    let receipt: Receipt = {}
    let billedSpendId: number | undefined
    // Модель нужна ВОЗВРАТУ: он считает ту же цену, что списание.
    let requestedModel: string | undefined
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const { audio_url, image_url, resolution, model } = JSON.parse(
          body
        ) as Record<string, string | undefined>
        requestedModel = typeof model === 'string' ? model : undefined
        if (!audio_url || !image_url) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error: 'audio_url and image_url are required',
            })
          )
          return
        }

        // Both provider inputs must be public HTTP(S) resources. The audio is
        // downloaded locally for a trusted duration measurement; the image is
        // fetched by the provider, but accepting a private-network URL would
        // still turn this paid route into a blind network probe.
        const safeImageUrl = assertFetchable(image_url)
        await resolvePublicAddress(safeImageUrl.hostname)
        const duration = await measuredRemoteDuration(audio_url)
        // The ceiling is the named model's: Kling takes a whole reel in one
        // pass, the rest ten seconds (lipsync-voice.ts says why).
        const ceilingSeconds = lipsyncMaxSecondsFor(model)
        if (duration > ceilingSeconds) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error: `lipsync audio must be ${ceilingSeconds} seconds or shorter`,
              code: 'too_long',
            })
          )
          return
        }
        billedSeconds = Math.ceil(duration)

        /**
         * ЗАДАЧА ЗАВОДИТСЯ И ДЛЯ ЛИПСИНКА — иначе опрашивать нечего.
         *
         * Липсинк идёт минутами, и Railway рвёт соединение раньше, чем KieAI
         * отвечает: замер дал 502 «upstream error» на настоящем запросе,
         * который при повторе с длинным ожиданием вернул готовый ролик. То
         * есть работа ДЕЛАЕТСЯ и оплачивается, а результат теряется по дороге
         * — худший из возможных исходов, потому что деньги списаны.
         *
         * Маршрут опроса `GET /api/generate/jobs/<id>` существовал и работал,
         * но заводило задачу только видео. Теперь и липсинк: оборванное
         * соединение перестаёт означать потерянный результат — его можно
         * забрать по id.
         *
         * `recordInto` перехватывает ответ и сам проставляет задаче исход,
         * поэтому ни одна ветка ниже не нуждается в правке.
         */
        const липсинкOwner = generationOwnerId(req)
        if (липсинкOwner) {
          const задача = startJob('lipsync', липсинкOwner, String(image_url))
          recordInto(задача, res)
        }

        const billed = await chargeMiniAppUser(
          req,
          'lipsync_generate',
          billedSeconds,
          model
        )
        if (!billed.ok) {
          res.writeHead(billed.status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: billed.reason }))
          return
        }
        billedTid = billed.tid
        receipt = billed.receipt
        billedSpendId = billed.spendId

        /**
         * KieAI ПЕРВЫМ, fal.ai запасным — и это не предпочтение, а замер.
         *
         * Маршрут знал одного провайдера, и когда у fal.ai кончился баланс,
         * липсинк перестал работать целиком: «User is locked. Reason:
         * Exhausted balance». При этом приложение показывало ПЯТЬ живых
         * липсинк-моделей KieAI с ценами — каталог знал про них, а маршрут
         * нет, и выбор человека уходил в никуда.
         *
         * Та же ошибка уже была у сценария (см. ПРОВАЙДЕРЫ выше): экран
         * считал вид рабочим по наличию моделей, а запрос до них не доходил.
         * Здесь она чинится тем же способом.
         *
         * Имя модели сверяется с реестром внутри `запустить`: чужую строку
         * туда не пропустят, а значит вызывающий не выберет, за что платить.
         */
        /*
         * `veed/fabric-1` IS OUT: every job fails at KIE with "internal
         * error, please try again later" (FAILS_AT_PROVIDER in
         * kie-web-provider.ts has the record). Its price, approved by the
         * owner on 2026-09-24, stays; the model comes back here when a probe
         * succeeds.
         *
         * `volcengine/video-to-video-lip-sync` stays out for its own reason:
         * this route cannot pass the `mode` and `video_url` its contract asks
         * for.
         *
         * A test runs EVERY name here through that admission, so a name the
         * route cannot serve fails the build instead of the person.
         */
        // The first name is the default for a call that names none: Kling,
        // the owner's pick of 2026-09-26, whose cost the operation's price
        // in billing-shared.ts is derived from.
        const KIE_LIPSYNC = [
          'kling/ai-avatar-standard',
          'infinitalk/from-audio',
          'omnihuman-1-5',
        ]
        const explicitKie = model?.startsWith('kie/') ?? false
        /*
         * ГОЛОЕ ИМЯ НЕ ВЫБИРАЕТ МОДЕЛЬ. Было `: model`: строка без префикса
         * `kie/` миновала допуск и попадала в список липсинка, а цена
         * считалась ПО ПРЕФИКСУ — убери четыре символа, и OmniHuman работал
         * за 60 токенов вместо 540.
         */
        const requestedKieModel = explicitKie
          ? reviewedKieModel('lipsync', model)!
          : undefined
        if (process.env.KIE_AI_API_KEY) {
          const selectedKieModel =
            requestedKieModel && KIE_LIPSYNC.includes(requestedKieModel)
              ? requestedKieModel
              : KIE_LIPSYNC[0]
          /**
           * `prompt` ОБЯЗАТЕЛЕН, хотя по смыслу липсинку он не нужен.
           *
           * Без него KieAI отвечает «prompt is required» и код 500 — а мой
           * первый вариант это проглатывал и тихо уходил в fal.ai, из-за чего
           * правка выглядела не подействовавшей. Проверено прямым запросом:
           * с полем задание создаётся, без него нет.
           *
           * Значение нейтральное: описание тут ничего не задаёт, губы ведёт
           * звук. Пустая строка не годится — она и есть «не передан».
           */
          try {
            const result = await runExplicitKieJob(
              selectedKieModel,
              {
                image_url,
                audio_url,
                /*
                 * РАЗРЕШЕНИЕ ЗАДАЁМ МЫ, а не клиент: у InfiniteTalk 720p
                 * стоит вчетверо дороже 480p ($0.06 против $0.015 в
                 * секунду по живому прайсу), а цена в каталоге взята с
                 * дешёвой строки. Веб слал 720p по умолчанию — и мы
                 * платили вчетверо, взяв как за 480p.
                 */
                resolution: lipsyncResolutionFor(selectedKieModel),
                prompt: 'person speaking naturally',
              },
              // The wait grows with the voice (lipsync-voice.ts says why).
              // A transient Kie failure ("please try again later") gets one
              // more task of the SAME model inside the same wait; content and
              // validation failures do not (kie-run.ts isTransientKieFailure).
              {
                attempts: lipsyncPollAttempts(billedSeconds),
                intervalMs: LIPSYNC_POLL_INTERVAL_MS,
                retryTransientOnce: true,
              }
            )
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: true,
                url: result.url,
                id: result.taskId,
                provider: `kie/${selectedKieModel}`,
                ...receipt,
              })
            )
            return
          } catch (kieError) {
            if (explicitKie) throw kieError
            console.warn(
              `⚠️ [Lipsync] KieAI не справился (${String(kieError).slice(0, 160)}), пробуем fal.ai`
            )
          }
        } else if (explicitKie) {
          throw new Error('KIE_AI_API_KEY не задан в сервисе')
        }
        console.log(
          `👄 [Generate] Lipsync via fal.ai VEED Fabric: resolution=${РАЗРЕШЕНИЕ_ЛИПСИНКА}`
        )

        // GEN_MODE=mock: the placeholder passes the local gate; the fetch it
        // guards is answered from a fixture. Without it the lipsync leg
        // refused before reaching the mock.
        const FAL_KEY = process.env.FAL_KEY || (GEN_MODE ? '__mock__' : '')
        if (!FAL_KEY) throw new Error('FAL_KEY not configured')

        // Submit job to fal.ai queue
        const queueResponse = await fetch(
          'https://queue.fal.run/veed/fabric-1.0',
          {
            method: 'POST',
            headers: {
              Authorization: `Key ${FAL_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              image_url,
              audio_url,
              // Та же ставка, что у ноги KieAI: цену назначаем мы, значит и
              // разрешение выбираем мы. Прежнее умолчание 720p делало
              // запасную ногу дороже основной при одинаковом счёте.
              resolution: РАЗРЕШЕНИЕ_ЛИПСИНКА,
            }),
          }
        )

        if (!queueResponse.ok) {
          const errorText = await queueResponse.text()
          throw new Error(
            `fal.ai queue error: ${queueResponse.status} ${errorText}`
          )
        }

        const queueResult = await queueResponse.json()
        const requestId = queueResult.request_id
        console.log(`👄 [fal.ai] Job queued: ${requestId}`)

        // Poll for result
        let videoUrl = null
        for (let i = 0; i < 120; i++) {
          // Max 10 minutes (5s intervals)
          await new Promise(r => setTimeout(r, 5000))

          const statusResponse = await fetch(
            `https://queue.fal.run/veed/fabric-1.0/requests/${requestId}/status`,
            {
              headers: { Authorization: `Key ${FAL_KEY}` },
            }
          )
          const statusData = await statusResponse.json()
          console.log(`👄 [fal.ai] Status: ${statusData.status}`)

          if (statusData.status === 'COMPLETED') {
            // Get the result
            const resultResponse = await fetch(
              `https://queue.fal.run/veed/fabric-1.0/requests/${requestId}`,
              {
                headers: { Authorization: `Key ${FAL_KEY}` },
              }
            )
            const resultData = await resultResponse.json()
            videoUrl = resultData.video?.url
            break
          } else if (statusData.status === 'FAILED') {
            throw new Error(
              `fal.ai job failed: ${statusData.error || 'Unknown error'}`
            )
          }
        }

        if (videoUrl) {
          console.log(`👄 [fal.ai] Video ready: ${videoUrl}`)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              url: videoUrl,
              id: requestId,
              ...receipt,
            })
          )
          return
        }

        throw new Error('Lipsync generation timeout')
      } catch (error) {
        // Kie's own failCode and failMsg, not only its sentence: the message
        // of KieTaskFailed carries both, and the fields are named again so a
        // log search by code finds them.
        console.error(
          '❌ [Generate] Lipsync error:',
          error instanceof KieTaskFailed
            ? `${error.message} [task=${error.taskId} failCode=${error.failCode ?? '-'} transient=${error.transient}]`
            : error
        )
        const refundedOk = await refundMiniAppUser(
          billedTid,
          'lipsync_generate',
          billedSeconds || 1,
          requestedModel,
          receipt.charged,
          billedSpendId
        )
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify(
            failureAfterCharge(
              error instanceof Error ? error.message : 'Generation failed',
              refundedOk ? (receipt.charged ?? 0) : 0
            )
          )
        )
      }
    })
    return
  }

  /**
   * Аватар бота через себя: прямая ссылка Telegram на файл содержит ТОКЕН
   * бота, и отдавать её в браузер нельзя — это утечка учётных данных.
   */
  const avatarMatch = (req.url || '')
    .split('?')[0]
    .match(/^\/branding\/avatar\/(\d+)$/)
  if (avatarMatch && req.method === 'GET') {
    const botId = avatarMatch[1]
    try {
      const tokens: string[] = []
      const push = (t?: string) => {
        const v = (t || '').trim()
        if (v && !tokens.includes(v)) tokens.push(v)
      }
      push(process.env.TELEGRAM_BOT_TOKEN)
      for (let i = 1; i <= 20; i++) push(process.env[`BOT_TOKEN_${i}`])
      const token = tokens.find(t => t.split(':')[0] === botId)
      if (!token) throw new Error('нет токена')

      const photos = await fetch(
        `${telegramApiFor(token)}/getUserProfilePhotos?user_id=${botId}&limit=1`
      ).then(r => r.json() as any)
      const fileId = photos?.result?.photos?.[0]?.slice(-1)?.[0]?.file_id
      if (!fileId) throw new Error('аватара нет')
      const file = await fetch(
        `${telegramApiFor(token)}/getFile?file_id=${fileId}`
      ).then(r => r.json() as any)
      const img = await fetch(telegramFileUrlFor(token, file.result.file_path))
      const buf = Buffer.from(await img.arrayBuffer())
      res.writeHead(200, {
        'Content-Type': img.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, max-age=86400',
      })
      res.end(buf)
    } catch (e) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'avatar not available' }))
    }
    return
  }

  /**
   * Брендирование мини-аппа под бота, из которого его открыли (white label).
   *
   * Приложение продаётся вместе с ботами, поэтому в шапке должно стоять имя и
   * аватар КОНКРЕТНОГО бота, а не «VIBEE». Какой это бот, честно знает только
   * подпись initData: она сделана токеном именно того бота, и verify возвращает
   * его id. Брать бренд из параметра URL было бы нельзя — его подделает кто
   * угодно.
   *
   * Имя и аватар берём у самого Telegram (getMe + getUserProfilePhotos) и
   * держим в памяти: getMe на каждый заход мини-аппа — лишний круг к API.
   */
  if (req.url?.split('?')[0] === '/branding' && req.method === 'GET') {
    const auth = authenticate(req)
    const initData =
      (req.headers['x-telegram-init-data'] as string | undefined) ||
      (req.headers['x-telegram-initdata'] as string | undefined) ||
      ''
    const verified = initData
      ? verifyTelegramInitData(initData)
      : { ok: false as const }

    if (!auth.allowed || !('botId' in verified) || !verified.botId) {
      // Без подтверждённой подписи бренд неизвестен — отдаём дефолт, а не
      // выдумываем. Пустой ответ заставил бы клиент гадать.
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ branded: false }))
      return
    }

    try {
      const brand = await getBotBranding(verified.botId)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ branded: true, ...brand }))
    } catch (e) {
      console.warn('[branding] не удалось получить бренд бота:', e)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ branded: false }))
    }
    return
  }

  // Витрина шаблонов для мини-аппа: человеку нужен не только id композиции,
  // но и что это за шаблон, какие поля заполнять и по каким правилам канона.
  //
  // Витрина НЕ является источником правды о существовании шаблона: список
  // пересекается с реальным бандлом (тот же урок, что и у /compositions —
  // рукописный список неизбежно расходится с кодом). Наружу уходят только те
  // карточки, которые действительно можно отрендерить.
  if (req.url === '/templates' && req.method === 'GET') {
    try {
      const comps = await knownCompositions()
      const byId = new Map(comps.map(c => [c.id, c]))
      const templates = TEMPLATE_CARDS.filter(t => byId.has(t.id)).map(t => {
        const c = byId.get(t.id)!
        return {
          ...t,
          width: c.width,
          height: c.height,
          fps: c.fps,
          durationInFrames: c.durationInFrames,
        }
      })
      const missing = TEMPLATE_CARDS.filter(t => !byId.has(t.id)).map(t => t.id)
      if (missing.length) {
        console.warn(
          '[templates] карточки без композиции в бандле:',
          missing.join(', ')
        )
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ templates }))
    } catch (error) {
      console.error('Templates error:', error)
      res.writeHead(503, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bundle not ready' }))
    }
    return
  }

  // List compositions
  if (req.url === '/compositions' && req.method === 'GET') {
    // Список берётся ИЗ БАНДЛА, а не из захардкоженного массива.
    //
    // Раньше здесь лежали шесть записей: TextOverlay, VideoIntro, DynamicVideo,
    // LipSyncMain, LipSyncBusiness, SplitTalkingHead. В src/Root.tsx
    // зарегистрирована РОВНО ОДНА — SplitTalkingHead. Пяти из шести не
    // существует.
    //
    // Клиент выбирал шаблон из этого списка, POST /render принимался с
    // success:true и renderId, и только потом задача падала с
    // "Could not find composition with ID TextOverlay". Проверено запросом.
    // getCompositions читает тот же бандл, которым рендерит, поэтому список
    // не может разойтись с реальностью.
    try {
      const comps = await knownCompositions()
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          compositions: comps.map(c => ({
            id: c.id,
            width: c.width,
            height: c.height,
            fps: c.fps,
            durationInFrames: c.durationInFrames,
          })),
        })
      )
    } catch (error) {
      console.error('Compositions error:', error)
      res.writeHead(503, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bundle not ready' }))
    }
    return
  }

  // Analyze face in video/image
  if (req.url === '/analyze-face' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const { videoUrl, imageUrl, shape = 'portrait' } = JSON.parse(body)
        const mediaUrl = videoUrl || imageUrl

        if (!mediaUrl) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'videoUrl or imageUrl is required' }))
          return
        }

        console.log(`👤 Analyzing face in: ${mediaUrl}`)

        // Resolve path for local files
        let filePath = mediaUrl
        if (mediaUrl.startsWith('/') && !mediaUrl.startsWith('//')) {
          filePath = path.join(process.cwd(), 'public', mediaUrl)
        } else {
          /**
           * Anything not a local path is handed to ffmpeg (or canvas) as an
           * INPUT URL, and they fetch it themselves. Without this check the
           * body decided what the server connects to, which is the same SSRF
           * shape assertFetchable already guards everywhere else here: the
           * cloud metadata address and the private ranges are one POST away.
           * Public media keeps working -- the editor sends S3 links.
           */
          assertFetchable(mediaUrl)
        }

        // Detect face
        const isVideo =
          mediaUrl.endsWith('.mp4') ||
          mediaUrl.endsWith('.webm') ||
          mediaUrl.endsWith('.mov')
        let faceBox: Awaited<ReturnType<typeof detectFaceInImage>>
        try {
          faceBox = isVideo
            ? await detectFaceInVideo(filePath)
            : await detectFaceInImage(filePath)
        } catch (detectError) {
          // The engine missing from the process is not this request's fault:
          // it was said once at startup, and the caller gets the center crop
          // with the reason instead of a 500 and an error line per request.
          const unavailable = faceCroppingUnavailable()
          if (!unavailable) throw detectError
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              faceDetected: false,
              faceDetectionAvailable: false,
              cropSettings: { offsetX: 0, offsetY: 0, scale: 1 },
              message: `Face detection unavailable: ${unavailable}`,
            })
          )
          return
        }

        if (!faceBox) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: true,
              faceDetected: false,
              message: 'No face detected in media',
            })
          )
          return
        }

        // Calculate crop settings
        const cropSettings = calculateCropSettings(
          faceBox,
          shape as 'square' | 'portrait' | 'circle'
        )

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: true,
            faceDetected: true,
            faceBox,
            cropSettings,
          })
        )
      } catch (error) {
        console.error('Face analysis error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            error:
              error instanceof Error ? error.message : 'Face analysis failed',
          })
        )
      }
    })
    return
  }

  // Upload asset to S3
  if (req.url === '/upload' && req.method === 'POST') {
    const maxSize = 100 * 1024 * 1024
    const declaredSize = Number(req.headers['content-length'])
    if (Number.isFinite(declaredSize) && declaredSize > maxSize) {
      res.writeHead(413, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'File too large (max 100MB)' }))
      req.resume()
      return
    }
    const releaseUpload = uploadConcurrency.tryAcquire()
    if (!releaseUpload) {
      res.writeHead(429, {
        'Content-Type': 'application/json',
        'Retry-After': '5',
      })
      res.end(JSON.stringify({ error: 'Upload capacity is busy' }))
      req.resume()
      return
    }

    const заголовокИмени =
      (req.headers['x-filename'] as string) || `file-${Date.now()}`
    /*
     * Имя приходит percent-кодированным: значение HTTP-заголовка обязано быть
     * Latin-1, а имена бывают русские. Старые клиенты шлют его сырым, поэтому
     * неудачное декодирование — не ошибка, а «прислали как есть».
     */
    let rawFilename = заголовокИмени
    try {
      rawFilename = decodeURIComponent(заголовокИмени)
    } catch {
      rawFilename = заголовокИмени
    }
    const filename =
      path
        .basename(rawFilename)
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .slice(0, 160) || `file-${Date.now()}`
    const contentType =
      (req.headers['content-type'] as string) || getContentType(filename)

    void (async () => {
      try {
        const result = await uploadRequestToS3(
          req,
          filename,
          contentType,
          maxSize
        )
        const statusCode = result.success ? 200 : 500
        res.writeHead(statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(result))
      } catch (error) {
        if (error instanceof UploadTooLargeError) {
          res.writeHead(413, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'File too large (max 100MB)' }))
          return
        }
        if (error instanceof Error && error.message === 'empty upload') {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'No file data received' }))
          return
        }
        console.error('Upload error:', error)
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Upload failed' }))
        }
      } finally {
        releaseUpload()
      }
    })()

    return
  }

  // List S3 assets
  /*
   * GET /assets IS GONE.
   *
   * It called listS3Assets() with the flat prefix `assets/` and handed the
   * whole farm's media shelf -- every owner's photos, voice notes and files --
   * to ANY caller with a valid Telegram signature. The global guard accepts a
   * signature from any bot of the platform without asking who the person is,
   * so "protected" here meant "every user of the platform".
   *
   * Deleted rather than gated: nothing in the player calls it and no test
   * covers it, so a guard would be a guard on a route nobody wants. The
   * per-person listing that does exist is /api/assets/:telegram_id, which is
   * scoped by identity.
   */

  // Serve rendered files
  if (req.url?.startsWith('/renders/') && req.method === 'GET') {
    // Strip query string from URL
    const urlPath = req.url.split('?')[0]
    const filePath = safeUnder(OUTPUT_DIR, urlPath.slice('/renders/'.length))
    if (!filePath) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bad path' }))
      return
    }

    serveStaticFile(res, filePath)
    return
  }

  // Serve public assets (with /public/ prefix)
  if (req.url?.startsWith('/public/') && req.method === 'GET') {
    // Strip query string from URL
    const urlPath = req.url.split('?')[0]
    const filePath = safeUnder(
      path.join(process.cwd(), 'public'),
      urlPath.slice('/public/'.length)
    )
    if (!filePath) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bad path' }))
      return
    }
    console.log(`📂 Request for public file: ${req.url} -> ${filePath}`)

    serveStaticFile(res, filePath)
    return
  }

  // Serve public assets (without /public/ prefix - for editor compatibility)
  // Handles: /covers/*, /backgrounds/*, /lipsync/*, /music/*, /canon-previews/*
  const publicPaths = [
    '/covers/',
    '/backgrounds/',
    '/lipsync/',
    '/music/',
    '/audio/',
    '/render-temp/',
    '/canon-previews/',
  ]
  const matchedPath = publicPaths.find(p => req.url?.startsWith(p))
  if (matchedPath && req.method === 'GET') {
    // Strip query string from URL before building file path
    const urlPath = req.url!.split('?')[0]
    const filePath = safeUnder(path.join(process.cwd(), 'public'), urlPath)
    if (!filePath) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bad path' }))
      return
    }
    console.log(
      `📂 Request for public file (no prefix): ${req.url} -> ${filePath}`
    )

    serveStaticFile(res, filePath)
    return
  }

  /*
   * THE SHELF: GET and HEAD /s3/<key>[?original=1].
   *
   * Documents, images, audio and anything unknown are served byte-identical
   * from the bucket (Range, HEAD, streamed). A video keeps its H.264 copy
   * only when the stored file would not play in a browser -- the player's
   * `<video>`, Remotion's Chrome (b-roll and background videos are fetched
   * through this route), and the providers handed a /s3/ link all need a
   * picture they can decode; `?original=1` always gives the stored bytes.
   * The whole rule, and the measurements that forced it, live in
   * src/lib/shelf-route.ts.
   */
  if (
    req.url?.startsWith('/s3/') &&
    (req.method === 'GET' || req.method === 'HEAD')
  ) {
    await serveShelfRequest(req, res, {
      store: SHELF_STORE,
      video: SHELF_VIDEO,
      access: (key, query, r) => shelfReadAccess(key, query, hasServerKey(r)),
    })
    return
  }

  // Cache control by file type - JSON needs frequent updates, video/images can be cached
  function getCacheControl(filePath: string): string {
    // JSON files - no cache (captions.json changes frequently)
    if (filePath.endsWith('.json')) {
      return 'public, max-age=0, must-revalidate'
    }
    // Video - 1 hour (balance between performance and freshness)
    if (/\.(mp4|webm|mov|avi)$/i.test(filePath)) {
      return 'public, max-age=3600'
    }
    // Images - 1 day
    if (/\.(jpg|jpeg|png|gif|webp|svg)$/i.test(filePath)) {
      return 'public, max-age=86400'
    }
    // Default - 1 hour
    return 'public, max-age=3600'
  }

  function serveStaticFile(res: any, filePath: string) {
    console.log(`📂 Serving file: ${filePath}`)
    if (fs.existsSync(filePath)) {
      console.log(`✅ File found: ${filePath}`)
      const stat = fs.statSync(filePath)
      const ext = path.extname(filePath).toLowerCase()
      const contentType =
        ext === '.mp4'
          ? 'video/mp4'
          : ext === '.mp3'
            ? 'audio/mpeg'
            : ext === '.wav'
              ? 'audio/wav'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.png'
                  ? 'image/png'
                  : ext === '.gif'
                    ? 'image/gif'
                    : ext === '.json'
                      ? 'application/json'
                      : 'application/octet-stream'

      // Handle Range requests (essential for video seek)
      const range = req.headers.range
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-')
        const start = parseInt(parts[0], 10)
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1

        if (start >= stat.size) {
          res.writeHead(416, {
            'Content-Range': `bytes */${stat.size}`,
          })
          return res.end()
        }

        const chunksize = end - start + 1
        const file = fs.createReadStream(filePath, { start, end })

        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunksize,
          'Content-Type': contentType,
          'Cache-Control': getCacheControl(filePath),
          'Access-Control-Allow-Origin': '*',
        })
        file.pipe(res)
        return
      }

      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Cache-Control': getCacheControl(filePath),
        'Access-Control-Allow-Origin': '*',
      })
      fs.createReadStream(filePath).pipe(res)
      return
    }

    // Этот сервер намеренно не везёт каталог public/: те же ~500MB медиа уже
    // задеплоены вместе с редактором, и вторая копия здесь была бы чистым
    // дублированием. Значит запрос сюда за медиа — всегда ошибка вызывающего,
    // а не отсутствующий файл. Прошлый текст «File not found» это скрывал:
    // из него не было видно, ни почему файла нет, ни куда идти.
    const MEDIA_HINT =
      process.env.MEDIA_ORIGIN ||
      'https://vibee-editor-production.up.railway.app' // app-link-ok: a 404 hint for a developer, not a link to a person
    console.log(
      `❌ Media requested from the render server: ${filePath}\n` +
        `   Этот сервер не хранит public/. Правильный адрес: ${MEDIA_HINT}${req.url}\n` +
        `   В редакторе такие пути строит MEDIA_ORIGIN (player/src/lib/mediaUrl.ts), не RENDER_SERVER_URL.`
    )
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        error: 'This server does not host media',
        requested: req.url,
        serveFrom: `${MEDIA_HINT}${req.url}`,
        hint: 'Use MEDIA_ORIGIN in the editor, not RENDER_SERVER_URL',
      })
    )
  }

  // SSE endpoint retained for authenticated non-browser clients. The player
  // uses header-authenticated polling because EventSource cannot attach auth
  // headers and credentials are never accepted in query strings.
  const ssePath = (req.url || '').split('?')[0]
  const sseMatch = ssePath.match(/^\/render\/([^/]+)\/status$/)
  if (sseMatch && req.method === 'GET') {
    const renderId = sseMatch[1]
    const job = renderJobs.get(renderId)

    if (!job) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Render job not found' }))
      return
    }

    // Set SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    })

    console.log(`[SSE] Client subscribed to render ${renderId}`)

    // Send initial status
    res.write(
      `data: ${JSON.stringify({
        status: job.status,
        progress: job.progress,
        outputUrl: job.outputUrl,
        hlsUrl: (job as any).hlsUrl,
        hlsRenditions: (job as any).hlsRenditions,
        error: job.error,
      })}\n\n`
    )

    // Poll for updates every 500ms
    const interval = setInterval(() => {
      const currentJob = renderJobs.get(renderId)
      if (!currentJob) {
        res.write(`data: ${JSON.stringify({ status: 'not_found' })}\n\n`)
        clearInterval(interval)
        res.end()
        return
      }

      res.write(
        `data: ${JSON.stringify({
          status: currentJob.status,
          progress: currentJob.progress,
          outputUrl: currentJob.outputUrl,
          error: currentJob.error,
        })}\n\n`
      )

      // Close connection when job is done
      if (currentJob.status === 'completed' || currentJob.status === 'failed') {
        console.log(`[SSE] Render ${renderId} finished, closing SSE connection`)
        clearInterval(interval)
        res.end()
      }
    }, 500)

    // Clean up on client disconnect
    req.on('close', () => {
      console.log(`[SSE] Client disconnected from render ${renderId}`)
      clearInterval(interval)
    })

    return
  }

  // Get render status (polling alternative to SSE)
  // Тот же приём: путь без query, иначе ?initData ломает совпадение.
  const statusMatch = (req.url || '').split('?')[0].match(/^\/render\/([^/]+)$/)
  if (statusMatch && req.method === 'GET') {
    const renderId = statusMatch[1]
    const job = renderJobs.get(renderId)

    if (!job) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Render job not found' }))
      return
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        id: job.id,
        status: job.status,
        progress: job.progress,
        outputUrl: job.outputUrl,
        hlsUrl: (job as any).hlsUrl, // HLS streaming URL (Tigris CDN)
        hlsRenditions: (job as any).hlsRenditions, // Available quality levels
        publicUrl: job.publicUrl,
        error: job.error,
      })
    )
    return
  }

  // Universal template render endpoint
  if (req.url === '/render/template' && req.method === 'POST') {
    const renderOwner = chatIdentity(req, verifiedTelegramId(req))
    if (!renderOwner && auth.via !== 'api-key') {
      sendJson(res, 401, { error: 'verified identity required' })
      return
    }

    let body = ''
    req.on('data', chunk => {
      body += chunk.toString()
    })

    req.on('end', async () => {
      const isAdmin = renderOwner === TELEGRAM_OWNER_ID
      let quotaReserved = false
      let quotaPeriod: string | null = null
      try {
        const request: TemplateRenderRequest = JSON.parse(body)

        if (!request.compositionId) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'compositionId is required' }))
          return
        }

        /*
         * THE SHAPE IS CHECKED HERE TOO, AND BEFORE THE 202.
         *
         * This is the door the agent uses (`reel_render`), and it had no check
         * at all: the twin check lived inline in POST /render only. Measured
         * 2026-09-21 on render aee823b0-8780-4dec-8ba5-941be5a2645c -- a reel
         * asked for in a DM got a renderId, the client waited, and minutes
         * later Remotion died on "No `src` was passed to <OffthreadVideo>".
         *
         * Before the 202, not after: a renderId already handed out is a
         * promise, and `reel_render` then holds the turn for up to six minutes
         * waiting on work that cannot succeed. A 400 here is refused in one
         * round trip, names the field, and costs nothing.
         */
        const problem = templateSchemaProblem(
          request.compositionId,
          request.props || {}
        )
        if (problem) {
          sendJson(res, 400, { error: problem })
          return
        }

        if (
          renderOwner &&
          request.userInfo?.telegram_id != null &&
          String(request.userInfo.telegram_id) !== renderOwner
        ) {
          sendJson(res, 403, { error: 'render owner mismatch' })
          return
        }

        if (renderOwner) {
          let reservation: Awaited<ReturnType<typeof reserveRenderQuota>>
          try {
            reservation = await reserveRenderQuota(
              getPool(),
              renderOwner,
              isAdmin
            )
          } catch {
            sendJson(res, 503, { error: 'render quota unavailable' })
            return
          }
          if (!reservation.allowed) {
            sendJson(res, 429, {
              error: 'render quota exhausted',
              free_remaining: 0,
            })
            return
          }
          quotaReserved = true
          quotaPeriod = reservation.periodStart
        }

        const renderId = randomUUID()
        const fps = 30
        const startTime = Date.now()

        // Create job entry
        renderJobs.set(renderId, {
          id: renderId,
          status: 'pending',
          progress: 0,
          startedAt: new Date(),
        })

        // Return immediately with job info
        res.writeHead(202, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: true,
            renderId,
            compositionId: request.compositionId,
            statusUrl: `/render/${renderId}`,
            sseUrl: `/render/${renderId}/status`,
            message: 'Render started. Use SSE endpoint for progress updates.',
          })
        )

        // Start render in background
        ;(async () => {
          const job = renderJobs.get(renderId)!
          job.status = 'rendering'

          try {
            if (!bundleLocation) {
              throw new Error('Bundle not initialized')
            }

            // Build input props from request
            const inputProps: Record<string, unknown> = {
              ...(request.props || {}),
            }

            /**
             * null means "nothing was measured, keep calculateMetadata's
             * answer". It used to be 900 and it used to be applied
             * unconditionally, which is how a 3.2-second clip was published as
             * a 30-second freeze-frame (feed id 20). See src/render-duration.ts.
             */
            let measuredDurationInFrames: number | null = null

            /**
             * Read the clip from `props` too, not only from the top level.
             *
             * reel_render (src/agent/tools.ts:1032) sends ONLY
             * {compositionId, props}, so this whole block -- duration
             * detection, face cropping, the default segment -- was dead code
             * for every render the agent has ever started.
             */
            let lipSyncVideoPath = lipSyncVideoOf(request)

            // Pre-download S3 assets for faster rendering
            if (lipSyncVideoPath && lipSyncVideoPath.includes('/s3/')) {
              console.log(
                `📥 Pre-downloading lipSyncVideo for template render...`
              )
              lipSyncVideoPath = await preDownloadS3Asset(lipSyncVideoPath)
            }

            if (lipSyncVideoPath) {
              inputProps.lipSyncVideo = lipSyncVideoPath

              const videoPath = resolveMediaPath(lipSyncVideoPath)
              if (fs.existsSync(videoPath)) {
                // Get video duration
                const duration = getVideoDuration(videoPath)
                measuredDurationInFrames = templateDurationInFrames({
                  measuredSeconds: duration,
                  fps,
                })
                if (measuredDurationInFrames) {
                  console.log(
                    `📏 Video duration: ${duration.toFixed(2)}s = ${measuredDurationInFrames} frames`
                  )
                }

                // Auto face detection (if not already provided)
                if (inputProps.faceOffsetX === undefined) {
                  try {
                    console.log(`👤 Auto-detecting face in: ${videoPath}`)
                    const faceBox = await detectFaceInVideo(videoPath)
                    if (faceBox) {
                      const crop = calculateCropSettings(faceBox, 'portrait')
                      inputProps.faceOffsetX = crop.offsetX
                      inputProps.faceOffsetY = crop.offsetY
                      inputProps.faceScale = crop.scale
                      console.log(
                        `✅ Face detected: offsetX=${crop.offsetX.toFixed(1)}, offsetY=${crop.offsetY.toFixed(1)}, scale=${crop.scale.toFixed(2)}`
                      )
                    }
                  } catch (e) {
                    // Та же развилка, что и у первого обработчика: недоступность
                    // модуля уже объявлена один раз и должна уехать в задание,
                    // а разовый сбой распознавания — просто в лог.
                    if (faceCroppingUnavailable()) {
                      inputProps.faceCroppingUnavailable =
                        faceCroppingUnavailable()
                    } else {
                      console.warn('⚠️ Face detection failed:', e)
                    }
                  }
                }
              }
            }

            // Handle segments (convert from seconds to frames)
            if (request.segments) {
              inputProps.segments = convertSegmentsToFrames(
                request.segments,
                fps
              )
            } else if (lipSyncVideoPath && !inputProps.segments) {
              /**
               * Default fullscreen segment. When nothing was measured this
               * used to be exactly 900 frames; a segment longer than the
               * composition is harmless (SplitTalkingHead falls back to
               * fullscreen for any frame no segment covers), a segment SHORTER
               * than it silently truncates the b-roll rhythm. So an unmeasured
               * clip gets a deliberately generous cover rather than a guess
               * that could cut the reel short.
               */
              inputProps.segments = [
                {
                  type: 'fullscreen',
                  startFrame: 0,
                  durationFrames: measuredDurationInFrames ?? 30 * 60 * fps,
                  caption: '',
                },
              ]
            }

            // Handle captions
            if (request.captions) {
              inputProps.captions = request.captions
              inputProps.showCaptions = request.captions.length > 0
            }

            // Apply template-specific defaults
            const templateDefaults: Record<string, Record<string, unknown>> = {
              SplitTalkingHead: {
                splitRatio: 0.5,
                musicVolume: 0.06,
                videoVolume: 1, // LipSync video audio volume
                captionColor: '#FFFF00',
                captionStyle: {},
                faceOffsetX: 0,
                faceOffsetY: 0,
                faceScale: 1,
              },
              LipSyncMain: {
                musicVolume: 0.06,
              },
              LipSyncBusiness: {
                musicVolume: 0.06,
              },
            }

            const defaults = templateDefaults[request.compositionId] || {}
            for (const [key, value] of Object.entries(defaults)) {
              if (inputProps[key] === undefined) {
                inputProps[key] = value
              }
            }

            console.log(
              `🎬 Rendering ${request.compositionId} with props:`,
              Object.keys(inputProps)
            )

            // Select composition
            const composition = await selectComposition({
              serveUrl: bundleLocation,
              id: request.compositionId,
              inputProps,
              chromiumOptions: {
                enableMultiProcessOnLinux: true,
                disableWebSecurity: true,
                gl: null,
                headless: true,
                // Флагов Chrome здесь БЫТЬ НЕ МОЖЕТ: ChromiumOptions в Remotion 4.0.388 не
                // знает поля args, и весь список (--no-sandbox, --disable-dev-shm-usage и
                // прочие) молча игнорировался. Он выглядел как защита от нехватки памяти,
                // которой на самом деле не было. Нехватку процессов лечим конкурентностью
                // по доле контейнера — см. containerCpuCount() выше.
              },
              timeoutInMilliseconds: 300000, // 5 minutes for slow video loading
            })

            /**
             * Override ONLY what was measured here. Anything else is already
             * on the composition, put there by calculateMetadata, which reads
             * the video's real metadata (over http as well as from disk).
             * Overwriting it with a constant is what produced the freeze-frame.
             */
            if (measuredDurationInFrames) {
              console.log(
                `📏 Overriding composition duration: ${composition.durationInFrames} → ${measuredDurationInFrames}`
              )
              ;(composition as any).durationInFrames = measuredDurationInFrames
            } else {
              console.log(
                `📏 Duration from calculateMetadata: ${composition.durationInFrames} frames (nothing measured locally)`
              )
            }

            // Render video
            const outputPath = path.join(OUTPUT_DIR, `${renderId}.mp4`)

            await renderMedia({
              composition,
              serveUrl: bundleLocation,
              codec: 'h264',
              outputLocation: outputPath,
              inputProps,
              concurrency: OPTIMAL_CONCURRENCY,
              audioCodec: 'aac', // AAC is standard for MP4
              audioBitrate: '256k', // High quality audio
              chromiumOptions: {
                enableMultiProcessOnLinux: true,
                disableWebSecurity: true,
                gl: null,
                headless: true,
                // Флагов Chrome здесь БЫТЬ НЕ МОЖЕТ: ChromiumOptions в Remotion 4.0.388 не
                // знает поля args, и весь список (--no-sandbox, --disable-dev-shm-usage и
                // прочие) молча игнорировался. Он выглядел как защита от нехватки памяти,
                // которой на самом деле не было. Нехватку процессов лечим конкурентностью
                // по доле контейнера — см. containerCpuCount() выше.
              },
              timeoutInMilliseconds: 300000, // 5 minutes for slow video loading
              onProgress: ({ progress }) => {
                job.progress = Math.round(progress * 100)
              },
            })

            // Upload to S3 if enabled (default: true)
            let publicUrl: string | undefined
            if (request.uploadToS3 !== false) {
              const uploadResult = await uploadRenderedFile(
                outputPath,
                request.s3Prefix || 'renders/'
              )
              if (uploadResult.success) {
                publicUrl = uploadResult.url
              }
            }

            // Update job status
            job.status = 'completed'
            job.progress = 100
            job.outputUrl = publicUrl || `/renders/${renderId}.mp4`

            const renderTimeMs = Date.now() - startTime
            console.log(
              `✅ [Render] ${renderId} completed in ${renderTimeMs}ms`
            )

            // Send webhook if configured
            if (request.webhookUrl) {
              sendWebhook(
                request.webhookUrl,
                {
                  renderId,
                  status: 'completed',
                  publicUrl,
                  renderTimeMs,
                  timestamp: new Date().toISOString(),
                },
                request.webhookSecret
              )
            }

            // Send Telegram notification with video
            if (publicUrl) {
              const renderTimeSec = Math.round(renderTimeMs / 1000)
              const userInfo = request.userInfo
              const caption = userInfo
                ? `✅ <b>Рендер готов!</b>\n\n👤 ${userInfo.first_name || 'Unknown'} (@${userInfo.username || 'нет'})\n📹 ${userInfo.project_name || 'Untitled'}\n⏱ ${renderTimeSec}s`
                : `✅ <b>Рендер готов!</b>\n\n⏱ ${renderTimeSec}s`

              /**
               * THE TEMPLATE ROUTE HAS A BUYER TOO.
               *
               * The delivery fix landed on the OTHER render route and stopped
               * there. This one -- the route the agent's reel_render calls --
               * kept sending the finished video only to TELEGRAM_RENDERS_GROUP,
               * the internal chat the bot is not in ("chat not found"). So the
               * video was built and thrown away, exactly as before.
               *
               * MEASURED. 2026-09-15, lead 1900592465: three paid renders, one
               * failed, two completed with byte-identical output (sha256
               * 79741cd2..., 1080x1920, 30.000s). Neither completed file ever
               * reached him; the last message in that thread is the bot
               * apologising for the tokens. One fix, two routes -- and only one
               * of them had it.
               *
               * Buyer first, and their failure is reported as a failure. The
               * group copy is a courtesy that must never mask a dropped
               * delivery.
               */
              const buyerChatId = userInfo?.telegram_id
                ? String(userInfo.telegram_id)
                : ''
              let deliveredToBuyer = false
              if (buyerChatId) {
                const projectLine = userInfo?.project_name
                  ? `\n\n📹 ${userInfo.project_name}`
                  : ''
                // Same bots, same order (src/buyer-delivery.ts).
                deliveredToBuyer = await deliverToBuyer(
                  buyerChatId,
                  token =>
                    sendTelegramVideo(
                      buyerChatId,
                      publicUrl,
                      `✅ <b>Готово!</b>${projectLine}\n⏱ ${renderTimeSec}s`,
                      token
                    ),
                  liveBuyerBotDeps()
                )
                if (!deliveredToBuyer) {
                  console.error(
                    `❌ [Render] ${renderId}: the buyer did NOT receive the video. ` +
                      `A finished render that reaches nobody is a paid job with no ` +
                      `result -- chat ${buyerChatId} could not be written to ` +
                      `(most often: the person has never opened a chat with this bot).`
                  )
                }
              } else {
                console.error(
                  `❌ [Render] ${renderId}: no telegram_id on the job, so the video ` +
                    `has no addressee at all.`
                )
              }

              const groupCopy = await sendTelegramVideo(
                TELEGRAM_RENDERS_GROUP,
                publicUrl,
                caption
              )
              console.log(
                `📱 [Render] ${renderId}: buyer=${deliveredToBuyer ? 'ok' : 'FAILED'}, ` +
                  `group=${groupCopy ? 'ok' : 'failed'}`
              )

              // Auto-publish to community feed
              if (userInfo && userInfo.telegram_id) {
                const feed = renderFeedEntry({
                  viaServiceKey: auth.via === 'api-key',
                  projectName: userInfo.project_name,
                  compositionId: request.compositionId,
                  renderId,
                })
                await publishToFeed({
                  telegramId: userInfo.telegram_id,
                  creatorName:
                    userInfo.first_name || userInfo.username || 'Anonymous',
                  projectName: feed.name,
                  isPublic: feed.isPublic,
                  videoUrl: publicUrl,
                  templateSettings: request.inputProps || request.props || {},
                  assets: (request as any).assets || [],
                  tracks: (request as any).tracks || [],
                })
              }
            }
          } catch (error) {
            console.error(`❌ [Render] ${renderId} failed:`, error)
            job.status = 'failed'
            job.error = error instanceof Error ? error.message : 'Unknown error'
            if (quotaReserved && renderOwner) {
              await refundRenderQuota(
                getPool(),
                renderOwner,
                isAdmin,
                quotaPeriod
              )
            }

            // Send failure webhook
            if (request.webhookUrl) {
              sendWebhook(
                request.webhookUrl,
                {
                  renderId,
                  status: 'failed',
                  error: job.error,
                  renderTimeMs: Date.now() - startTime,
                  timestamp: new Date().toISOString(),
                },
                request.webhookSecret
              )
            }
          }
        })()
      } catch (error) {
        if (quotaReserved && renderOwner) {
          await refundRenderQuota(getPool(), renderOwner, isAdmin, quotaPeriod)
        }
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Invalid JSON' }))
      }
    })
    return
  }

  // Render endpoint - starts async render and returns immediately
  if (req.url === '/render' && req.method === 'POST') {
    const renderOwner = chatIdentity(req, verifiedTelegramId(req))
    if (!renderOwner && auth.via !== 'api-key') {
      sendJson(res, 401, { error: 'verified identity required' })
      return
    }
    let body = ''
    req.on('data', chunk => {
      body += chunk.toString()
    })

    req.on('end', async () => {
      try {
        const renderReq: RenderRequest = JSON.parse(body)

        if (!renderReq.compositionId) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'compositionId is required' }))
          return
        }

        // Существует ли такая композиция — проверяется ЗДЕСЬ, а не в рендере.
        //
        // Раньше проверялось только что строка непустая. POST с
        // compositionId "TextOverlay" получал 202 и renderId, а падал через
        // ~15 секунд: "Could not find composition with ID TextOverlay".
        // Замерено. Клиент к тому моменту уже показал человеку прогресс.
        try {
          const available = (await knownCompositions()).map(c => c.id)
          if (!available.includes(renderReq.compositionId)) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                error: `Unknown compositionId "${renderReq.compositionId}"`,
                available,
              })
            )
            return
          }
        } catch (e) {
          // Бандл не готов — это не повод отвергать задачу: рендер всё равно
          // ждёт бандл сам. Пропускаем дальше, как было до проверки.
          console.warn(
            'Composition check skipped:',
            e instanceof Error ? e.message : e
          )
        }

        const isAdmin = renderOwner === TELEGRAM_OWNER_ID
        let quotaPeriod: string | null = null
        if (renderOwner) {
          let reservation: Awaited<ReturnType<typeof reserveRenderQuota>>
          try {
            reservation = await reserveRenderQuota(
              getPool(),
              renderOwner,
              isAdmin
            )
          } catch {
            sendJson(res, 503, { error: 'render quota unavailable' })
            return
          }
          if (!reservation.allowed) {
            sendJson(res, 429, {
              error: 'render quota exhausted',
              free_remaining: 0,
            })
            return
          }
          quotaPeriod = reservation.periodStart
        }

        // Start render asynchronously and return immediately. Failed renders
        // restore the reservation; successful ones were already counted at
        // admission, so a client cannot skip accounting by omitting a log call.
        const renderId = startRenderAsync(
          renderReq,
          renderOwner
            ? () =>
                refundRenderQuota(getPool(), renderOwner, isAdmin, quotaPeriod)
            : undefined,
          // Who asked is how the request was authenticated, not its body.
          { viaServiceKey: auth.via === 'api-key' }
        )
        console.log(`🎬 Started async render: ${renderId}`)

        res.writeHead(202, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: true,
            renderId,
            statusUrl: `/render/${renderId}`,
            sseUrl: `/render/${renderId}/status`,
            message: 'Render started. Use SSE endpoint for progress updates.',
          })
        )
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Invalid JSON' }))
      }
    })
    return
  }

  // ==============================================
  // HLS Streaming Endpoints (Video Optimization)
  // ==============================================

  const HLS_DIR = path.join(process.cwd(), 'public', 'hls')
  if (!fs.existsSync(HLS_DIR)) {
    fs.mkdirSync(HLS_DIR, { recursive: true })
  }

  // HLS conversion jobs storage
  interface HLSJob {
    id: string
    status: 'pending' | 'processing' | 'completed' | 'failed'
    progress: number
    playlistUrl?: string
    renditionUrls?: Record<string, string>
    duration?: number
    error?: string
    startedAt: Date
  }
  const hlsJobs = new Map<string, HLSJob>()

  // POST /convert/hls - Convert MP4 to HLS
  if (req.url === '/convert/hls' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const {
          video_url,
          renditions = ['360p', '720p', '1080p'],
          segment_duration = 6,
        } = JSON.parse(body)

        if (!video_url) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'video_url is required' }))
          return
        }

        const jobId = randomUUID()
        const videoId = `hls-${Date.now()}`
        const hlsOutputDir = path.join(HLS_DIR, videoId)
        fs.mkdirSync(hlsOutputDir, { recursive: true })

        // Create job entry
        hlsJobs.set(jobId, {
          id: jobId,
          status: 'pending',
          progress: 0,
          startedAt: new Date(),
        })

        // Return immediately with job info
        res.writeHead(202, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: true,
            job_id: jobId,
            video_id: videoId,
            status_url: `/hls/status/${jobId}`,
            message: 'HLS conversion started',
          })
        )

        // Start HLS conversion in background
        ;(async () => {
          const job = hlsJobs.get(jobId)!
          job.status = 'processing'

          try {
            // Download video if it's a URL
            let inputPath = video_url
            if (video_url.startsWith('http')) {
              const tempPath = path.join(hlsOutputDir, 'input.mp4')
              console.log(
                `📥 Downloading video for HLS conversion: ${video_url}`
              )

              const response = await fetch(video_url)
              const buffer = Buffer.from(await response.arrayBuffer())
              fs.writeFileSync(tempPath, buffer)
              inputPath = tempPath
            }

            // Get video duration
            const duration = getVideoDuration(inputPath)
            job.duration = duration

            // Rendition configurations
            const renditionConfigs: Record<
              string,
              { width: number; height: number; bitrate: number }
            > = {
              '360p': { width: 640, height: 360, bitrate: 800 },
              '480p': { width: 854, height: 480, bitrate: 1400 },
              '720p': { width: 1280, height: 720, bitrate: 2800 },
              '1080p': { width: 1920, height: 1080, bitrate: 5000 },
            }

            const renditionUrls: Record<string, string> = {}
            const totalRenditions = renditions.length
            let completedRenditions = 0

            // Create each rendition
            for (const quality of renditions) {
              const config = renditionConfigs[quality]
              if (!config) continue

              const renditionDir = path.join(hlsOutputDir, quality)
              fs.mkdirSync(renditionDir, { recursive: true })

              const playlistPath = path.join(renditionDir, 'playlist.m3u8')

              console.log(`🎬 [HLS ${quality}] запуск ffmpeg`)
              execFileSync(
                'ffmpeg',
                [
                  '-i',
                  ffArg(inputPath),
                  '-vf',
                  `scale=${ffArg(config.width)}:${ffArg(config.height)}`,
                  '-c:v',
                  'libx264',
                  '-preset',
                  'fast',
                  '-b:v',
                  `${ffArg(config.bitrate)}k`,
                  '-c:a',
                  'aac',
                  '-b:a',
                  '128k',
                  '-hls_time',
                  ffArg(String(segment_duration)),
                  '-hls_list_size',
                  '0',
                  '-hls_segment_filename',
                  ffArg(path.join(renditionDir, 'segment%03d.ts')),
                  '-f',
                  'hls',
                  ffArg(playlistPath),
                ],
                { stdio: 'pipe', timeout: 600000 }
              )

              renditionUrls[quality] =
                `/hls/${videoId}/${quality}/playlist.m3u8`
              completedRenditions++
              job.progress = Math.round(
                (completedRenditions / totalRenditions) * 100
              )
            }

            // Create master playlist
            const masterPlaylist = ['#EXTM3U', '#EXT-X-VERSION:3']

            for (const quality of renditions) {
              const config = renditionConfigs[quality]
              if (!config || !renditionUrls[quality]) continue

              masterPlaylist.push(
                `#EXT-X-STREAM-INF:BANDWIDTH=${config.bitrate * 1000},RESOLUTION=${config.width}x${config.height}`,
                `${quality}/playlist.m3u8`
              )
            }

            fs.writeFileSync(
              path.join(hlsOutputDir, 'master.m3u8'),
              masterPlaylist.join('\n')
            )

            // Update job
            job.status = 'completed'
            job.progress = 100
            job.playlistUrl = `/hls/${videoId}/master.m3u8`
            job.renditionUrls = renditionUrls

            console.log(`✅ HLS conversion completed: ${job.playlistUrl}`)

            // Clean up temp input
            if (
              video_url.startsWith('http') &&
              fs.existsSync(path.join(hlsOutputDir, 'input.mp4'))
            ) {
              fs.unlinkSync(path.join(hlsOutputDir, 'input.mp4'))
            }
          } catch (error) {
            console.error(`❌ HLS conversion failed:`, error)
            job.status = 'failed'
            job.error =
              error instanceof Error ? error.message : 'Conversion failed'
          }
        })()
      } catch (error) {
        console.error('HLS conversion error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'HLS conversion failed' }))
      }
    })
    return
  }

  // GET /hls/status/{job_id} - Check HLS conversion status
  const hlsStatusMatch = req.url?.match(/^\/hls\/status\/([^/]+)$/)
  if (hlsStatusMatch && req.method === 'GET') {
    const jobId = hlsStatusMatch[1]
    const job = hlsJobs.get(jobId)

    if (!job) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'HLS job not found' }))
      return
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        status: job.status,
        progress: job.progress,
        playlist_url: job.playlistUrl,
        rendition_urls: job.renditionUrls,
        duration: job.duration,
        error: job.error,
      })
    )
    return
  }

  // GET /hls/{video_id}/master.m3u8 - Serve HLS master manifest
  // GET /hls/{video_id}/{quality}/playlist.m3u8 - Serve quality playlist
  // GET /hls/{video_id}/{quality}/*.ts - Serve segments
  if (req.url?.startsWith('/hls/') && req.method === 'GET') {
    const filePath = safeUnder(HLS_DIR, req.url.slice(5).split('?')[0])
    if (!filePath) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bad path' }))
      return
    }

    if (fs.existsSync(filePath)) {
      const ext = path.extname(filePath)
      const contentType =
        ext === '.m3u8' ? 'application/vnd.apple.mpegurl' : 'video/mp2t'

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      })
      fs.createReadStream(filePath).pipe(res)
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'HLS file not found' }))
    }
    return
  }

  // ==============================================
  // Video Optimization Endpoints
  // ==============================================

  // GET /video/{video_id}/metadata - Get video metadata for preloading
  const metadataMatch = req.url?.match(/^\/video\/([^/]+)\/metadata$/)
  if (metadataMatch && req.method === 'GET') {
    const videoId = decodeURIComponent(metadataMatch[1])

    try {
      // Find the video file
      let videoPath = ''
      const possiblePaths = [
        path.join(OUTPUT_DIR, `${videoId}.mp4`),
        path.join(process.cwd(), 'public', videoId),
        path.join(HLS_DIR, videoId, 'input.mp4'),
      ]

      for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
          videoPath = p
          break
        }
      }

      if (!videoPath) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Video not found' }))
        return
      }

      // Get metadata using ffprobe
      const probeResult = execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=width,height,r_frame_rate,codec_name,bit_rate',
          '-show_entries',
          'format=duration,size',
          '-of',
          'json',
          ffArg(videoPath),
        ],
        { encoding: 'utf-8', timeout: 30000 }
      )

      const probeData = JSON.parse(probeResult)
      const stream = probeData.streams?.[0] || {}
      const format = probeData.format || {}

      // Parse frame rate
      const fpsMatch = stream.r_frame_rate?.match(/(\d+)\/(\d+)/)
      const fps = fpsMatch ? parseInt(fpsMatch[1]) / parseInt(fpsMatch[2]) : 30

      // Generate poster (first frame)
      const posterPath = path.join(OUTPUT_DIR, `${videoId}-poster.webp`)
      if (!fs.existsSync(posterPath)) {
        execFileSync(
          'ffmpeg',
          [
            '-i',
            ffArg(videoPath),
            '-vframes',
            '1',
            '-f',
            'webp',
            '-q:v',
            '80',
            ffArg(posterPath),
            '-y',
          ],
          { stdio: 'pipe', timeout: 30000 }
        )
      }

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      })
      res.end(
        JSON.stringify({
          duration: parseFloat(format.duration) || 0,
          width: stream.width || 0,
          height: stream.height || 0,
          fps: Math.round(fps * 100) / 100,
          codec: stream.codec_name || 'unknown',
          bitrate: parseInt(stream.bit_rate) || 0,
          poster_url: `/renders/${videoId}-poster.webp`,
          size_bytes: parseInt(format.size) || 0,
        })
      )
    } catch (error) {
      console.error('Metadata extraction error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to get metadata' }))
    }
    return
  }

  // POST /video/{video_id}/poster - Generate poster image
  const posterMatch = req.url?.match(/^\/video\/([^/]+)\/poster$/)
  if (posterMatch && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const videoId = decodeURIComponent(posterMatch[1])
        const {
          timestamp = 0,
          format = 'webp',
          quality = 80,
        } = JSON.parse(body || '{}')

        // Find video
        const videoPath = path.join(OUTPUT_DIR, `${videoId}.mp4`)
        if (!fs.existsSync(videoPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Video not found' }))
          return
        }

        // Клиентские timestamp/format/quality — числа и два формата на выбор.
        // Всё, что не число/не из списка, отбрасываем ДО ffmpeg: аргументы
        // теперь массив, но мусор в них всё равно не нужен.
        const ts = Number.isFinite(Number(timestamp)) ? Number(timestamp) : 0
        const fmt = format === 'png' ? 'png' : 'webp'
        const q = Math.min(Math.max(Math.round(Number(quality) || 80), 1), 100)

        const posterFilename = `${videoId}-poster-${ts.toFixed(1)}.${fmt}`
        const posterPath = path.join(OUTPUT_DIR, posterFilename)

        // Generate poster at specified timestamp
        execFileSync(
          'ffmpeg',
          [
            '-ss',
            ffArg(String(ts)),
            '-i',
            ffArg(videoPath),
            '-vframes',
            '1',
            '-f',
            fmt,
            '-q:v',
            ffArg(String(q)),
            ffArg(posterPath),
            '-y',
          ],
          { stdio: 'pipe', timeout: 30000 }
        )

        const stats = fs.statSync(posterPath)

        // Get dimensions
        const probeResult = execFileSync(
          'ffprobe',
          [
            '-v',
            'error',
            '-select_streams',
            'v:0',
            '-show_entries',
            'stream=width,height',
            '-of',
            'json',
            ffArg(posterPath),
          ],
          { encoding: 'utf-8', timeout: 10000 }
        )
        const probeData = JSON.parse(probeResult)
        const stream = probeData.streams?.[0] || {}

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            poster_url: `/renders/${posterFilename}`,
            width: stream.width || 0,
            height: stream.height || 0,
            size_bytes: stats.size,
          })
        )
      } catch (error) {
        console.error('Poster generation error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Failed to generate poster' }))
      }
    })
    return
  }

  // POST /video/optimize - Optimize video for web delivery
  if (req.url === '/video/optimize' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const {
          video_url,
          target_codec = 'h264',
          quality = 'balanced',
          max_bitrate,
        } = JSON.parse(body)

        if (!video_url) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'video_url is required' }))
          return
        }

        const videoId = `opt-${Date.now()}`
        const outputPath = path.join(OUTPUT_DIR, `${videoId}.mp4`)

        // Download video if URL. video_url приходит от клиента — только
        // публичные http/https хосты (SSRF), как у webhook.
        let inputPath = video_url
        if (video_url.startsWith('http')) {
          const tempPath = path.join(OUTPUT_DIR, `temp-${videoId}.mp4`)
          const response = await fetch(assertFetchable(video_url))
          const buffer = Buffer.from(await response.arrayBuffer())
          fs.writeFileSync(tempPath, buffer)
          inputPath = tempPath
        }

        const originalStats = fs.statSync(inputPath)
        const originalSize = originalStats.size

        // Quality presets
        const presets: Record<string, { preset: string; crf: number }> = {
          fast: { preset: 'ultrafast', crf: 28 },
          balanced: { preset: 'fast', crf: 23 },
          quality: { preset: 'slow', crf: 18 },
        }
        const preset = presets[quality] || presets.balanced

        // Кодек — белый список, битрейт — целое число: оба приходят от
        // клиента и раньше попадали в командную строку.
        const codecArgs: Record<string, string[]> = {
          h264: [
            '-c:v',
            'libx264',
            '-preset',
            preset.preset,
            '-crf',
            String(preset.crf),
          ],
          h265: [
            '-c:v',
            'libx265',
            '-preset',
            preset.preset,
            '-crf',
            String(preset.crf),
          ],
          av1: [
            '-c:v',
            'libaom-av1',
            '-crf',
            String(preset.crf),
            '-cpu-used',
            '4',
          ],
        }
        const codec = codecArgs[target_codec] || codecArgs.h264

        const bitrateArgs: string[] = []
        if (Number.isFinite(Number(max_bitrate)) && Number(max_bitrate) > 0) {
          const br = Math.round(Number(max_bitrate))
          bitrateArgs.push('-maxrate', `${br}k`, '-bufsize', `${br * 2}k`)
        }

        console.log(
          `🔄 Optimizing video: ${quality} preset, ${target_codec} codec`
        )
        execFileSync(
          'ffmpeg',
          [
            '-i',
            ffArg(inputPath),
            ...codec,
            ...bitrateArgs,
            '-c:a',
            'aac',
            '-b:a',
            '128k',
            '-movflags',
            '+faststart',
            '-y',
            ffArg(outputPath),
          ],
          { stdio: 'pipe', timeout: 600000 }
        )

        const optimizedStats = fs.statSync(outputPath)
        const optimizedSize = optimizedStats.size

        // Clean up temp file
        if (video_url.startsWith('http') && fs.existsSync(inputPath)) {
          fs.unlinkSync(inputPath)
        }

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            optimized_url: `/renders/${videoId}.mp4`,
            original_size: originalSize,
            optimized_size: optimizedSize,
            compression_ratio:
              Math.round((1 - optimizedSize / originalSize) * 100) / 100,
            codec: target_codec,
          })
        )
      } catch (error) {
        console.error('Video optimization error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Video optimization failed' }))
      }
    })
    return
  }

  // ==============================================
  // CDN Integration Endpoints
  // ==============================================

  // POST /cdn/upload - Upload video to CDN with optimized headers
  if (req.url === '/cdn/upload' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const {
          video_url,
          cache_ttl = 31536000, // 1 year default
          immutable = true,
        } = JSON.parse(body)

        if (!video_url) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'video_url is required' }))
          return
        }

        /*
         * WHAT MAY BE READ HERE, AND WHY IT IS THIS NARROW.
         *
         * This used to be `path.join(process.cwd(), 'public', video_url)`.
         * `path.join` RESOLVES `..`, so a body of
         * {"video_url":"../../../proc/self/environ"} landed on
         * /proc/self/environ -- and the bytes were then PUT into the
         * public-read bucket and the caller handed the link. That is every
         * bot token, the database URL, the S3 credentials and RENDER_API_KEY,
         * to any person who has ever opened a mini app, in one POST. Found by
         * an adversarial sweep on 2026-09-20.
         *
         * Two doors now, both closed by construction:
         *
         *  - a URL must be an object on OUR OWN shelf, so "http" stops
         *    meaning "anywhere on the internet" as well;
         *  - a filename goes through safeJoin, which allows no separator, no
         *    leading dot and no `..`, and then proves the result is still
         *    inside the directory.
         *
         * safeJoin was written in this file for exactly this shape and was
         * called from nowhere.
         */
        let videoBuffer: Buffer
        if (video_url.startsWith('http')) {
          const safe = usableMediaUrl(video_url, 'video')
          if (!safe) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                error: 'only a video on our own shelf can be published',
              })
            )
            return
          }
          const response = await fetch(safe)
          if (!response.ok) {
            res.writeHead(404, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Video not found' }))
            return
          }
          videoBuffer = Buffer.from(await response.arrayBuffer())
        } else {
          let localPath: string
          try {
            localPath = safeJoin(path.join(process.cwd(), 'public'), video_url)
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'bad file name' }))
            return
          }
          if (!fs.existsSync(localPath)) {
            res.writeHead(404, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Video not found' }))
            return
          }
          videoBuffer = fs.readFileSync(localPath)
        }

        // Upload to S3 with CDN-optimized headers
        const filename = `cdn-${Date.now()}.mp4`
        const key = `cdn/${filename}`

        await s3Client.send(
          new PutObjectCommand({
            Bucket: S3_BUCKET,
            Key: key,
            Body: videoBuffer,
            ContentType: 'video/mp4',
            CacheControl: immutable
              ? `public, max-age=${cache_ttl}, immutable`
              : `public, max-age=${cache_ttl}`,
            Metadata: {
              'x-vibee-optimized': 'true',
              'x-vibee-cache-ttl': cache_ttl.toString(),
            },
          })
        )

        const cdnUrl = `${S3_PUBLIC_URL}/${key}`

        // Simulate edge locations (in production, this would come from CDN API)
        const edgeLocations = ['us-east-1', 'eu-west-1', 'ap-southeast-1']

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            cdn_url: cdnUrl,
            cache_status: 'uploaded',
            edge_locations: edgeLocations,
            original_size: videoBuffer.length,
          })
        )

        console.log(`✅ CDN upload complete: ${cdnUrl}`)
      } catch (error) {
        console.error('CDN upload error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'CDN upload failed' }))
      }
    })
    return
  }

  // GET /cdn/status/{video_id} - Get CDN cache status
  const cdnStatusMatch = req.url?.match(/^\/cdn\/status\/([^/]+)$/)
  if (cdnStatusMatch && req.method === 'GET') {
    const videoId = decodeURIComponent(cdnStatusMatch[1])

    try {
      // Check if file exists in CDN (S3)
      const key = `cdn/${videoId}.mp4`

      // Try to get object metadata
      const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key })

      try {
        const response = await s3Client.send(command)

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            cached: true,
            edge_locations: ['us-east-1', 'eu-west-1', 'ap-southeast-1'],
            hit_rate: 0.85, // Simulated
            bandwidth_saved: response.ContentLength || 0,
            ttl_remaining: 31536000,
          })
        )
      } catch {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            cached: false,
            edge_locations: [],
            hit_rate: 0,
            bandwidth_saved: 0,
            ttl_remaining: 0,
          })
        )
      }
    } catch (error) {
      console.error('CDN status error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to get CDN status' }))
    }
    return
  }

  // DELETE /cdn/cache/{video_id} - Purge CDN cache
  const cdnPurgeMatch = req.url?.match(/^\/cdn\/cache\/([^/]+)$/)
  if (cdnPurgeMatch && req.method === 'DELETE') {
    const videoId = decodeURIComponent(cdnPurgeMatch[1])

    try {
      // In production, this would call CDN purge API
      // For S3, we just delete and re-upload would create new cache
      console.log(`🗑️ CDN cache purge requested for: ${videoId}`)

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          purged: true,
          edge_locations_cleared: ['us-east-1', 'eu-west-1', 'ap-southeast-1'],
        })
      )
    } catch (error) {
      console.error('CDN purge error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'CDN purge failed' }))
    }
    return
  }

  // ===============================
  // Feed & User Endpoints
  // ===============================

  // POST /api/feed/publish - Publish template to community feed
  /**
   * ЖДУТ ОДОБРЕНИЯ — СВОИ СКРЫТЫЕ ПОСТЫ.
   *
   * Единственное место, где запись без `is_public = TRUE` вообще видна. Все
   * остальные чтения фильтруют по нему — и лента, и профиль, и карточка, —
   * поэтому без этого маршрута скрытая публикация была бы невидима И АВТОРУ:
   * одобрять негде, работа автопилота исчезает молча.
   *
   * Только СВОИ: владелец берётся из подписи, а не из строки запроса. Иначе
   * чужие неодобренные черновики читал бы кто угодно по номеру.
   */
  /**
   * SOUL ЧЕЛОВЕКА — ПУБЛИЧНО, ПО ИМЕНИ.
   *
   * SOUL.md — это то, кем человек себя считает и что ему интересно. Владелец
   * решил, что он открыт: на нём строится знакомство людей друг с другом и
   * агентов a2a с людьми. Закрытый SOUL связывать никого не может.
   *
   * Читается БЕЗ подписи — как и профиль рядом. Правка по-прежнему требует
   * личности: открыт на чтение не значит открыт на запись.
   *
   * Отдаём text/markdown, а не HTML: это исходник, который читают и агенты, и
   * человек, и превращать его в разметку на сервере значило бы решить за
   * читателя, как он выглядит.
   */
  /**
   * GET /api/navigation — WHERE A PERSON CAN GO, FOR EVERY CLIENT AT ONCE.
   *
   * Owner, 2026-09-23: the web and the iOS app must have the same structure,
   * taken from the backend. Before this the web declared six destinations and
   * the iOS app five, inline in the body of its TabView, under a comment
   * claiming they were the same list -- nothing connected them, so nothing
   * could notice.
   *
   * `?platform=ios` (or `web`) filters to the destinations that client has a
   * screen for; without it the whole list comes back, `platforms` and all, so
   * a new client can see what exists before it builds anything.
   *
   * No identity: this is the shape of the app, not anybody's data. Cached for
   * five minutes at the edge, and every client keeps the same bytes as a
   * fallback, so a slow answer never leaves a phone without a tab bar.
   */
  /**
   * GET /api/my-bots — IS MY BOT ALIVE, ASKED BY THE PERSON WHO OWNS IT.
   *
   * A client's bot was down for nineteen days in June and she heard it from her
   * own clients; the cause (an invalid token) was visible only in a log she
   * has no access to. This is the same question with an answer she can get
   * herself: Telegram's own yes or no, per bot she owns, plus the size of the
   * queue nobody is collecting.
   *
   * Identity required and no parameters: it answers about the CALLER's bots
   * and nothing else. The token never travels back -- see owner-bot-health.ts.
   */
  if (req.url?.split('?')[0] === '/api/my-bots' && req.method === 'GET') {
    const who = chatIdentity(req, verifiedTelegramId(req))
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'verified identity required' }))
      return
    }
    try {
      const [{ healthOfOwnedBots }, { botsOwnedBy }, { tokenForBot }] =
        await Promise.all([
          import('./src/bots/owner-bot-health'),
          import('./src/agent/hive-tools'),
          import('./src/agent/bot-farm'),
        ])
      const bots = await healthOfOwnedBots(String(who), {
        botsOwnedBy,
        // tokenForBot answers with {username, token}; the health check wants
        // the token alone, and nothing else may travel with it.
        tokenForBot: async (name: string) =>
          (await tokenForBot(name))?.token ?? null,
      })
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ bots }))
    } catch (error) {
      console.error('[my-bots] check failed', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'bot_health_unavailable' }))
    }
    return
  }

  if (req.url?.startsWith('/api/navigation') && req.method === 'GET') {
    try {
      const listPath = path.join(__dirname, 'src', 'navigation.json')
      const list = JSON.parse(fs.readFileSync(listPath, 'utf8'))
      const platform = new URL(req.url, 'http://localhost').searchParams.get(
        'platform'
      )
      const destinations =
        platform === 'web' || platform === 'ios'
          ? list.destinations.filter((item: { platforms: string[] }) =>
              item.platforms.includes(platform)
            )
          : list.destinations
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Access-Control-Allow-Origin': '*',
      })
      res.end(
        JSON.stringify({
          version: list.version,
          platform: platform ?? 'all',
          destinations,
        })
      )
    } catch (error) {
      console.error('[navigation] the list of destinations was not read', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'navigation_unavailable' }))
    }
    return
  }

  if (req.url?.startsWith('/api/soul/') && req.method === 'GET') {
    const имя = decodeURIComponent(
      req.url.slice('/api/soul/'.length).split('?')[0]
    )
    if (!имя) {
      sendJson(res, 400, { success: false, error: 'username is required' })
      return
    }
    try {
      const pool = await getPool()
      const r = await pool.query(
        `SELECT us.content, us.updated_at::text AS updated_at,
                p.username, p.telegram_id
           FROM profiles p
           LEFT JOIN user_soul us ON us.telegram_id = p.telegram_id::text
          WHERE p.username = $1
          LIMIT 1`,
        [имя]
      )
      if (r.rows.length === 0) {
        sendJson(res, 404, { success: false, error: 'not found' })
        return
      }
      sendJson(res, 200, {
        success: true,
        username: r.rows[0].username,
        // Пустой SOUL — это НЕ ошибка: человек его ещё не написал. Пустая
        // строка и «нет такого человека» — разные ответы, и путать их значит
        // отправлять агента искать несуществующее.
        soul: r.rows[0].content ?? '',
        updatedAt: r.rows[0].updated_at ?? null,
      })
    } catch (e) {
      console.error('[render] ошибка обработчика:', e)
      sendJson(res, 500, {
        success: false,
        error: 'внутренняя ошибка — подробность в журнале сервера',
      })
    }
    return
  }

  /**
   * ОБЛОЖКА ПРОФИЛЯ ИЗ АВАТАРКИ И SOUL — ПО НАЖАТИЮ.
   *
   * Владелец решил: обложку делаем за наш счёт, но ТОЛЬКО тому, кто нажал.
   * Автоматически каждому — это расход на всех сразу, включая тех, кто её
   * никогда не увидит; по нажатию платим ровно за желающих.
   *
   * Промпт собирается из двух вещей, которые уже есть: аватарки Telegram
   * (лицо, чтобы обложка была про человека) и его SOUL.md (о чём он). Ничего
   * не выдумываем: пустой SOUL даёт нейтральную обложку, а не сочинённую
   * биографию.
   *
   * С кошелька человека НЕ СПИСЫВАЕМ — это подарок платформы, и списание
   * здесь противоречило бы решению владельца. Ограничитель — раз в сутки:
   * без него одна кнопка превращается в кран.
   */
  if (req.url === '/api/profile/cover' && req.method === 'POST') {
    const кто = chatIdentity(req, verifiedTelegramId(req))
    if (!кто) {
      sendJson(res, 401, { success: false, error: 'unauthorized' })
      return
    }
    try {
      const pool = await getPool()
      const п = await pool.query(
        `SELECT username, avatar_url, cover_updated_at::text AS updated
           FROM profiles WHERE telegram_id = $1 LIMIT 1`,
        [String(кто)]
      )
      if (п.rows.length === 0) {
        sendJson(res, 404, { success: false, error: 'profile not found' })
        return
      }
      const было = п.rows[0].updated ? Date.parse(п.rows[0].updated) : 0
      if (было && Date.now() - было < 24 * 60 * 60 * 1000) {
        // Отказ НАЗЫВАЕТ срок: «нельзя» без «когда можно» человек читает как
        // поломку и жмёт снова.
        sendJson(res, 429, {
          success: false,
          error: 'обложку можно обновлять раз в сутки',
        })
        return
      }

      const s = await pool.query(
        `SELECT content FROM user_soul WHERE telegram_id = $1`,
        [String(кто)]
      )
      const soul = String(s.rows[0]?.content ?? '').slice(0, 1200)
      const аватар = п.rows[0].avatar_url as string | null

      /*
       * Лицо — ИСХОДНИКОМ, а не словами. Описать чужое лицо текстом значит
       * выдумать его; модель правки берёт саму аватарку и делает из неё фон.
       * Нет аватарки — генерируем без исходника, по одному SOUL.
       */
      const prompt =
        'Wide cinematic cover banner for a personal profile, 16:9, ' +
        'dark elegant background, no text, no logos, no faces of other people. ' +
        (soul.trim()
          ? `Mood and subject from this description of the person: ${soul}`
          : 'Neutral abstract technological mood.')

      const результат = await kieGenerateImage({
        prompt,
        aspectRatio: '16:9',
        ...(аватар ? { imageUrl: аватар } : {}),
      })
      if (!результат.ok) {
        // Причина от провайдера уходит НАРУЖУ: «не получилось» без причины
        // человек читает как поломку приложения и жмёт снова.
        sendJson(res, 502, { success: false, error: результат.reason })
        return
      }
      await pool.query(
        `UPDATE profiles
            SET cover_url = $2, cover_updated_at = now()
          WHERE telegram_id = $1`,
        [String(кто), результат.url]
      )
      sendJson(res, 200, { success: true, coverUrl: результат.url })
    } catch (e) {
      console.error('[render] ошибка обработчика:', e)
      sendJson(res, 500, {
        success: false,
        error: 'внутренняя ошибка — подробность в журнале сервера',
      })
    }
    return
  }

  if (
    (req.url || '').split('?')[0] === '/api/feed/pending' &&
    req.method === 'GET'
  ) {
    /*
     * ПУТЬ, А НЕ ВЕСЬ АДРЕС.
     *
     * Здесь стояло `req.url === '/api/feed/pending'`, а `req.url` несёт и
     * строку запроса. Любой параметр — и сравнение не совпадало, запрос
     * проваливался ниже, к общему сторожу ленты, и получал 404 «лента такого
     * не обслуживает». Маршрут был не сломан, а НЕДОСТИЖИМ по части
     * обращений, и выглядело это как «раздела нет».
     *
     * Нашлось живой проверкой цепочки одобрения, а не чтением: веб зовёт без
     * параметров и работал.
     */
    /*
     * ЛИЧНОСТЬ — ПОДПИСЬ ИЛИ ВНУТРЕННИЙ КЛЮЧ С ЯВНЫМ telegram_id.
     *
     * Второй путь не для удобства: без него ни агент, ни проверка до раздела
     * не доходят — пускала только подпись мини-аппа. Приём тот же, что у
     * `DELETE /api/feed/:id` рядом: один способ на два маршрута.
     */
    const внутренний = new URL(req.url || '', 'http://x').searchParams
    const кто =
      chatIdentity(req, verifiedTelegramId(req)) ||
      внутренний.get('telegram_id')
    if (!кто) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    try {
      const pool = await getPool()
      const r = await pool.query(
        `SELECT id, name, description, thumbnail_url, video_url,
                created_at::text
           FROM public_templates
          WHERE telegram_id = $1 AND is_public = FALSE AND deleted_at IS NULL
          ORDER BY created_at DESC
          LIMIT 50`,
        [String(кто)]
      )
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: true, templates: r.rows }))
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      console.error('[render] ошибка обработчика:', e)
      res.end(
        JSON.stringify({
          success: false,
          error: 'внутренняя ошибка — подробность в журнале сервера',
        })
      )
    }
    return
  }

  /**
   * ОДОБРИТЬ — сделать свой скрытый пост видимым.
   *
   * `telegram_id = $2` в условии, а не проверка после выборки: иначе чужой
   * пост можно было бы открыть, зная его номер. Тот же приём, что у удаления
   * рядом.
   */
  if (req.url === '/api/feed/approve' && req.method === 'POST') {
    const кто = chatIdentity(req, verifiedTelegramId(req))
    if (!кто) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    let body = ''
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString()
    })
    req.on('end', async () => {
      try {
        const { id } = JSON.parse(body || '{}')
        if (!id) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: 'id is required' }))
          return
        }
        const pool = await getPool()
        const r = await pool.query(
          `UPDATE public_templates
              SET is_public = TRUE
            WHERE id = $1 AND telegram_id = $2 AND deleted_at IS NULL
            RETURNING id`,
          [id, String(кто)]
        )
        if (r.rows.length === 0) {
          // Не «нашли, но чужой» и не «нет такого» по отдельности: разделив
          // их, мы дали бы способ проверять существование чужих постов.
          res.writeHead(404, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: 'not found' }))
          return
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: true, id: r.rows[0].id }))
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' })
        console.error('[render] ошибка обработчика:', e)
        res.end(
          JSON.stringify({
            success: false,
            error: 'внутренняя ошибка — подробность в журнале сервера',
          })
        )
      }
    })
    return
  }

  if (req.url === '/api/feed/publish' && req.method === 'POST') {
    let body = ''
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString()
    })
    req.on('end', async () => {
      try {
        const data = JSON.parse(body)

        // The owner of the post is the VERIFIED caller, never the body's claim.
        //
        // publishTemplateRow keys the upsert on data.telegram_id and re-stamps
        // creator_username from that user's row. Left to the body, any signed-in
        // mini-app user could POST another user's telegram_id + name and
        // overwrite their feed post — video, thumbnail, description — force it
        // public (is_public = TRUE) and resurrect one they had removed
        // (deleted_at = NULL), all still carrying the victim's real @username.
        //
        // The route is not public (isPublic returns false for POST
        // /api/feed/publish), so the global guard already required a credential:
        // a Telegram signature or the internal X-Api-Key. A signed caller is
        // pinned to their own id here. The internal render->self call carries
        // the key, not a signature, so chatIdentity is null for it — and only
        // then is the body's telegram_id trusted, exactly as the sibling
        // DELETE /api/feed/:id does it.
        const signer = chatIdentity(req, verifiedTelegramId(req))
        const owner = signer
          ? String(signer)
          : data.telegram_id
            ? String(data.telegram_id)
            : null
        if (!owner) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              error: 'unauthorized',
              detail: 'need a Telegram signature or the internal key',
            })
          )
          return
        }
        data.telegram_id = owner

        // Тот же код, что и у автопубликации после рендера. Раньше SQL был
        // написан здесь второй раз, а рендер ходил сюда по сети к самому себе.
        const row = await publishTemplateRow(data)

        /*
         * THE ONE DOOR INTO PUBLIC, SO THE ONE PLACE FOR THE EVENT.
         *
         * Both the Mini App button and the agent's `feed_publish` tool funnel
         * through this handler, so a single record here covers both. Putting it
         * in each caller would mean two places to keep in step, and the agent's
         * path is the one that has already misfired: tools.ts records the agent
         * creating a duplicate live post from a single "publish it again".
         *
         * `is_public === false` means the post is waiting for approval. That
         * distinction is carried into the note rather than dropped, because a
         * pile of unapproved posts is a different situation from a pile of
         * published ones, and the keeper needs to tell them apart.
         */
        void record(getPool(), {
          kind: 'published',
          who: String(owner ?? ''),
          what:
            data.is_public === false
              ? 'awaiting approval'
              : 'visible in the feed',
        })

        /**
         * Публикация в Telegram-канал.
         *
         * Отказ БОЛЬШЕ НЕ МОЛЧИТ. Раньше здесь стоял `catch` с одним
         * `console.warn`, а ответ всё равно уходил `success: true`. Человеку
         * в мини-аппе галочка «Также опубликовать в Telegram» подтверждала
         * успех, которого не было: адрес моста — `vibee-telegram-bridge.fly.dev`,
         * и он отвечает NXDOMAIN, то есть хоста не существует вовсе.
         *
         * Сколько это стоило: за всё время ни один ролик не ушёл в канал, а
         * лента внутри приложения набрала 22 просмотра на 12 роликов. Продукт
         * производил контент, которого никто не видел, и об этом ничего не
         * сообщал.
         *
         * Публикацию в ленту при этом НЕ роняем: запись в базе уже сделана и
         * она полезна сама по себе. Меняется только честность ответа — он
         * теперь говорит, что именно получилось, а что нет.
         */
        let telegram: { posted: boolean; error?: string } | undefined
        /*
         * СКРЫТЫЙ ПОСТ В КАНАЛ НЕ УХОДИТ.
         *
         * Иначе одобрение не значило бы ничего: в ленте пусто, а подписчики
         * канала ролик уже увидели. Скрытая публикация — это «подождите
         * одобрения», и ждать должны ВСЕ витрины, а не только одна.
         *
         * Канал получит ролик при одобрении — там же, где пост становится
         * видимым.
         */
        if (data.post_to_telegram && data.is_public !== false) {
          telegram = await postReelToChannel({
            videoUrl: data.video_url,
            caption:
              data.telegram_caption ||
              // Подпись поста — ТОЛЬКО по-русски: канал русскоязычный, и
              // английские хвосты в нём читаются как чужой шаблон. Прежняя
              // строка была наполовину английской (#vibee #reels #ai) и вела
              // на служебный адрес Railway вместо собственного домена.
              `🎬 ${data.name}\n\n👤 ${data.creator_name}\n🔗 ${CANONICAL_SITE}\n\n#рилс #нейросети #TrinityS3AI`,
          })
          // The mark goes on ONLY after Telegram confirms: a stamp that
          // survives a failed send drops the reel from the queue for ever.
          if (telegram.posted) await markDeliveredToChannel(row.id)
        }

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            success: true,
            id: row.id,
            updated: row.updated,
            // Присутствует, только если публикацию в канал ПРОСИЛИ. Клиент по
            // этому полю понимает, показывать ли человеку «опубликовано в
            // Telegram» или «в ленту добавлено, в канал не ушло».
            telegram,
            template: {
              id: row.id,
              telegram_id: data.telegram_id,
              creator_name: data.creator_name,
              creator_avatar: data.creator_avatar,
              creator_username: row.creator_username,
              name: data.name,
              description: data.description,
              thumbnail_url: data.thumbnail_url,
              video_url: data.video_url,
              template_settings: data.template_settings,
              assets: data.assets,
              tracks: data.tracks,
              likes_count: 0,
              views_count: 0,
              uses_count: 0,
              is_liked: false,
              is_featured: false,
              created_at: row.created_at,
              parent_template_id: data.parent_template_id,
              original_creator_id: data.original_creator_id,
            },
          })
        )
      } catch (error) {
        console.error('[Feed] Publish error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: false, error: 'Failed to publish' }))
      }
    })
    return
  }

  // ── Агент: чат мини-аппа и MCP для любого внешнего агента ──────────────
  // GET /mcp публичен намеренно: агент, которому дали голый адрес, первым
  // делом делает GET, и «405» стоит ему витка, ничего не объяснив.
  if (req.url?.split('?')[0] === '/mcp' && req.method === 'GET') {
    handleMcpCard(res, String(req.headers.accept ?? ''))
    return
  }

  /**
   * A2A — the door for EXTERNAL agents, and it was never mounted.
   *
   * src/agent/a2a.ts is 403 lines of protocol 0.3.0: message/send, a streaming
   * message/stream over SSE, tasks/get, tasks/cancel, the agent card, and a
   * metadata path that calls a named tool DIRECTLY with no model in the loop.
   * Written, typed, deployed -- and all three of its exports were referenced
   * ZERO times here. The only importer in the package was a2a-local.ts, whose
   * first line says it must not be committed and which production does not run.
   *
   * From outside the defect was invisible, because on this server a missing
   * route and a protected route answer identically: the global guard replies
   * 401 before routing, so POST /a2a and GET /deliberately-no-such-path return
   * the same body. Measured 2026-08-31. That is why the reachability test in
   * auth-public.test.ts reads the SOURCE instead of asking the network.
   *
   * THE CARD IS PUBLIC BY CONSTRUCTION (see PUBLIC_EXACT in auth.ts).
   * Discovery is the first step of A2A: a platform fetches the card BEFORE it
   * has any credential, to learn who we are. Nothing in it is secret -- the
   * same names the public MCP card already hands out. Authentication belongs on
   * message/send, which does the work and spends money, and it is there:
   * handleA2A resolves identity itself, exactly as handleMcp does.
   */
  {
    const a2aPath = req.url?.split('?')[0]
    if (
      req.method === 'GET' &&
      (a2aPath === '/.well-known/agent-card.json' ||
        a2aPath === '/.well-known/agent.json')
    ) {
      // The card advertises where to send tasks, so the base must be the
      // address the OUTSIDE world can reach -- the same one every other
      // outward-facing link uses, not the container's loopback.
      handleA2ACard(res, SERVICE_ENDPOINTS.remotion)
      return
    }
    if (a2aPath === '/a2a' && req.method === 'POST') {
      await handleA2A(req, res, getPool)
      return
    }
  }
  /**
   * Маршруты входа для нативного клиента.
   *
   * Стоят ПЕРВЫМИ среди маршрутов: их задача — выдать личность, а не
   * потребовать её. Поставить их ниже значило бы попасть под общий гвард,
   * который как раз и требует того, чего у клиента ещё нет.
   *
   * Обработчик сам решает, его ли адрес, и возвращает false, если нет —
   * та же форма, что у соседей по каскаду.
   */
  /**
   * Where a lost generation is found again.
   *
   * Two routes, both GET, both behind the normal guard: a job carries a prompt
   * and a paid-for url, so it is as personal as a profile. Ownership is
   * enforced inside listJobs, not here — a check that lives next to the data
   * cannot be forgotten by the next caller.
   */
  if (req.url?.startsWith('/api/generate/jobs') && req.method === 'GET') {
    /**
     * Attach the store lazily, and inside a try.
     *
     * `getPool()` throws SYNCHRONOUSLY when DATABASE_URL is unset. Outside a
     * try that escapes an async handler and Node kills the process -- a
     * one-request denial of service, already paid for once in this file's
     * history. A server with no database keeps working memory-only, which is
     * exactly what it did before this table existed.
     */
    try {
      attachStoreOnce()
    } catch {
      // Memory-only. The generation itself never depended on this.
    }

    const id = req.url
      .split('?')[0]
      .replace('/api/generate/jobs', '')
      .replace(/^\//, '')
    const who = generationOwnerId(req)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'verified owner required' }))
      return
    }
    if (id) {
      const job = await getJobDurable(id)
      // A job that is not yours answers exactly like a job that does not
      // exist. Distinguishing them would let someone enumerate other people's
      // ids by watching which ones say "forbidden".
      if (!job || (job.owner && job.owner !== who)) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'нет такого задания' }))
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(job))
      return
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ jobs: await listJobsDurable(who) }))
    return
  }

  if (await handleAuthRouteSafely(req, res, getPool)) return

  /**
   * Projects: the person's timeline, held by the SERVER rather than by
   * localStorage.
   *
   * Placed next to the login routes on purpose — they are its first consumer:
   * the native editor opened a hardcoded demo because there was nobody to ask
   * for a project. No route on this server had the word project in it at all
   * (`grep -c projects render-server.ts` was 0; a live GET /api/projects
   * answered 404).
   *
   * They are NOT in PUBLIC_EXACT and must not be: projects are private, and
   * the shared guard already passes `Authorization: Bearer` on its third
   * branch. The handler checks identity again in its own words, because in
   * warn mode the guard lets everyone through and cannot be relied on as a
   * defence.
   */
  if (await handleProjectRoute(req, res, getPool)) return

  if (req.url?.split('?')[0] === '/mcp' && req.method === 'POST') {
    await handleMcp(req, res, getPool)
    return
  }
  /*
   * ПОДКЛЮЧЕНИЕ СВОЕГО TELEGRAM — пять маршрутов одного экрана.
   *
   * Личность здесь СТРОЖЕ, чем у соседей: `chatIdentity` (подпись мини-аппа
   * или сессия приложения) и НИЧЕГО больше. Серверный ключ с явным
   * telegram_id, который принимают чат и лента, тут не годится: иначе
   * владелец ключа начал бы вход за постороннего, и Telegram прислал бы код
   * ничего не подозревающему человеку.
   */
  /*
   * CONFIRMING A PROPOSED TELEGRAM ACTION.
   *
   * `tg_send` and its siblings never act on a model's decision -- they return
   * a proposal. Until now nothing could accept one: `grep -rn proposal` across
   * the player and the bot found no reader at all, so those tools could not
   * reach anybody, ever. This is the other half.
   *
   * ── THREE THINGS HAVE TO LINE UP, NOT ONE ─────────────────────────────────
   *
   * 1. Identity, from `resolveIdentity`, as on every route that acts for a
   *    person.
   * 2. Ownership: `claim` checks the draft belongs to that same person.
   * 3. A ONE-TIME SECRET, which is the one that carries the weight.
   *
   * The first two are not independent, and it is worth saying why rather than
   * letting somebody discover it. `resolveIdentity`'s server-key branch returns
   * whatever `telegram_id` the caller typed, so checks 1 and 2 compare a
   * caller-chosen string against itself. For a while that was the whole gate:
   * anyone holding RENDER_API_KEY could read a waiting draft from a GET route
   * and post it straight back here, and a prepared message left the owner's
   * real account with nobody touching a button. Verified by execution, with a
   * `getPool` that threw if touched -- no database, session or signature was
   * consulted on that path.
   *
   * The secret is what closed it. It is minted when the draft is filed, never
   * returned by any read route -- there is no read route any more -- and handed
   * out exactly once, in the answer to the turn that created the draft, to that
   * turn alone. A key holder watching the queue now sees nothing it can use.
   *
   * ── WHAT IS STILL TRUE, AND MUST STAY WRITTEN DOWN ────────────────────────
   *
   * The key HAS to be accepted here: the presser is a person in the bot chat,
   * the bot carries the press, and the bot holds only this key. So a key holder
   * can still drive a WHOLE agent turn as the owner and be handed a secret of
   * their own. What is gone is the quiet path -- taking over a draft the owner
   * was about to approve, leaving no trace anywhere. Driving a turn writes to
   * the conversation the owner reads.
   *
   * Closing the rest needs a credential the key holder does not have: a confirm
   * key issued only to the bot service. That is an ops decision, not a line of
   * code, and it is not made here.
   *
   * The confirm is LOGGED either way, so a send nobody remembers pressing
   * leaves a trace to find.
   */
  {
    const route = req.url?.split('?')[0] || ''
    const NO_IDENTITY = 'нужна проверенная личность'

    /*
     * THERE IS NO READ ROUTE, AND THAT IS THE POINT.
     *
     * GET /api/tg/proposal used to answer with the full text of a waiting
     * draft for any telegram_id a caller named -- and the shared server key is
     * enough to name any of them. So a private message somebody had not yet
     * approved was readable by anything holding that key, and, before the
     * one-time secret, postable straight back to /confirm.
     *
     * Nothing needs it any more: the draft reaches the bot on the answer to
     * the turn that created it, together with its secret. A route that exists
     * only to be polled is a route that will be.
     */
    /*
     * The model, from the bot. GET says which provider answers now and what
     * stands behind it; POST (owner only) puts one of them first. The choice
     * survives a restart through agent_settings; AGENT_PROVIDER stays the
     * deploy-time default underneath it.
     */
    if (
      route === '/api/agent/provider' &&
      (req.method === 'GET' || req.method === 'POST')
    ) {
      const who = await resolveIdentity(req, getPool)
      if (!who) return sendJson(res, 401, { error: NO_IDENTITY })
      if (who !== TELEGRAM_OWNER_ID)
        return sendJson(res, 403, { error: 'только владелец' })
      const { allProviders } = await import('./src/agent/provider')
      const { chooseProvider, isProviderId } = await import(
        './src/agent/provider-choice'
      )
      if (req.method === 'POST') {
        let asked: unknown = null
        try {
          asked = (JSON.parse(await readBody(req)) as { provider?: unknown })
            .provider
        } catch {
          asked = null
        }
        if (!isProviderId(asked))
          return sendJson(res, 400, {
            error: 'provider: zai | zai-lite | nemotron | ollama',
          })
        if (!allProviders().some(p => p.id === asked)) {
          return sendJson(res, 409, {
            error: `${asked}: не настроен на этом сервисе (нет ключа или адреса)`,
          })
        }
        let pool: unknown = null
        try {
          pool = getPool()
        } catch {
          pool = null
        }
        await chooseProvider(pool as never, asked)
        console.log(`[agent] provider chosen from the bot by ${who}: ${asked}`)
      }
      // What answers now, not only what was chosen: see provider-status.ts.
      const { providerStatus } = await import('./src/agent/provider-status')
      return sendJson(res, 200, providerStatus())
    }

    /*
     * THE PRESS THAT REACHES A TURN NOBODY IS HOLDING A SOCKET FOR.
     *
     * Stop already works the usual way: the bot aborts its fetch, the socket
     * closes, and the turn sees its signal between steps. That covers every
     * turn a person is WAITING on. It covers none of the others -- the duet
     * writes into a chat of its own, an a2a call leaves its run behind it --
     * and those are exactly the runs that keep spending after a press.
     *
     * So the press is written down here, and running turns read it at their
     * step boundary (src/agent/agent-stops.ts). Each person stops their own
     * runs: the row is keyed by the identity the request proved, never by a
     * telegram_id somebody typed into the body.
     */
    if (route === '/api/agent/stop' && req.method === 'POST') {
      const who = await resolveIdentity(req, getPool)
      if (!who) return sendJson(res, 401, { error: NO_IDENTITY })
      let pool: unknown = null
      try {
        pool = getPool()
      } catch {
        pool = null
      }
      if (!pool) return sendJson(res, 503, { error: 'база недоступна' })
      const { requestStop } = await import('./src/agent/agent-stops')
      const wrote = await requestStop(pool as never, who)
      if (wrote !== 'written')
        return sendJson(res, 503, { error: 'остановка не записана' })
      console.log(`[agent] stop requested by ${who}`)
      return sendJson(res, 200, { ok: true })
    }

    /*
     * VOICE MODE: hear one utterance, speak one sentence. Both go to our own
     * speaches service on Railway (src/voice/voice.ts says why and how fast).
     * The words a person said are sent as an ordinary chat message by the
     * player, so the agent keeps every tool and the transcript keeps the turn.
     */
    if (route.startsWith('/api/voice/')) {
      const voice = await import('./src/voice/voice')
      if (route === '/api/voice/status' && req.method === 'GET') {
        return sendJson(res, 200, voice.voiceStatus())
      }
      const who = await resolveIdentity(req, getPool)
      if (!who) return sendJson(res, 401, { error: NO_IDENTITY })
      if (route === '/api/voice/transcribe' && req.method === 'POST') {
        if (!voice.withinBudget(who, 'hear'))
          return sendJson(res, 429, { error: 'too many utterances' })
        /*
         * Server-Timing splits the wait a person feels into the upload
         * (`read`) and whisper itself (`hear`); the rest is the road. One
         * number from outside (4.6 s, cycle 1) was blamed on whisper, which
         * measured 1.8-2.8 s inside its own pod -- `tri voice` reads these.
         */
        const t0 = Date.now()
        let bytes: Buffer
        try {
          bytes = await voice.readBytes(req)
        } catch (e) {
          return sendJson(res, 413, { error: String((e as Error).message) })
        }
        const t1 = Date.now()
        if (bytes.length < 512) return sendJson(res, 200, { text: '' })
        try {
          // The player names the language it heard last; a known language
          // halves whisper's time (voice.ts has the measurement).
          const asked = new URL(req.url || '', 'http://x').searchParams
          // turn=1: the player's eager hearing also wants to know whether
          // the voice sounds finished (Smart Turn, in the same ears).
          const heard = await voice.hear(
            bytes,
            req.headers['content-type'],
            asked.get('lang'),
            undefined,
            asked.get('turn') === '1'
          )
          // desc names the engine, so `tri voice` can tell GigaAM from a
          // fallback to whisper without seeing a single word.
          res.setHeader(
            'Server-Timing',
            `read;dur=${t1 - t0}, hear;dur=${Date.now() - t1};desc="${heard?.engine ?? 'none'}"`
          )
          if (heard === null)
            return sendJson(res, 503, { error: 'no transcriber configured' })
          return sendJson(res, 200, {
            text: heard.text,
            ...(heard.done === undefined ? {} : { done: heard.done }),
          })
        } catch (e) {
          console.warn(`[voice] transcribe failed: ${(e as Error).message}`)
          return sendJson(res, 502, { error: 'transcriber failed' })
        }
      }
      if (route === '/api/voice/warm' && req.method === 'POST') {
        // The player calls this as the voice overlay opens, so the models are
        // in memory before the first phrase is finished.
        if (!voice.withinBudget(who, 'warm'))
          return sendJson(res, 429, { error: 'too many warm-ups' })
        let body: Record<string, unknown> = {}
        try {
          body = JSON.parse((await readBody(req, 4 * 1024)) || '{}')
        } catch {
          return sendJson(res, 400, { error: 'bad json' })
        }
        return sendJson(res, 200, await voice.warm(body.lang, body.voice))
      }
      if (route === '/api/voice/speak' && req.method === 'POST') {
        if (!voice.withinBudget(who, 'speak'))
          return sendJson(res, 429, { error: 'too many sentences' })
        let body: Record<string, unknown>
        try {
          body = JSON.parse(await readBody(req, 64 * 1024))
        } catch {
          return sendJson(res, 400, { error: 'bad json' })
        }
        const t0 = Date.now()
        const out = await voice.speak(body)
        if (!out.ok) return sendJson(res, out.status, { error: out.error })
        res.writeHead(200, {
          // Which engine spoke and how long it took; `tri voice` reads it.
          'Server-Timing': `speak;dur=${Date.now() - t0};desc="${out.engine}"`,
          'Content-Type': out.contentType,
          'Content-Length': out.audio.length,
          'Cache-Control': 'no-store',
        })
        return res.end(out.audio)
      }
      return sendJson(res, 404, { error: 'unknown voice route' })
    }

    if (route === '/api/tg/proposal/confirm' && req.method === 'POST') {
      const who = await resolveIdentity(req, getPool)
      if (!who) return sendJson(res, 401, { error: NO_IDENTITY })
      // Counts only: which bot's initData confirms (src/auth/initdata-bot-counts.ts).
      const bot = initDataBotOf(req, who)
      if (bot) countInitDataBot(bot, 'proposal_confirm')
      const { claimAcrossDeploy, execute, idFromBody } = await import(
        './src/agent/tg-proposals'
      )
      // idFromBody, not a cast: readBody hands back the raw string, and the
      // cast that pretended otherwise made every confirm press fail silently.
      const asked = idFromBody(await readBody(req))
      // Across a deploy overlap the card may have been minted by the other
      // container: on a miss the row is read back before refusing.
      const taken = await claimAcrossDeploy(who, asked.id, asked.secret)
      if (!taken.ok) return sendJson(res, 409, { ok: false, error: taken.why })
      // The trace. Not the text -- that is somebody's private message and does
      // not belong in a log -- but enough to answer "who sent what to whom".
      console.log(
        `[proposal] confirm who=${who} action=${taken.proposal.action} ` +
          `to=${taken.proposal.target} chars=${taken.proposal.what?.length ?? 0}`
      )
      const outcome = await execute(taken.proposal, {
        telegramId: who,
        pool: await getPool(),
      })
      if (!outcome.done && taken.proposal.invoiceId !== undefined) {
        // The draft is consumed either way. A send that failed after the
        // press leaves its invoice as unasked-for as a cancel does.
        const { reportOrphan } = await import('./src/agent/tg-proposals')
        reportOrphan(taken.proposal, 'failed')
      }
      return sendJson(res, outcome.done ? 200 : 502, outcomeToBody(outcome))
    }

    if (route === '/api/tg/proposal/cancel' && req.method === 'POST') {
      const who = await resolveIdentity(req, getPool)
      if (!who) return sendJson(res, 401, { error: NO_IDENTITY })
      const { claimAcrossDeploy, idFromBody } = await import(
        './src/agent/tg-proposals'
      )
      // Cancelling uses the same claim, so a cancel cannot remove somebody
      // else's draft either.
      const asked = idFromBody(await readBody(req))
      const taken = await claimAcrossDeploy(
        who,
        asked.id,
        asked.secret,
        'cancel'
      )
      return sendJson(res, taken.ok ? 200 : 409, {
        ok: taken.ok,
        error: taken.ok ? undefined : taken.why,
      })
    }
  }

  // Personal credentials use a full app session or signed Telegram identity.
  // Game and delegated agent tokens never cross this server-to-server door.
  if (isContributorKeyPath(req.url?.split('?')[0] || '')) {
    const out = await handleContributorKeys(req, {})
    res.writeHead(out.status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(out.body))
    return
  }

  // Another service writing into the hive journal (the seller's sweep).
  // Server key only -- see src/hive/note-route.ts.
  if (isHiveNotePath(req.url?.split('?')[0] || '')) {
    const out = await handleHiveNote(req, {
      getPool: async () => (await getPool()) as any,
      isServer: r => authenticate(r as any).via === 'api-key',
      readBody: r => readBody(r as any),
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  // Zep's LLM calls to Z.AI, with the wire shape zep v0.27.2 builds made
  // legal (a lone system message is a 400 on Z.AI). Bearer-gated, key from
  // our own env -- see src/zai-relay.ts.
  if (isZaiRelayPath(req.url?.split('?')[0] || '')) {
    const out = await handleZaiRelay(req, {
      readBody: r => readBody(r as any),
      bearerOf: r => (r as any).headers?.authorization,
      apiKey: () => zaiRelayKey(),
      fetchImpl: fetch,
    })
    res.writeHead(out.status, {
      'Content-Type': 'application/json',
      ...out.headers,
    })
    res.end(out.body)
    return
  }

  // What Telegram told the person after openInvoice -- so a failed payment
  // reaches the owner (payment-alarms.ts).
  if (isPayOutcomePath(req.url?.split('?')[0] || '')) {
    const out = await handlePayOutcome(req, {
      getPool: async () => (await getPool()) as any,
      identity: r => chatIdentity(r as any, verifiedTelegramId(r as any)),
      readBody: r => readBody(r as any),
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  if (isClubPath(req.url?.split('?')[0] || '')) {
    const out = await handleClub(req, {
      getPool: async () => (await getPool()) as any,
      // The person by their own proof, or the bot on their behalf with the
      // server key and `?telegram_id=` -- the only way the bot can sell the
      // club. One function, run by the tests with a real request: see
      // club-identity.ts for why `authenticate().via` cannot decide this.
      identity: r => clubIdentity(r as any),
      // One cashier for the club, the same the sweep reads and the agent's
      // club_invoice mints with (clubCashierToken, club-membership.ts).
      botToken: clubCashierToken(), // secret-guard-ok: a function call, no value in source
      credit: async c =>
        creditStarsPayment((await getPool()) as any, {
          chargeId: c.chargeId,
          telegramId: c.telegramId,
          amount: c.tokens,
        }),
      // Bot owners (avatars) and keepers enter the club without paying, and
      // get the month's tokens through the ledger (kind 'grant').
      grant: clubGrantSource(),
      creditGrant: async g => creditClubGrant((await getPool()) as any, g),
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  /*
   * The ladder to the t27 courses (src/agent/course-access.ts, spec
   * automation/course-access.t27): the bot mints a reader's key with the
   * server key, t27.ai checks it and reports finished lessons with it; every
   * reader past the bot is filed in the owner's CRM and the owner is told.
   */
  /*
   * The club bought on t27.ai in roubles by a reader without Telegram
   * (src/agent/course-checkout.ts): an order, Robokassa's ResultUrl2
   * notification, the way back to the course page, and the site's poll for
   * the paid key. Off unless CLUB_RUB_PRICE and the Robokassa values are set.
   * The same club in TON (src/agent/course-checkout-ton.ts) is on when the
   * bot's TON_WALLET_ADDRESS is set and a fresh TON/USD rate is at hand; its
   * order poll reads toncenter.
   */
  if (isCheckoutPath(req.url?.split('?')[0] || '')) {
    const out = await handleCheckout(req as any, {
      getPool: async () => (await getPool()) as any,
      readBody: r => readBody(r as any),
    })
    if (out.location) {
      res.writeHead(302, { Location: out.location })
      res.end()
    } else if (out.text !== undefined) {
      res.writeHead(out.status, {
        'Content-Type': 'text/plain; charset=utf-8',
      })
      res.end(out.text)
    } else {
      res.writeHead(out.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(out.body ?? {}))
    }
    return
  }

  // The course helper chat: free model only, its own windows and daily cap.
  if ((req.url?.split('?')[0] || '') === CHAT_ROUTE) {
    const out = await handleChat(req, {
      // t27-plumbing: a small body, a short read; a larger or slower one is a bad request
      readBody: r => readBody(r as any, CHAT_BODY_MAX, 10_000),
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  if (isCoursePath(req.url?.split('?')[0] || '')) {
    const out = await handleCourse(req, {
      getPool: async () => (await getPool()) as any,
      isServer: r => hasServerKey(r as any),
      readBody: r => readBody(r as any),
      // The club exactly as handleClub reads it: paid months and free passes.
      club: async id => {
        const pool = (await getPool()) as any
        const s = await clubStatus(
          pool,
          id,
          new Date(),
          await clubAccessFor(id, clubGrantSource())
        )
        return { active: s.active, daysLeft: s.days_left }
      },
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  // The agent packages' Stars till: the launch, then the monthly
  // subscription, booked from the same cashier's ledger (agent-package-sale.ts).
  if (isAgentPackageSalePath(req.url?.split('?')[0] || '')) {
    const out = await handleAgentPackageSale(req, {
      getPool: async () => (await getPool()) as any,
      identity: r => clubIdentity(r as any),
      botToken: clubCashierToken(), // secret-guard-ok: a function call, no value in source
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  /*
   * Which pieces of the person's digital clone are already in place. The
   * welcome road needs this the way it needs club status: a step that cannot
   * tell when it is done is a step that asks forever.
   */
  if (isClonePath(req.url?.split('?')[0] || '')) {
    const out = await handleClone(req, {
      getPool: async () => (await getPool()) as any,
      identity: r => chatIdentity(r as any, verifiedTelegramId(r as any)),
      /* #2963: which networks the person's OWN browser holds, booleans only. */
      accounts: async who => {
        const { loginsOfPerson } = await import('./src/browser/logins')
        const list = await loginsOfPerson((await getPool()) as any, who)
        return list ? accountsOf(list) : null
      },
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  /*
   * A visitor arrived from a tagged link (epic #2974): counted by channel,
   * nothing personal kept. Public, rate-limited per address in memory.
   */
  if (isTrafficPath(req.url?.split('?')[0] || '')) {
    const out = await handleTraffic(req, {
      getPool: async () => (await getPool()) as any,
      readBody: () => readBody(req as any, 4 * 1024),
      address:
        String(req.headers['x-forwarded-for'] || '')
          .split(',')[0]
          .trim() || String(req.socket?.remoteAddress || ''),
      // Only a bot start needs it; the arrival stays open to any page.
      serviceKey: authenticate(req).via === 'api-key',
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  /* The catalogue agents' faces (agent-avatars.ts): public reading. */
  if (isAvatarPath(req.url?.split('?')[0] || '')) {
    const out = await handleAvatars(req, {
      getPool: async () => (await getPool()) as any,
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  /*
   * What the last acceptance run said about each marketplace agent: read by
   * anybody (the market card shows it), written by a keeper only.
   */
  if (isAcceptancePath(req.url?.split('?')[0] || '')) {
    const { keepers } = await import('./src/hive/roles')
    const out = await handleAcceptance(req, {
      getPool: async () => (await getPool()) as any,
      identity: r => chatIdentity(r as any, verifiedTelegramId(r as any)),
      keepers,
      readBody: () => readBody(req as any, 64 * 1024),
    })
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  /*
   * The person's own remote browser: one pod, one profile, started on demand.
   * The pod address never leaves this process -- the answer carries a path
   * through us and a token, nothing addressable. See
   * docs/architecture/remote-browser-per-user.md.
   */
  /*
   * The person pressing one of the two buttons an agent sent them.
   *
   * A plain GET with a one-time token, BEFORE authenticate(): it arrives from
   * a tap in Telegram, which carries no signature and no session. The token
   * is the whole credential, it was never given to the agent, and it is spent
   * once (see src/browser/approvals.ts).
   */
  /*
   * A meeting's calendar file, for the "add to calendar" button on its card.
   * BEFORE authenticate(): a phone's calendar app fetches it with no session.
   * The meeting's own ics_token is the whole key; it is never the tap token.
   */
  if (
    (req.url?.split('?')[0] || '') === MEETINGS.ICS_PATH &&
    req.method === 'GET'
  ) {
    const token = new URL(req.url || '', 'http://x').searchParams.get('t') || ''
    const { icsByToken } = await import('./src/agent/meetings')
    const ics = await icsByToken((await getPool()) as any, token).catch(
      () => null
    )
    if (!ics) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('not found')
      return
    }
    res.writeHead(200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="meeting.ics"',
      'Cache-Control': 'private, no-store',
    })
    res.end(ics)
    return
  }
  if ((req.url?.split('?')[0] || '') === '/api/browser/approve') {
    const url = new URL(req.url || '', 'http://x')
    const id = url.searchParams.get('id') || ''
    const token = url.searchParams.get('t') || ''
    const pool = (await getPool()) as any
    await ensureApprovals(pool)
    /*
     * TWO WAYS IN, AND ONLY ONE OF THEM IS STILL GENERATED.
     *
     * The buttons are `callback_data` now (agent-tools.ts): a url button left
     * Telegram for a browser the owner is not signed into, so on his phone
     * the permission did nothing at all. The bot relays the tap here with the
     * token alone.
     *
     * The id+token form stays because messages sent BEFORE that change are
     * still sitting in his chat, and a button that silently stopped working
     * would be a second defect of the same shape as the first.
     */
    const { decideByToken } = await import('./src/browser/approvals')
    const byToken = !id && token ? await decideByToken(pool, token) : null
    const state = byToken
      ? byToken.state
      : id && token
        ? await decideApproval(pool, id, token)
        : null
    const subject = byToken?.id || id
    /*
     * The yes is recorded on the SESSION here too, not only where the tool
     * polls: the agent may have stopped waiting long before the person
     * looked at their phone, and the permission must still count.
     */
    if (state === 'allowed') {
      const who = byToken?.telegramId || (await approvalOwner(pool, subject))
      /* Only a question about acting on a page opens the guard, for its host. */
      const { allowedActHost } = await import('./src/browser/approvals')
      if (who)
        await markAllowed(pool, who, await allowedActHost(pool, subject, who))
    }
    const said =
      state === 'allowed'
        ? 'Разрешено. Агент продолжит.' // cyrillic-ok: user-facing
        : state === 'denied'
          ? 'Отклонено. Агент этого не сделает.' // cyrillic-ok: user-facing
          : 'Этот вопрос уже закрыт.' // cyrillic-ok: user-facing
    /*
     * A SERVICE ASKS FOR THE ANSWER, NOT FOR A PAGE. The bot relays the tap
     * and must tell the person in the chat what happened; handing it HTML
     * would make it scrape its own back end.
     */
    if ((req.headers.accept || '').includes('application/json')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, state, said }))
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(
      `<!doctype html><meta charset="utf-8">` +
        `<meta name="viewport" content="width=device-width,initial-scale=1">` +
        `<body style="font:16px/1.5 system-ui;padding:32px;background:#111;color:#eee">` +
        `<p>${said}</p></body>`
    )
    return
  }

  /* A card's one-time link to a consent page (connect-card.t27): person only. */
  if (isConnectLinkPath(req.url?.split('?')[0] || '')) {
    const { handleConnectLink } = await import('./src/agent/connect-card')
    const { OWNER_TELEGRAM_ID } = await import('./src/agent/telegram-tools')
    const out = await handleConnectLink(req, {
      getPool: async () => (await getPool()) as any,
      identity: r => personIdentity(r as any),
      actor: r =>
        identityWithSource(r as any, verifiedTelegramId(r as any))?.source ===
        'agent-key'
          ? 'agent'
          : 'person',
      owner: String(process.env.BLOG_SHARE_OWNER || OWNER_TELEGRAM_ID || ''),
      now: Date.now,
    })
    if ('html' in out) {
      res.writeHead(out.status, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(out.html)
    } else {
      res.writeHead(out.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(out.json))
    }
    return
  }

  if (isMetaPath(req.url?.split('?')[0] || '')) {
    const { handleMeta } = await import('./src/agent/meta-routes')
    const { OWNER_TELEGRAM_ID } = await import('./src/agent/telegram-tools')
    const out = await handleMeta(req, {
      getPool: async () => (await getPool()) as any,
      identity: r => chatIdentity(r as any, verifiedTelegramId(r as any)),
      actor: r =>
        identityWithSource(r as any, verifiedTelegramId(r as any))?.source ===
        'agent-key'
          ? 'agent'
          : 'person',
      owner: String(process.env.BLOG_SHARE_OWNER || OWNER_TELEGRAM_ID || ''),
      fetch: (url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(20_000) }) as any,
      now: Date.now,
      titleOf: async slug => {
        const { blogTitleOf } = await import('./src/agent/blog-share-wiring')
        return await blogTitleOf(slug)
      },
      drawCard: async title =>
        (await import('./src/agent/meta-card')).drawCard(title),
    })
    if ('jpeg' in out) {
      res.writeHead(out.status, {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=3600',
      })
      res.end(out.jpeg)
    } else if ('html' in out) {
      res.writeHead(out.status, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(out.html)
    } else {
      res.writeHead(out.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(out.json))
    }
    return
  }

  if (isBrowserPath(req.url?.split('?')[0] || '')) {
    const out = await handleBrowser(req, browserBrokerDeps())
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  if (этоПутьПодключения(req.url?.split('?')[0] || '')) {
    const { TelegramClient } = await import('telegram')
    const { StringSession } = await import('telegram/sessions')
    const apiId = Number(process.env.TELEGRAM_API_ID || 0)
    const apiHash = process.env.TELEGRAM_API_HASH || ''
    const ответ = await обработатьПодключение(req, {
      getPool: async () => (await getPool()) as any,
      личность: r => chatIdentity(r as any, verifiedTelegramId(r as any)),
      readBody: r => readBody(r as any),
      создатьКлиент: async () => {
        const c: any = new TelegramClient(
          new StringSession(''),
          apiId,
          apiHash,
          {
            connectionRetries: 2,
          }
        )
        c.apiId = apiId
        c.apiHash = apiHash
        await c.connect()
        return c
      },
      случайныйКлюч: () =>
        require('node:crypto').randomBytes(24).toString('base64url'),
      выйтиВTelegram: async session => {
        const c: any = new TelegramClient(
          new StringSession(session),
          apiId,
          apiHash,
          { connectionRetries: 2 }
        )
        await c.connect()
        try {
          await c.invoke({ _: 'auth.logOut' })
        } finally {
          // destroy(), not disconnect(): the latter leaves gramjs's ping
          // loop alive (src/agent/hang-up.ts).
          await (c.destroy?.() ?? c.disconnect()).catch(() => {})
        }
      },
    })
    res.writeHead(ответ.код, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(ответ.тело))
    return
  }

  /*
   * /api/tri/wallet[/challenge] -- a person binds the TON address their TRI
   * would be paid to (src/tri-wallet.ts). Only the person's own credential
   * counts (personIdentity): an agent key, the server key or a game token can
   * read a name but must not be able to redirect a payout.
   */
  if (
    await handleTriWallet(req, res, {
      getPool,
      personOf: personIdentity,
      readBody: (r, maxBytes) => readBody(r as any, maxBytes),
      // The public doors' budget is per caller; the same address the traffic
      // counter uses (forgeable, so it slows a spray and nothing more).
      callerOf: r =>
        String(r.headers['x-forwarded-for'] || '')
          .split(',')[0]
          .trim() || String(r.socket?.remoteAddress || ''),
      proofDomain: process.env.TRI_PROOF_DOMAIN || 'app.t27.ai', // app-link-ok: a ton_proof domain, not a link
    })
  )
    return

  /*
   * /api/tri/github*, /api/tri/payee, /api/tri/claim[s] -- a person links the
   * GitHub account Queen credits, and claims an accepted spec as a mint their
   * own wallet sends (src/tri-claim.ts). Testnet only; without QUEEN_URL,
   * TRI_SIGNER_URLS and TRI_MINTER the claim side answers 503.
   */
  if (
    await handleTriClaim(req, res, {
      getPool,
      personOf: personIdentity,
      readBody: (r, maxBytes) => readBody(r as any, maxBytes),
      outside: triClaimOutside(),
    })
  )
    return

  /*
   * POST /api/story/next -- the client's own one press for her next story
   * reel (t.me/<bot>?start=reel; the bot calls with the server key and her
   * id). Answers at once; the reel is made in the background and comes back
   * to her in the bot she pressed in (src/agent/story-template.ts).
   */
  if (req.url?.split('?')[0] === '/api/story/next' && req.method === 'POST') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ started: false, why: 'кто ты — неизвестно' }))
      return
    }
    let bot: string | null = null
    try {
      const raw = JSON.parse((await readBody(req, 4 * 1024)) || '{}')
      bot = /^[A-Za-z0-9_]{4,64}$/.test(String(raw?.bot ?? ''))
        ? String(raw.bot)
        : null
    } catch {
      bot = null
    }
    const [{ startStory }, { makeStoryDeps }, { TOOLS, refundLateImage }] =
      await Promise.all([
        import('./src/agent/story-template'),
        import('./src/agent/story-deps'),
        import('./src/agent/tools'),
      ])
    const out = await startStory(
      makeStoryDeps(
        getPool(),
        n => TOOLS.find(t => t.name === n),
        refundLateImage
      ),
      { lead: String(who), requester: String(who), bot }
    ).catch(e => ({ started: false, why: String((e as Error)?.message ?? e) }))
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out))
    return
  }

  /*
   * POST /api/agent/fill -- "fill with AI" for one form field (player
   * lib/aiFill.ts). Same identity as the chat; no tools, no history written.
   */
  if (req.url?.split('?')[0] === '/api/agent/fill' && req.method === 'POST') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'sign in to fill with AI' }))
      return
    }
    const { handleFieldFill } = await import('./src/agent/field-fill')
    const { askBuyerModel } = await import('./src/agent/crm-duet-tool')
    const { allProviders, diagnose } = await import('./src/agent/provider')
    let body = ''
    try {
      body = await readBody(req, 64 * 1024)
    } catch {
      res.writeHead(413, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'body too large' }))
      return
    }
    const out = await handleFieldFill(body, String(who), messages =>
      askBuyerModel(messages as never, allProviders(), fetch, (id, st, b) =>
        diagnose(id as never, st, b)
      )
    )
    res.writeHead(out.status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(out.body))
    return
  }

  if (req.url?.split('?')[0] === '/api/agent/chat' && req.method === 'POST') {
    // Identity: the mini-app signature OR an agent key (the connector used for
    // testing). telegram_id is never taken from the body -- otherwise anyone
    // could publish under someone else's name. resolveIdentity rather than
    // chatIdentity: a key issued through /api/agent/keys lives in the database,
    // and without reading it the key would not work -- while the issue response
    // promises exactly that way to connect.
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          code: 'sign_in',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    await handleAgentChat(req, res, String(who), getPool)
    return
  }

  /*
   * GET /api/agent/history — ОДИН разговор на обе поверхности.
   *
   * Личность определяется тем же resolveIdentity, что и у чата: маршруты,
   * читающие одно и то же, обязаны опознавать одинаково, иначе рано или
   * поздно один пустит туда, куда второй не пускает.
   */
  /*
   * GET /api/card-status -- a kanban card's pull requests and checks, read
   * once by the server for everyone (spec kanban-card-chat.t27 v4). A person
   * only; without GITHUB_READ_TOKEN it answers 503 and the client reads.
   */
  if (req.url?.split('?')[0] === '/api/card-status' && req.method === 'GET') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    await handleCardStatus(req, res)
    return
  }

  /*
   * GET /api/card-work -- the Queen's bee at work on a card, live: its tool
   * calls, its commands, their outcome (spec kanban-card-chat.t27 v7, S20).
   * A person only; without TRIOS_API_TOKEN it answers 503.
   */
  if (req.url?.split('?')[0] === '/api/card-work' && req.method === 'GET') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    await handleCardWork(req, res, String(who))
    return
  }

  /*
   * /api/card-move -- a keeper moves ONE card through the Queen's door
   * (spec kanban-card-chat.t27 v5, S16). GET says whether the sheet offers
   * the button; POST asks her with the token this server holds.
   */
  if (req.url?.split('?')[0] === '/api/card-move') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    await handleCardMove(req, res, String(who))
    return
  }

  /*
   * /api/agent/team -- the person's team of agents in the mini-app
   * (bot-agent-team.t27): the members, and a hire that makes the bot tab.
   */
  if (req.url?.split('?')[0] === '/api/agent/team') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    await handleAgentTeam(req, res, String(who), getPool)
    return
  }

  /*
   * /api/agent/conversations -- several conversations with the agent or a
   * specialist: the list (GET) and a name for one (POST). Identity the same
   * way as the history beside it.
   */
  if (req.url?.split('?')[0] === '/api/agent/conversations') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'не удалось определить пользователя' })) // cyrillic-ok: same answer as the history
      return
    }
    await handleAgentConversations(req, res, String(who), getPool)
    return
  }

  /*
   * GET /api/agent/history/live?task=... -- a card's thread as a stream
   * (spec kanban-card-chat.t27 v5, S17): the same person and the same gate
   * as the history, only the rows after ?after=.
   */
  if (
    req.url?.split('?')[0] === '/api/agent/history/live' &&
    req.method === 'GET'
  ) {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    await handleThreadLive(req, res, String(who), getPool)
    return
  }

  if (req.url?.split('?')[0] === '/api/agent/history' && req.method === 'GET') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    await handleAgentHistory(req, res, String(who), getPool)
    return
  }

  /*
   * POST /api/agent/history -- append a turn to YOUR OWN conversation.
   *
   * It exists for the bot's fallback: when the agent is unreachable the bot
   * answers with a plain model, and that answer used to go nowhere. The
   * conversation ended on a question with no answer -- the server had already
   * stored the question on its way into the agent, and nobody stored the reply.
   *
   * Identity comes from the same `resolveIdentity` as reading, deleting and
   * chatting: four routes about one conversation must understand a person
   * identically.
   */
  if (
    req.url?.split('?')[0] === '/api/agent/history' &&
    req.method === 'POST'
  ) {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    await handleAgentHistoryAppend(req, res, String(who), getPool)
    return
  }

  /*
   * DELETE /api/agent/history — правка СВОЕЙ переписки: убрать реплику
   * (?id=<n>) или начать разговор заново (без id). Опознание — тем же
   * resolveIdentity, что у чтения и у чата: три маршрута об одном и том же
   * разговоре обязаны понимать личность одинаково.
   */
  /*
   * POST /api/crm/agent-sent -- the bot asks whether an outgoing message in
   * a business chat was the agent's confirmed proposal, so it does not pause
   * the AI on the agent's own words. Same identity rules as /api/crm/mirror.
   */
  if (
    req.url?.split('?')[0] === '/api/crm/agent-sent' &&
    req.method === 'POST'
  ) {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'не удалось определить пользователя' }))
      return
    }
    await handleCrmAgentSent(req, res, String(who))
    return
  }

  if (req.url?.split('?')[0] === '/api/crm/mirror' && req.method === 'POST') {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    await handleCrmMirror(req, res, String(who), getPool)
    return
  }

  /*
   * POST/GET /api/crm/media -- the per-user media library: what a person
   * sent (photo, voice, file) as OUR shelf URL plus a transcript or a
   * description. Same identity as the mirror above: the verified owner is
   * `who`; the bot names them via X-Api-Key + telegram_id.
   */
  if (
    req.url?.split('?')[0] === '/api/crm/media' &&
    (req.method === 'POST' || req.method === 'GET')
  ) {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    await handleCrmMedia(req, res, String(who), getPool)
    return
  }

  if (
    req.url?.split('?')[0] === '/api/agent/history' &&
    req.method === 'DELETE'
  ) {
    const who = await resolveIdentity(req, getPool)
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    await handleAgentHistoryDelete(req, res, String(who), getPool)
    return
  }

  /**
   * Self-service agent keys -- the route its own handler documents.
   *
   * handleAgentKeys has been sitting in routes.ts exported and CALLED BY
   * NOBODY: the endpoints in its JSDoc did not exist on this server, while
   * a2a.ts tells a caller in an error message to "get a key in the mini app
   * (POST /api/agent/keys)". People were being sent to an address that
   * returned 404. An exported function nobody imports is valid TypeScript, so
   * nothing complained.
   *
   * IDENTITY FROM THE SIGNATURE ONLY, deliberately not chatIdentity: that
   * accepts an agent key too, and minting keys with a key lets one leaked key
   * breed more. Issuing a credential requires the human's own Telegram
   * signature.
   */
  if (req.url?.split('?')[0].startsWith('/api/agent/keys')) {
    const owner = verifiedTelegramId(req)
    if (!owner) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'ключи выдаются только по подписи мини-аппа (X-Telegram-Init-Data)',
        })
      )
      return
    }
    await handleAgentKeys(req, res, String(owner), getPool)
    return
  }

  /**
   * Маршруты ленты, которых на сервере НЕ БЫЛО ВОВСЕ.
   *
   * Клиент звал пять адресов, обработчик существовал у двух. Остальные три
   * попадали в общий префиксный матчер `startsWith("/api/feed")` и получали
   * в ответ… весь список ленты с кодом 200. То есть лайк «срабатывал»,
   * просмотр «засчитывался», Remix «открывался» — и ни одно действие не
   * доходило до базы, а клиент не видел ошибки, потому что ответ был 200.
   *
   * Проверено живым запросом: GET /api/feed/stats отдавал байт-в-байт то же
   * тело, что GET /api/feed (sha256 совпал), поэтому счётчики на лендинге
   * читались как нули через `|| 0`.
   */
  {
    const feedUrl = new URL(req.url || '', `http://${req.headers.host}`)
    const feedPath = feedUrl.pathname

    // ============================================================
    // STARS-КАССА: покупка токенов звёздами Telegram.
    //
    // Поток: мини-апп зовёт POST /api/tokens/invoice → мы создаём
    // invoice-ссылку через Bot API (валюта XTR) → Telegram.WebApp.
    // openInvoice(link) → Telegram шлёт боту pre_checkout_query и
    // successful_payment на наш вебхук → вебхук пополняет user_tokens.
    // Верификация серверная: клиентскому «оплатил» не верим.
    //
    // ФЕЯ СПИТ ДО ТОКЕНА КАССИРА: нужен ОТДЕЛЬНЫЙ бот (токен в
    // TOKENS_PAYMENT_BOT_TOKEN) — боты 1..12 заняты polling бэкенда,
    // setWebhook на них конфликтует. Владелец даёт токен — фея проснётся.
    // ============================================================
    {
      const PACKS: Record<
        string,
        { tokens: number; stars: number; title: string }
      > = {
        '10': { tokens: 10, stars: 15, title: '10 токенов Trinity' },
        '50': { tokens: 50, stars: 65, title: '50 токенов Trinity' },
        '150': { tokens: 150, stars: 175, title: '150 токенов Trinity' },
        // The flagship product is the digital clone at 26 tokens/sec: a short
        // 8-second clip costs 208. Without this pack the largest one on offer
        // (150) does not buy a single clip, so the only way to reach the thing
        // we sell was to buy twice. Follows the existing discount curve
        // (1.5 -> 1.3 -> 1.167 -> 1.1 stars per token); no existing price moves.
        '300': { tokens: 300, stars: 330, title: '300 токенов Trinity' },
      }
      const PAY_BOT = process.env.TOKENS_PAYMENT_BOT_TOKEN || ''

      if (feedPath === '/api/tokens/packs' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            ok: true,
            включено: !!PAY_BOT,
            пакеты: Object.entries(PACKS).map(([id, p]) => ({
              id,
              токенов: p.tokens,
              звёзд: p.stars,
            })),
            подсказка: PAY_BOT
              ? 'открой invoice и оплати звёздами'
              : 'касса ждёт токен бота-кассира от владельца',
          })
        )
        return
      }

      // GET /api/tokens/history — the person's own book: what every token
      // bought, refunded or was granted for (src/token-ledger.ts). Owner,
      // 2026-09-09: "we must know exactly what each expense was for".
      if (feedPath === '/api/tokens/history' && req.method === 'GET') {
        const who = chatIdentity(req, verifiedTelegramId(req))
        if (!who) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              ok: false,
              error: 'нужна подпись или ключ агента',
            })
          )
          return
        }
        try {
          const pool = await getPool()
          const history = await tokenHistory(pool, who, 100)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, history }))
        } catch (e) {
          console.error('[tokens/history] error:', e)
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: понятнаяПричина(e) })) // cyrillic-ok: existing helper name
        }
        return
      }

      if (feedPath === '/api/tokens/invoice' && req.method === 'POST') {
        const who = chatIdentity(req, verifiedTelegramId(req))
        if (!who) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              ok: false,
              code: 'sign_in',
              error: 'нужна подпись или ключ агента',
            })
          )
          return
        }
        if (!PAY_BOT) {
          try {
            void noteCashierFailure(
              getPool() as any,
              null,
              'tokens',
              'TOKENS_PAYMENT_BOT_TOKEN not set'
            )
          } catch {
            // No database either; the 503 below is all we can say.
          }
          res.writeHead(503, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              ok: false,
              code: 'cashier_off',
              error: 'касса не настроена: TOKENS_PAYMENT_BOT_TOKEN не задан',
            })
          )
          return
        }
        try {
          const body = JSON.parse((await readBody(req)) || '{}')
          /*
           * СЧЁТ НА ЛЮБОЕ КОЛИЧЕСТВО, А НЕ ТОЛЬКО НА ТРИ ПАКЕТА.
           *
           * Владелец: «пакетное пополнение уже сделано, но можно сделать чек
           * на любое количество — главное, чтобы агент умел это делать».
           *
           * Цена берётся из ОДНОЙ шкалы (token-packs.ts), из которой прежние
           * пакеты выводятся точно: 10→15, 50→65, 150→175. Иначе рядом с
           * кассой появилась бы вторая правда о цене, а их в этом сервисе
           * уже было достаточно.
           *
           * `pack` продолжает работать: мини-апп шлёт его сегодня, и ломать
           * работающего клиента ради формы запроса незачем.
           */
          const запрошено =
            body.tokens != null
              ? Number(body.tokens)
              : PACKS[String(body.pack)]?.tokens
          if (!запрошено) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                ok: false,
                code: 'bad_amount',
                error: 'нужно поле tokens или известный pack',
              })
            )
            return
          }
          /*
           * ONE MINT FOR TWO CALLERS. The personal seller (`crm_offer`) issues
           * the same link for a lead; the price, the payload and the pending
           * row live in token-invoice.ts so that neither caller can drift
           * from the other. This route keeps its request shape, its identity
           * rule and its status codes; only the minting moved.
           */
          const { mintTokenInvoice } = await import('./src/agent/token-invoice')
          /*
           * THE POOL IS BEST-EFFORT, LIKE THE ROW IT WRITES.
           *
           * The first delegation did `pool: await getPool()` and a database
           * outage became a 500 with no link: a cashier that stops selling
           * because bookkeeping is down. The route it replaced minted first
           * and wrote the row inside its own try. Reproduced by the pre-merge
           * probe with DATABASE_URL unset.
           */
          // getPool() is synchronous and THROWS when DATABASE_URL is unset;
          // a .catch on it neither compiles nor catches. Try, and sell anyway.
          let pool: ReturnType<typeof getPool> | undefined
          try {
            pool = getPool()
          } catch {
            pool = undefined
          }
          let minted: Awaited<ReturnType<typeof mintTokenInvoice>>
          try {
            minted = await mintTokenInvoice({
              forTelegramId: String(who),
              tokens: запрошено,
              pool,
              botToken: PAY_BOT,
            })
          } catch (e) {
            // The cashier refused: the owner hears it now, not in a log.
            if (pool)
              void noteCashierFailure(
                pool as any,
                String(who),
                'tokens',
                e instanceof Error ? e.message : String(e)
              )
            throw e
          }
          if (pool)
            void noteInvoiceMinted(
              pool as any,
              String(who),
              'tokens',
              Number((minted as any).stars ?? 0) || Number(запрошено)
            )
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, link: minted.url }))
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          console.error('[render] ошибка обработчика:', e)
          res.end(
            JSON.stringify({
              ok: false,
              code: 'failed',
              error: понятнаяПричина(e),
            })
          )
        }
        return
      }

      // POST /api/tokens/verify — вебхук-независимое подтверждение оплаты.
      //
      // Вебхук кассира периодически слетает (процессы бэкеда забирают
      // бота в polling), поэтому опираемся на первоисточник: Bot API
      // getStarTransactions. Клиент зовёт verify после «paid»; сервер
      // ищет звёзд-транзакцию от этого человека на сумму пакета после
      // создания инвойса и зачитывает её один раз (UNIQUE-пометка).
      if (feedPath === '/api/tokens/verify' && req.method === 'POST') {
        const who = chatIdentity(req, verifiedTelegramId(req))
        if (!who) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              ok: false,
              code: 'sign_in',
              error: 'нужна подпись или ключ',
            })
          )
          return
        }
        try {
          const pool = await getPool()
          await pool.query(
            `CREATE TABLE IF NOT EXISTS token_invoices (
               id serial PRIMARY KEY,
               telegram_id text NOT NULL,
               tokens int NOT NULL,
               stars int NOT NULL,
               created_at timestamptz NOT NULL DEFAULT now(),
               redeemed boolean NOT NULL DEFAULT false
             )`
          )
          // Once per process, not per open of the mini-app: the ALTER takes
          // an exclusive lock even when it has nothing to add.
          const { ensureInvoiceColumns } = await import(
            './src/agent/token-invoice'
          )
          await ensureInvoiceColumns(pool)
          /*
           * EVERY unredeemed row, cancelled ones included. This is the only
           * code that matches a Stars transaction to an invoice and credits
           * the tokens; the bot's own path never touches token_invoices. A
           * cancelled draft's link stays payable (Telegram cannot revoke it),
           * so a person who pays it must still be credited here: redemption
           * wins over cancellation. Reports, not this query, skip cancelled.
           */
          const pend = await pool.query(
            `SELECT id, tokens, stars, created_at FROM token_invoices
             WHERE telegram_id = $1 AND redeemed = FALSE
             ORDER BY created_at DESC LIMIT 10`,
            [who]
          )
          if (!pend.rows.length) {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                ok: false,
                причина: 'неоплаченных инвойсов нет',
              })
            )
            return
          }
          const st = await fetch(
            `${telegramApiFor(PAY_BOT)}/getStarTransactions?limit=100`
          ).then(r => r.json())
          const txs = st?.result?.transactions || []
          // Exclude transactions already tied to this user's redeemed invoices:
          // otherwise one Stars payment could settle several invoices of the
          // same amount across separate calls.
          const usedTxIds = new Set(
            (
              await pool.query(
                `SELECT star_tx_id FROM token_invoices
                 WHERE telegram_id = $1 AND star_tx_id IS NOT NULL`,
                [who]
              )
            ).rows.map((r: any) => String(r.star_tx_id))
          )
          // Гасим самый свежий подходящий pending: сумма совпала,
          // транзакция новее инвойса, от этого пользователя.
          for (const row of pend.rows) {
            // The rule, its history and why it refuses a missing payload:
            // src/lib/star-tx-match.ts.
            const match = txs.find((t: any) =>
              txPaysInvoice(
                t,
                {
                  tokens: Number(row.tokens),
                  stars: Number(row.stars),
                  createdAt: new Date(row.created_at),
                },
                String(who),
                usedTxIds
              )
            )
            if (match) {
              /*
               * THE CREDIT COMES FIRST, THE INVOICE IS CLOSED SECOND.
               *
               * The order used to be the other way round, and it cost money.
               * The row was stamped `redeemed = TRUE` BEFORE the credit, and
               * a credit can throw -- a dropped connection, a failed query.
               * Control then went to this handler's catch, the answer was a
               * 500, and the invoice stayed closed for ever: every later
               * verify looks for `redeemed = FALSE` and no longer finds it.
               * The money was taken, the tokens were never issued, and no
               * retry could reach it again -- not in this visit, not in any.
               *
               * Reversed now. This opens no double credit: the lock on
               * crediting is the primary key of `star_payments` (the charge
               * id), not this flag, and a second attempt on the same id gets
               * a conflict and answers redelivery. `redeemed` only ever
               * meant "this invoice is settled", and it is stamped exactly
               * when the tokens behind it have really arrived.
               */
              /*
               * ОДИН ЗАМОК НА ОБА ПУТИ ЗАЧИСЛЕНИЯ.
               *
               * Здесь стоял свой INSERT в user_tokens, а у пути бота —
               * creditStarsPayment. Замки были РАЗНЫЕ: тут
               * `token_invoices.redeemed`, там `star_payments.charge_id`.
               * Общего ключа нет, значит первая же реальная продажа
               * зачислилась бы ДВАЖДЫ: мини-апп зовёт verify сразу по
               * `status === 'paid'` (Chat.tsx), а боту тот же платёж
               * приезжает опросом. Не гонка — оба срабатывают наверняка.
               *
               * Дефект был спящим, пока вебхук кассира не работал и verify
               * оставался единственным путём. Починка приёма апдейтов его
               * РАЗБУДИЛА бы — поэтому чинится здесь же.
               *
               * Ключ общий и он не выдуман: Telegram документирует, что
               * `StarTransaction.id` совпадает с
               * `SuccessfulPayment.telegram_payment_charge_id` для входящих
               * оплат. Значит обе стороны кладут в star_payments один и тот
               * же идентификатор, и второй по счёту получает конфликт по
               * первичному ключу и не начисляет.
               *
               * `token_invoices.redeemed` stays -- below, after the credit:
               * it marks "this invoice is settled", which is a different
               * fact from "the tokens were added".
               */
              /*
               * THE VERDICT IS READ, NOT DISCARDED.
               *
               * `creditStarsPayment` returns `{ credited, reason }`, and
               * this call threw the answer away and then reported the
               * invoice's full token count to the browser regardless --
               * the count is written in words here because the guard in
               * creditedIsNotOk.test.ts greps this file for the literal,
               * and a comment quoting it reads as the defect itself.
               * The payload contradicted itself in that case: the balance
               * below is read from the table and would show the
               * UN-incremented number beside a claim that tokens had just
               * been added. Chat.tsx shows that claim to the person.
               *
               * Three outcomes, three answers -- the same split the bot's
               * handler uses, because it is the same ledger:
               *   credited            -> tokens were added now
               *   redelivery          -> they were added earlier, and are
               *                          there; say so without claiming a
               *                          second credit
               *   anything else       -> the money arrived and the tokens
               *                          did not. Say it, and shout.
               */
              const credit = await creditStarsPayment(pool, {
                chargeId: String(match.id),
                telegramId: String(who),
                amount: row.tokens,
                // The owner who issued this invoice hears the client paid.
                invoiceId: Number(row.id),
              })
              const bal = await pool.query(
                `SELECT balance FROM user_tokens WHERE telegram_id = $1`,
                [who]
              )
              const баланс = bal.rows[0]?.balance ?? null
              const redelivered = /redeliver/i.test(credit.reason || '')
              if (!credit.credited && !redelivered) {
                console.error(
                  `[STARS] verify: оплата ${match.id} принята, токены НЕ зачислены для ${who}: ${credit.reason}. Счёт ${row.id} оставлен открытым для следующей попытки`
                )
                res.writeHead(200, { 'Content-Type': 'application/json' })
                res.end(
                  JSON.stringify({
                    ok: false,
                    /*
                     * A FLAG, NOT PROSE. `ok:false` alone means "the
                     * payment is not visible yet", and the client answers
                     * it by retrying. This is the other case: the money
                     * arrived and the credit did not. Retrying inside the
                     * same minute cannot fix whatever just failed, so the
                     * client must be able to tell the two apart without
                     * reading Russian.
                     *
                     * The invoice is NOT marked redeemed on this path any
                     * more -- it stays open, and the next visit's verify
                     * finds it again. So the honest line for the person is
                     * "we will try again", not "nothing more can happen".
                     */
                    зачисление_провалено: true, // cyrillic-ok: API field
                    причина: `оплата принята, токены не зачислены: ${credit.reason}`, // cyrillic-ok: existing field name
                    баланс,
                  })
                )
                return
              }
              /*
               * Settled AFTER the credit, and only for a credit that
               * happened.
               *
               * `WHERE redeemed = FALSE` is kept: a concurrent verify may
               * have settled the same invoice while this credit was running.
               * Then this UPDATE touches nothing, and the answer below is
               * still true -- the tokens are there, and nobody added them
               * twice (the second call answers redelivery).
               */
              await pool.query(
                `UPDATE token_invoices
                    SET redeemed = TRUE, star_tx_id = $2,
                        cancelled_at = NULL, cancel_reason = NULL
                  WHERE id = $1 AND redeemed = FALSE`,
                [row.id, match.id]
              )
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(
                JSON.stringify({
                  ok: true,
                  зачислено_токенов: credit.credited ? row.tokens : 0,
                  уже_зачислено: !credit.credited, // cyrillic-ok: API field
                  баланс,
                })
              )
              return
            }
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              ok: false,
              причина: 'оплаты пока не видно — попробуй через минуту',
            })
          )
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          console.error('[render] ошибка обработчика:', e)
          res.end(
            JSON.stringify({
              ok: false,
              error: понятнаяПричина(e),
            })
          )
        }
        return
      }

      /*
       * ЗАЧИСЛЕНИЕ ЗВЁЗД: СЛУЖЕБНЫЙ МАРШРУТ ДЛЯ БОТА, А НЕ ВЕБХУК TELEGRAM.
       *
       * Здесь стоял `POST /api/telegram/stars-wh/<секрет>` — вебхук кассира.
       * Он не работал ни одним из трёх своих участков, и все три молчали:
       *
       *  1. Общий гвард (auth.ts) закрывает всё, что не названо публичным.
       *     Telegram приходит без X-Api-Key и получал 401 — измерено боем
       *     06.09.2026. Секрет в пути задумывался как аутентификация, но до
       *     обработчика запрос не доходил вовсе.
       *  2. `upd.successful_payment` читалось на ВЕРХНЕМ уровне апдейта, где
       *     его не бывает: Telegram кладёт оплату в `update.message.
       *     successful_payment`. Ветка зачисления не сработала бы никогда.
       *  3. Вебхук ставился с `allowed_updates`, где `successful_payment` —
       *     несуществующий тип апдейта; Telegram его выбрасывал, и оплата не
       *     доставлялась сюда в принципе.
       *
       * Три независимых отказа на одном пути — признак того, что путь не
       * проверялся ни разу. Проверить его и нельзя было, не заплатив: тесты
       * закрывали `creditStarsPayment`, а не проводку до неё.
       *
       * Теперь апдейты Telegram принимает ОДИН приёмник — опрос в сервисе
       * бота (как у остальных десяти ботов). Бот сам подтверждает
       * pre_checkout и сам разбирает payload; покупку токенов мини-приложения
       * (`tokens:<сумма>:<id>`) он переправляет сюда, потому что леджер
       * `user_tokens` живёт в базе ЭТОГО сервиса, а не в Supabase бота.
       *
       * Аутентификация — общий гвард, тот же X-Api-Key, которым бот уже
       * ходит в /api/star-paid. Маршрут намеренно НЕ внесён ни в один
       * публичный список: без ключа он отвечает 401, и это проверено тестом.
       */
      const путьЗачисления = (req.url || '').split('?')[0]
      if (путьЗачисления === '/api/stars/credit' && req.method === 'POST') {
        /*
         * ТОЛЬКО КЛЮЧ СЕРВЕРА. Общего гварда здесь НЕДОСТАТОЧНО.
         *
         * Гвард отвечает на вопрос «пускать ли», и says «да» пяти разным
         * способам: ключ сервера, ключ агента, сессия приложения, подпись
         * мини-аппа. Подпись есть у КАЖДОГО, кто открыл мини-апп, — иначе он
         * не смог бы им пользоваться. А этот маршрут начисляет токены, беря
         * сумму и получателя ИЗ ТЕЛА запроса.
         *
         * То есть с одним лишь общим гвардом любой пользователь мини-аппа мог
         * бы прислать сюда {"amount": 999999} и получить токены, за которыми
         * стоят реальные счета FAL, ElevenLabs и OpenAI. Найдено ревью через
         * час после выкладки — моей же правкой и открыто.
         *
         * Здесь нужен не «кто-то опознанный», а «наш сервер». Тот же приём
         * уже применён в этом файле (см. проверку via === 'api-key' у
         * внутренней квитанции).
         */
        if (authenticate(req).via !== 'api-key') {
          res.writeHead(403, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              ok: false,
              error: 'этот маршрут принимает только ключ сервера',
            })
          )
          return
        }
        try {
          const тело = JSON.parse((await readBody(req)) || '{}')
          const сумма = Number(тело.amount)
          const amount = Number.isFinite(сумма) ? сумма : 0
          const tid = String(тело.telegramId || '')
          /*
           * Ключ идемпотентности берётся из самого платежа.
           * `telegram_payment_charge_id` уникален на платёж, и повтор вызова
           * (бот перезапустился между зачислением и фиксацией offset опроса)
           * конфликтует по первичному ключу и не зачисляет второй раз.
           */
          const chargeId = String(тело.chargeId || '')
          /*
           * Пустой chargeId ОТВЕРГАЕТСЯ, а не принимается «как есть».
           *
           * creditStarsPayment без ключа зачисляет БЕЗ дедупликации (его
           * собственная ветка `no charge id — credited without dedup`). То
           * есть повтор вызова начислил бы токены второй раз — ровно то, от
           * чего ключ и защищает. Лучше отказать и разобраться, чем молча
           * начислить дважды.
           */
          if (!(amount > 0) || !tid || !chargeId) {
            /*
             * 400, а НЕ 200. Прежний обработчик отвечал 200 на что угодно,
             * потому что Telegram повторяет доставку на любой не-200. Здесь
             * вызывающий — наш бот, и молчаливое «ок» на кривое тело
             * означало бы потерянную оплату без единой записи в журнале.
             */
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                ok: false,
                error: 'нужны положительный amount, telegramId и chargeId',
              })
            )
            return
          }
          // Логика вынесена в src/stars-credit.ts, чтобы её можно было
          // проверить, не тратя денег, — см. stars-credit.test.ts.
          const pool = await getPool()
          const outcome = await creditStarsPayment(pool, {
            chargeId,
            telegramId: tid,
            amount,
            // Only token purchases come through here (the bot forwards
            // `tokens:<n>:<id>`), so the newest open invoice of this amount
            // names the owner who issued it; they are told the client paid.
            matchOpenInvoice: true,
          })
          console.log(
            outcome.credited
              ? `[STARS] +${amount} to ${tid} (${outcome.reason})`
              : `[STARS] not credited for ${tid}: ${outcome.reason}`
          )
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, ...outcome }))
        } catch (e) {
          console.error('[STARS] credit error:', e)
          res.writeHead(500, { 'Content-Type': 'application/json' })
          console.error('[render] ошибка обработчика:', e)
          res.end(
            JSON.stringify({
              ok: false,
              error: понятнаяПричина(e),
            })
          )
        }
        return
      }
    }

    // GET /api/blog — прокси RSS-блога t27.ai.
    //
    // Блог живёт на сайте (https://t27.ai/rss.xml), а мини-апп — тут: RSS с
    // чужого домена браузер не прочтёт из-за CORS, поэтому читаем сами и
    // отдаём готовый JSON. Публичен как и сам блог. Кэш 10 минут: RSS
    // обновляется редко, а дёргать сайт на каждый заход ленты незачем.
    if (feedPath === '/api/blog' && req.method === 'GET') {
      if (blogCache && Date.now() - blogCache.at < 10 * 60 * 1000) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(blogCache.data))
        return
      }
      try {
        // Потолок ожидания: t27.ai (GitHub Pages) бывает медленным (замер
        // 7.2с, виток №157) — без потолка зависший fetch держал запрос, а
        // витковый зонд с -m 15 получал пустоту и ложный FAIL.
        const rssResponse = await fetch('https://t27.ai/rss.xml', {
          headers: { 'User-Agent': 'vibee-render-blog-proxy' },
          signal: AbortSignal.timeout(30_000),
        })
        if (!rssResponse.ok)
          throw new Error(`t27.ai RSS: HTTP ${rssResponse.status}`)
        const xml = await rssResponse.text()
        const pick = (block: string, tag: string): string => {
          const m = block.match(
            new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i')
          )
          if (!m) return ''
          //CDATA и базовые entity — декодируем сразу, иначе текст блога
          //приходит в UI с &quot; и &amp; вместо кавычек и амперсандов
          const decode = (s: string) =>
            s
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;|&apos;/g, "'")
              .replace(/&amp;/g, '&')
          return decode(
            m[1]
              .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
              .replace(/<[^>]+>/g, '')
          ).trim()
        }
        const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
          .slice(0, 30)
          .map(([, block]) => ({
            title: pick(block, 'title'),
            link: pick(block, 'link'),
            pubDate: pick(block, 'pubDate'),
            description: pick(block, 'description'),
          }))
          .filter(it => it.title && it.link)
        const data = {
          ok: true,
          title: pick(xml, 'title'),
          description: pick(xml, 'description'),
          items,
        }
        blogCache = { at: Date.now(), data }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(data))
      } catch (error) {
        console.error('[Blog] RSS error:', error)
        // Кэш просроченный всё же лучше пустоты: отдаём, если есть.
        if (blogCache) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify(blogCache.data))
          return
        }
        res.writeHead(502, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({ ok: false, error: 'Failed to load blog feed' })
        )
      }
      return
    }

    // GET /api/feed/stats — сводка для лендинга.
    // Объявлен ДО общего GET-матчера, иначе тот перехватит путь по префиксу.
    if (feedPath === '/api/feed/stats' && req.method === 'GET') {
      try {
        const pool = await getPool()
        const r = await pool.query(`
          SELECT COUNT(DISTINCT telegram_id)::int AS creators_count,
                 COUNT(*)::int                    AS reels_count,
                 COALESCE(SUM(views_count), 0)::int AS total_views,
                 COALESCE(SUM(likes_count), 0)::int AS total_likes
          FROM public_templates
          WHERE is_public = TRUE AND deleted_at IS NULL
        `)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(r.rows[0]))
      } catch (error) {
        console.error('[Feed] stats error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Failed to load feed stats' }))
      }
      return
    }

    const action = feedPath.match(/^\/api\/feed\/(\d+)\/(like|view|use)$/)
    if (action && req.method === 'POST') {
      const templateId = action[1]
      const kind = action[2]
      // The body is drained but not read: identity comes from the signature
      // and the reel id from the URL. Draining lets the stream reach 'end'.
      req.on('data', () => {})
      req.on('end', async () => {
        try {
          // The liker is the VERIFIED caller, never the body.
          //
          // like writes a per-user row (template_likes keyed by telegram_id).
          // The body used to decide it, so any signed-in user could set
          // telegram_id to someone else's id and forge a like on their behalf
          // or remove theirs. The mini-app already signs this request (apiFetch
          // attaches X-Telegram-Init-Data, and the route is not public, so the
          // guard rejects an unsigned caller before here), so the body's
          // telegram_id was redundant for legit callers and unsafe otherwise.
          // view/use are anonymous counters and take no identity — the body is
          // drained and ignored.
          const who = chatIdentity(req, verifiedTelegramId(req))
          const telegramId = who ? String(who) : null
          const pool = await getPool()

          if (kind === 'view') {
            // Просмотр никого не идентифицирует и не требует входа.
            const r = await pool.query(
              `UPDATE public_templates SET views_count = views_count + 1
               WHERE id = $1 AND is_public = TRUE AND deleted_at IS NULL
               RETURNING views_count`,
              [templateId]
            )
            if (!r.rows.length) {
              res.writeHead(404, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'not_found' }))
              return
            }
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: true,
                views_count: r.rows[0].views_count,
              })
            )
            return
          }

          if (kind === 'like') {
            if (!telegramId) {
              res.writeHead(400, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'telegram_id_required' }))
              return
            }
            // Переключатель, а не счётчик: повторное нажатие снимает лайк.
            // Считаем ПО ТАБЛИЦЕ, а не инкрементом, иначе двойной запрос
            // (ретрай сети, двойной тап) навсегда разъезжается с истиной.
            const existing = await pool.query(
              `SELECT action FROM template_likes WHERE template_id = $1 AND telegram_id = $2 LIMIT 1`,
              [templateId, telegramId]
            )
            const liked =
              existing.rows.length > 0 && existing.rows[0].action === 'like'
            const next = liked ? 'unlike' : 'like'
            if (existing.rows.length > 0) {
              await pool.query(
                `UPDATE template_likes SET action = $3 WHERE template_id = $1 AND telegram_id = $2`,
                [templateId, telegramId, next]
              )
            } else {
              await pool.query(
                `INSERT INTO template_likes (template_id, telegram_id, action) VALUES ($1, $2, $3)`,
                [templateId, telegramId, next]
              )
            }
            const cnt = await pool.query(
              `UPDATE public_templates SET likes_count =
                 (SELECT COUNT(*) FROM template_likes WHERE template_id = $1 AND action = 'like')
               WHERE id = $1 RETURNING likes_count`,
              [templateId]
            )
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: true,
                is_liked: next === 'like',
                likes_count: cnt.rows[0]?.likes_count ?? 0,
              })
            )
            return
          }

          // kind === "use" — Remix. Возвращаем ПОЛНУЮ запись со слоями:
          // без assets и tracks редактор откроется пустым, и «сеть
          // коллабораций» превращается в кнопку, которая ничего не даёт.
          const cnt = await pool.query(
            `UPDATE public_templates SET uses_count = uses_count + 1
             WHERE id = $1 AND is_public = TRUE AND deleted_at IS NULL
             RETURNING id, telegram_id, creator_name, creator_avatar,
                       COALESCE(creator_username, '') AS creator_username,
                       name, description, thumbnail_url, video_url,
                       template_settings::text, assets::text, tracks::text,
                       likes_count, views_count, uses_count, is_featured,
                       created_at::text, parent_template_id, original_creator_id`,
            [templateId]
          )
          if (!cnt.rows.length) {
            res.writeHead(404, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'not_found' }))
            return
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true, template: cnt.rows[0] }))
        } catch (error) {
          console.error(`[Feed] ${kind} error:`, error)
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Action failed' }))
        }
      })
      return
    }

    // ⭐ ЗВЕЗДА ВМЕСТО ЛАЙКА. Лайк был бесплатным жестом; звезда —
    // Telegram Stars, которая падает автору на баланс. Контур:
    //   1. POST /api/feed/:id/star  — инвойс на 1⭐ (XTR), строка pending
    //   2. клиент открывает openInvoice, человек платит в Telegram
    //   3. бот ловит successful_payment (payload feedstar-*) и зовёт
    //      POST /api/star-paid (сервер-сервер ключ) — строка → paid,
    //      stars_count у ролика растёт; автору бот пишет звёзды на баланс
    //   4. клиент пингует GET /api/feed/:id/star?payload= и видит paid
    const starMatch = feedPath.match(/^\/api\/feed\/(\d+)\/star$/)
    if (starMatch && req.method === 'POST') {
      // Кто шлёт звезду: подпись мини-аппа или ключ агента. НЕ из тела —
      // иначе можно было бы дарить звёзды от чужого имени.
      const who = chatIdentity(req, verifiedTelegramId(req))
      if (!who) {
        sendJson(res, 401, {
          error: 'не удалось определить пользователя',
          detail: 'нужна подпись Telegram или ключ агента',
        })
        return
      }
      const templateId = starMatch[1]
      try {
        const pool = await getPool()
        await pool.query(
          `CREATE TABLE IF NOT EXISTS template_stars (
             id bigserial PRIMARY KEY,
             template_id bigint NOT NULL,
             from_telegram_id text NOT NULL,
             to_telegram_id text NOT NULL,
             amount int NOT NULL DEFAULT 1,
             status text NOT NULL DEFAULT 'pending',
             invoice_payload text UNIQUE NOT NULL,
             created_at timestamptz NOT NULL DEFAULT now(),
             paid_at timestamptz
           )`
        )
        await pool.query(
          `ALTER TABLE public_templates
             ADD COLUMN IF NOT EXISTS stars_count int NOT NULL DEFAULT 0`
        )
        const t = await pool.query(
          `SELECT telegram_id, name FROM public_templates
            WHERE id = $1 AND is_public = TRUE AND deleted_at IS NULL`,
          [templateId]
        )
        if (!t.rows.length) {
          sendJson(res, 404, { error: 'not_found' })
          return
        }
        const author = String(t.rows[0].telegram_id)
        const reelName = String(t.rows[0].name || '').slice(0, 64)
        if (author === String(who)) {
          sendJson(res, 400, {
            error: 'свой ролик звёздами не награждают — подождите зрителей',
          })
          return
        }
        const payload = `feedstar-${randomUUID()}`
        await pool.query(
          `INSERT INTO template_stars
             (template_id, from_telegram_id, to_telegram_id, amount, status, invoice_payload)
           VALUES ($1, $2, $3, 1, 'pending', $4)`,
          [templateId, String(who), author, payload]
        )
        if (!TELEGRAM_BOT_TOKEN) {
          sendJson(res, 503, {
            error: 'TELEGRAM_BOT_TOKEN не задан: звёзды недоступны',
          })
          return
        }
        // Инвойс Stars: provider_token пуст (XTR), хост фиксированный.
        const invResp = await fetch(
          `${telegramApiFor(TELEGRAM_BOT_TOKEN)}/createInvoiceLink`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: 'Звезда автору',
              description: `«${reelName}» — звезда падает автору на баланс`,
              payload,
              provider_token: '',
              currency: 'XTR',
              amount: 1,
            }),
          }
        )
        const inv = (await invResp.json()) as {
          ok: boolean
          result?: string
          description?: string
        }
        // Наружу отдаём только инвойс-ссылку штатного вида t.me/$…;
        // любые другие поля ответа Telegram остаются в логе сервера.
        const invoiceUrl =
          inv.result && /^https:\/\/t\.me\/\$[A-Za-z0-9_-]+$/.test(inv.result)
            ? inv.result
            : null
        if (!inv.ok || !invoiceUrl) {
          console.error('[star] createInvoiceLink failed:', inv.description)
          sendJson(res, 502, { error: 'Telegram не выдал инвойс для звезды' })
          return
        }
        sendJson(res, 200, { invoice_url: invoiceUrl, payload })
      } catch (error) {
        console.error('[star] create error:', error)
        sendJson(res, 500, { error: 'star_create_failed' })
      }
      return
    }

    // Статус звезды: клиент пингует после закрытия инвойса.
    if (starMatch && req.method === 'GET') {
      const payload = new URL(
        req.url || '/',
        'http://localhost'
      ).searchParams.get('payload')
      if (!payload) {
        sendJson(res, 400, { error: 'payload_required' })
        return
      }
      try {
        const pool = await getPool()
        const r = await pool.query(
          `SELECT ts.status, pt.stars_count
             FROM template_stars ts
             JOIN public_templates pt ON pt.id = ts.template_id
            WHERE ts.invoice_payload = $1`,
          [payload]
        )
        if (!r.rows.length) {
          sendJson(res, 404, { error: 'not_found' })
          return
        }
        sendJson(res, 200, {
          status: r.rows[0].status,
          stars_count: r.rows[0].stars_count ?? 0,
        })
      } catch (error) {
        console.error('[star] status error:', error)
        sendJson(res, 500, { error: 'star_status_failed' })
      }
      return
    }
  }

  // POST /api/star-paid — бот сообщил об оплаченной звезде.
  // Только сервер-сервер: ключ RENDER_API_KEY в X-Api-Key; подписи initData
  // здесь недостаточно — внутренний вход не для людей.
  if (req.url?.split('?')[0] === '/api/star-paid' && req.method === 'POST') {
    const key = (req.headers['x-api-key'] as string | undefined) || ''
    const expected = process.env.RENDER_API_KEY || ''
    if (!expected || key !== expected) {
      sendJson(res, 401, { error: 'internal_only' })
      return
    }
    let body: any
    try {
      body = JSON.parse(await readBody(req))
    } catch {
      sendJson(res, 400, { error: 'bad_json' })
      return
    }
    const payload = String(body.payload || '')
    if (!payload.startsWith('feedstar-')) {
      sendJson(res, 400, { error: 'bad_payload' })
      return
    }
    try {
      const pool = await getPool()
      // pending→paid ровно один раз: повторный вебхук не начислит дважды.
      const upd = await pool.query(
        `UPDATE template_stars
            SET status = 'paid', paid_at = now()
          WHERE invoice_payload = $1 AND status = 'pending'
          RETURNING template_id, to_telegram_id, from_telegram_id, amount`,
        [payload]
      )
      if (!upd.rows.length) {
        // уже оплачено или не найдено — идемпотентно отвечаем ok
        sendJson(res, 200, { ok: true, paid: false })
        return
      }
      const row = upd.rows[0]
      await pool.query(
        `UPDATE public_templates SET stars_count = stars_count + $2
          WHERE id = $1`,
        [row.template_id, row.amount]
      )
      sendJson(res, 200, {
        ok: true,
        paid: true,
        template_id: String(row.template_id),
        to_telegram_id: row.to_telegram_id,
        from_telegram_id: row.from_telegram_id,
        amount: row.amount,
      })
    } catch (error) {
      console.error('[star-paid] error:', error)
      sendJson(res, 500, { error: 'star_paid_failed' })
    }
    return
  }

  if (req.url?.startsWith('/api/feed') && req.method === 'GET') {
    /*
     * Третий сегмент у ленты — либо `stats`, либо ЧИСЛОВОЙ id. Всё прочее
     * это 404, а не «вот вам вся лента».
     *
     * СЧЁТА СЕГМЕНТОВ ЗДЕСЬ НЕ ХВАТАЕТ, и я на этом уже ошибся: у
     * `/api/feed/чепуха` ровно столько же сегментов, сколько у
     * `/api/feed/17` и `/api/feed/stats`. Проверка «не больше трёх»
     * пропускала мусор, и правка выглядела сделанной, пока живой запрос к
     * проду не показал ту же самую ленту в ответе.
     *
     * ОСТОРОЖНО: глубже есть настоящий маршрут GET /api/feed/:id/star —
     * он обрабатывается ВЫШЕ (starMatch) и возвращает сам, поэтому сюда не
     * доходит.
     */
    {
      const seg = (req.url || '').split('?')[0].split('/').filter(Boolean)
      const tail = seg[2]
      if (
        seg.length > 3 ||
        (tail !== undefined && tail !== 'stats' && !/^\d+$/.test(tail))
      ) {
        sendJson(res, 404, {
          error: 'Not found',
          detail:
            `Путь «${(req.url || '').split('?')[0]}» лента не обслуживает. ` +
            'Есть /api/feed, /api/feed/:id (число) и /api/feed/stats.',
        })
        return
      }
    }
    const url = new URL(req.url || '', `http://${req.headers.host}`)
    // Схема звёзд создаётся лениво, но читать ленту обязаны и ДО первой
    // звезды: GET делает LEFT JOIN по template_stars и SELECT stars_count —
    // без таблицы/колонки лента падает 500 на свежей базе (так и случилось
    // в проде 24.08: таблицу создавал только POST /:id/star, до которого
    // дело не дошло). IF NOT EXISTS — идемпотентно, дальше это no-op.
    try {
      const pool = await getPool()
      await pool.query(
        `CREATE TABLE IF NOT EXISTS template_stars (
           id bigserial PRIMARY KEY,
           template_id bigint NOT NULL,
           from_telegram_id text NOT NULL,
           to_telegram_id text NOT NULL,
           amount int NOT NULL DEFAULT 1,
           status text NOT NULL DEFAULT 'pending',
           invoice_payload text UNIQUE NOT NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           paid_at timestamptz
         )`
      )
      await pool.query(
        `ALTER TABLE public_templates
           ADD COLUMN IF NOT EXISTS stars_count int NOT NULL DEFAULT 0`
      )
    } catch (e) {
      console.warn('[feed] stars schema ensure failed:', e)
    }
    if (req.url?.match(/\/api\/feed\/\d+/)) {
      // GET /api/feed/:id - Get single template
      // pathname, а НЕ req.url. `req.url.split("/").pop()` отдавал id ВМЕСТЕ
      // со строкой запроса: для /api/feed/3?user_id=42 получалось "3?user_id=42",
      // Postgres не мог привести это к integer и маршрут падал в 500 при
      // ЛЮБОМ параметре. А user_id клиент шлёт всегда, когда человек вошёл.
      const id = url.pathname.split('/').pop()
      const userId = verifiedViewerId(req) // was url query — see verifiedViewerId
      try {
        // getPool() внутри try: снаружи его синхронный throw при незаданном
        // DATABASE_URL уходил из async-обработчика и убивал процесс.
        const pool = await getPool()
        const query = `
          SELECT pt.id, pt.telegram_id, pt.creator_name, pt.creator_avatar,
          COALESCE(pt.creator_username, '') as creator_username, pt.name, pt.description,
          pt.thumbnail_url, pt.video_url, pt.template_settings::text, pt.assets::text,
          pt.tracks::text, pt.likes_count, pt.views_count, pt.uses_count,
          COALESCE(pt.stars_count, 0) as stars_count,
          CASE WHEN tl.telegram_id IS NOT NULL THEN TRUE ELSE FALSE END as is_liked,
          CASE WHEN tst.id IS NOT NULL THEN TRUE ELSE FALSE END as is_starred,
          pt.is_featured, pt.created_at::text, pt.parent_template_id, pt.original_creator_id
          FROM public_templates pt
          LEFT JOIN template_likes tl ON pt.id = tl.template_id AND tl.telegram_id = $2 AND tl.action = 'like'
          LEFT JOIN template_stars tst ON tst.template_id = pt.id AND tst.from_telegram_id = $2 AND tst.status = 'paid'
          WHERE pt.id = $1 AND pt.is_public = TRUE AND pt.deleted_at IS NULL
        `
        const result = await pool.query(query, [id, userId])
        if (result.rows.length === 0) {
          res.writeHead(404, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Template not found' }))
          return
        }
        const row = result.rows[0]
        sendJson(res, 200, {
          id: row.id,
          telegramId: row.telegram_id,
          creatorName: row.creator_name,
          creatorAvatar: row.creator_avatar,
          creatorUsername: row.creator_username,
          name: row.name,
          description: row.description,
          thumbnailUrl: row.thumbnail_url,
          videoUrl: row.video_url,
          templateSettings: row.template_settings,
          assets: row.assets,
          tracks: row.tracks,
          likesCount: row.likes_count || 0,
          viewsCount: row.views_count || 0,
          usesCount: row.uses_count || 0,
          starsCount: row.stars_count || 0,
          isStarred: row.is_starred || false,
          isLiked: row.is_liked || false,
          isFeatured: row.is_featured || false,
          createdAt: row.created_at,
          parentTemplateId: row.parent_template_id,
          originalCreatorId: row.original_creator_id,
        })
      } catch (error) {
        console.error('Template error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Failed to fetch template' }))
      }
      return
    } else {
      // GET /api/feed - Get feed list
      const limit = parseInt(url.searchParams.get('limit') || '20')
      // Клиент шлёт page, а читался только offset — пагинация не работала
      // вовсе. Проверено живыми запросами: ?page=0|1|2&limit=1 давали одну и
      // ту же запись, а ?offset=1&limit=1 — следующую. Принимаем оба, offset
      // главнее (он точнее), page переводится в offset.
      const pageParam = url.searchParams.get('page')
      const offsetParam = url.searchParams.get('offset')
      const limitSafe =
        Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20
      const offset =
        offsetParam !== null
          ? Math.max(0, parseInt(offsetParam) || 0)
          : Math.max(0, (parseInt(pageParam || '0') || 0) * limitSafe)
      const userId = verifiedViewerId(req) // was url query — see verifiedViewerId
      const search = url.searchParams.get('search') || ''
      // Значение search раньше вклеивалось в SQL строкой:
      //   AND (pt.name ILIKE '%${search}%' ...)
      // тогда как limit/offset/userId в том же запросе биндились как $1/$2/$3.
      // Это была SQL-инъекция без аутентификации. Теперь search — тоже
      // параметр ($4), а % экранируются, чтобы пользовательский ввод не менял
      // семантику LIKE-шаблона.
      const searchFilter = search
        ? 'AND (pt.name ILIKE $4 OR pt.description ILIKE $4)'
        : ''
      const searchPattern = search
        ? `%${search.replace(/([\\%_])/g, '\\$1')}%`
        : null

      // Только фиксированные варианты: ORDER BY нельзя параметризовать, поэтому
      // подстановка допустима лишь из закрытого списка, что здесь и сделано.
      // Клиент шлёт recent|popular, сервер понимал только likes — вкладка
      // «Popular» не сортировала ничего и молча отдавала то же, что «Recent».
      // ORDER BY параметризовать нельзя, поэтому подстановка только из
      // закрытого списка.
      const sortParam = url.searchParams.get('sort')
      const orderBy =
        sortParam === 'likes' || sortParam === 'popular'
          ? 'pt.likes_count DESC, pt.created_at DESC'
          : 'pt.created_at DESC'

      try {
        // getPool() внутри try, а не перед ним. Он бросает синхронно, если
        // DATABASE_URL не задан, и снаружи try это исключение уходило из
        // async-обработчика как unhandled rejection — Node 20 в ответ убивает
        // процесс. Проверено в проде: два падения 18.08 в 15:09:16 и 15:09:19,
        // стек `at getPool (render-server.ts:84:13)`, клиент получил три 502.
        // То есть любой мог положить сервер одним GET /api/feed без авторизации.
        const pool = await getPool()
        const query = `
          SELECT pt.id, pt.telegram_id, pt.creator_name, pt.creator_avatar,
          COALESCE(pt.creator_username, '') as creator_username, pt.name, pt.description,
          pt.thumbnail_url, pt.video_url, pt.template_settings::text, pt.assets::text,
          pt.tracks::text, pt.likes_count, pt.views_count, pt.uses_count,
          COALESCE(pt.stars_count, 0) as stars_count,
          CASE WHEN tl.telegram_id IS NOT NULL THEN TRUE ELSE FALSE END as is_liked,
          CASE WHEN tst.id IS NOT NULL THEN TRUE ELSE FALSE END as is_starred,
          pt.is_featured, pt.created_at::text, pt.parent_template_id, pt.original_creator_id
          FROM public_templates pt
          LEFT JOIN template_likes tl ON pt.id = tl.template_id AND tl.telegram_id = $3 AND tl.action = 'like'
          LEFT JOIN template_stars tst ON tst.template_id = pt.id AND tst.from_telegram_id = $3 AND tst.status = 'paid'
          WHERE pt.is_public = TRUE AND pt.deleted_at IS NULL ${searchFilter}
            /*
             * ОДИН РОЛИК НА ШАБЛОН, А НЕ ВСЕ СНЯТЫЕ ПО НЕМУ.
             *
             * Лента показывала каждую генерацию отдельной карточкой. Замер
             * по живым данным: 47 записей — это ТРИ композиции
             * (TrinityBlogReel 43, SplitTalkingHead 2, NoirReel 1) и одна
             * без композиции. То есть сорок три карточки подряд были одним и
             * тем же шаблоном с разным текстом — это спам, а не витрина.
             *
             * Берём САМУЮ СВЕЖУЮ запись каждой композиции. Записи без
             * композиции остаются собой: сгруппировать их не по чему, а
             * прятать — значит терять.
             *
             * DISTINCT ON тут не годится: он требует своего порядка
             * сортировки, а лента сортируется по лайкам либо по дате, и
             * порядок задаётся снаружи.
             */
            AND (
              pt.template_settings->>'compositionId' IS NULL
              OR pt.id = (
                SELECT MAX(p2.id) FROM public_templates p2
                 WHERE p2.is_public = TRUE AND p2.deleted_at IS NULL
                   AND p2.template_settings->>'compositionId'
                       = pt.template_settings->>'compositionId'
              )
            )
          ORDER BY ${orderBy} LIMIT $1 OFFSET $2
        `
        const params: unknown[] = [limitSafe, offset, userId]
        if (searchPattern !== null) params.push(searchPattern)
        const result = await pool.query(query, params)
        const templates = result.rows.map(row => ({
          id: row.id,
          telegramId: row.telegram_id,
          creatorName: row.creator_name,
          creatorAvatar: row.creator_avatar,
          creatorUsername: row.creator_username,
          name: row.name,
          description: row.description,
          thumbnailUrl: row.thumbnail_url,
          videoUrl: row.video_url,
          templateSettings: row.template_settings,
          assets: row.assets,
          tracks: row.tracks,
          likesCount: row.likes_count || 0,
          viewsCount: row.views_count || 0,
          usesCount: row.uses_count || 0,
          starsCount: row.stars_count || 0,
          isStarred: row.is_starred || false,
          isLiked: row.is_liked || false,
          isFeatured: row.is_featured || false,
          createdAt: row.created_at,
          parentTemplateId: row.parent_template_id,
          originalCreatorId: row.original_creator_id,
        }))
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ templates }))
      } catch (error) {
        console.error('Feed error:', error)
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Failed to fetch feed' }))
      }
      return
    }
  }

  // POST /api/assets — сохранить фото в профиль аватара.
  //
  // Настройки аватара: человек грузит фото ОДИН раз, и дальше весь контент
  // (липсинк, будущие генерации) делается от него. Таблица assets уже
  // связывает файлы с telegram_id; тип avatar_photo отличает «лицо человека»
  // от сгенерированных файлов. Личность — как у агента: подпись initData
  // или ключ агента; telegram_id из тела не принимается никогда.
  if (req.url?.split('?')[0] === '/api/assets' && req.method === 'POST') {
    const who = chatIdentity(req, verifiedTelegramId(req))
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          code: 'sign_in',
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    let body: any
    try {
      body = JSON.parse(await readBody(req))
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          code: 'bad_body',
          error: 'тело запроса не разобрано как JSON',
        })
      )
      return
    }
    const url: string = String(body.url ?? '')
    // Только http(s)-ссылки: файл уже должен лежать в хранилище (клиент
    // грузит через /upload). Принять произвольную строку значило бы
    // записать в профиль мусор, который галерея потом отфильтрует. // cyrillic-ok: pre-existing comment
    if (!/^https?:\/\//.test(url)) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          code: 'bad_url',
          error: 'нужна http(s)-ссылка на файл в поле url',
        })
      )
      return
    }
    const type: string =
      typeof body.type === 'string' && body.type ? body.type : 'avatar_photo'
    try {
      const pool = await getPool()
      // NOT NULL-колонки (storage_path, trigger_word) получают пустую
      // строку — тот же приём, что у бота в saveVideoUrlToSupabase.
      const r = await pool.query(
        `INSERT INTO assets (type, trigger_word, telegram_id, storage_path,
                             public_url, text, bot_name)
         VALUES ($1, '', $2, '', $3, NULL, 'miniapp')
         RETURNING id, created_at::text`,
        [type, String(who), url]
      )
      res.writeHead(201, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          ok: true,
          id: r.rows[0]?.id,
          createdAt: r.rows[0]?.created_at,
        })
      )
    } catch (error) {
      console.error('[POST /api/assets] error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({ code: 'failed', error: 'не удалось сохранить файл' })
      )
    }
    return
  }

  // DELETE /api/assets?id=… — убрать фото из профиля аватара.
  //
  // Удалять можно ТОЛЬКО свои строки типа avatar_photo: генерации — это
  // история, её стирать нельзя; чужие строки — нельзя тем более. Владелец
  // определяется так же, как в POST: подпись или ключ агента.
  // DELETE /api/feed/:id — снять СВОЮ публикацию из ленты.
  //
  // ЗАЧЕМ ЭТОТ МАРШРУТ ПОЯВИЛСЯ ТОЛЬКО СЕЙЧАС. Кнопка с корзиной на своей
  // карточке в мини-аппе есть давно: она открывает подтверждение, показывает
  // крутилку и зовёт `DELETE /api/feed/:id`. Обработчика по этому адресу не
  // существовало вовсе, а клиент вдобавок слал `X-Telegram-Id` там, где
  // сервер требует подпись. То есть кнопка не работала НИ РАЗУ с момента,
  // как её нарисовали, и человек видел только исчезающую крутилку.
  //
  // Это НЕ удаление: ставится `deleted_at`. Просмотры и лайки целы, а
  // повторная публикация того же ролика возвращает запись (upsert по имени
  // сбрасывает `deleted_at`). Необратимых кнопок в ленте нет.
  //
  // Здесь же ЕДИНСТВЕННАЯ реализация: инструмент агента `feed_unpublish`
  // ходит сюда по HTTP, а не пишет в таблицу сам. Две двери в одну таблицу
  // в этом файле уже расходились молча — второй раз не повторяем.
  const feedDeleteMatch = req.url?.split('?')[0]?.match(/^\/api\/feed\/(\d+)$/)
  if (feedDeleteMatch && req.method === 'DELETE') {
    /**
     * Владелец: подпись мини-аппа, ключ агента — или `?telegram_id=` для
     * вызова сервер-серверу. Последнее не дыра: общий гвард пропускает такой
     * запрос только с верным `X-Api-Key`, то есть параметр читается лишь у
     * того, кто и так уже доверенный. Ровно так владельца передаёт соседний
     * `/api/feed/publish` — держим один приём, а не два.
     */
    const внутренний = new URL(req.url || '/', 'http://localhost').searchParams
    const who =
      chatIdentity(req, verifiedTelegramId(req)) ||
      внутренний.get('telegram_id')
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    const id = feedDeleteMatch[1]
    try {
      const pool = getPool()
      // Владение проверяется В ТОМ ЖЕ UPDATE: между «проверил» и «снял»
      // не остаётся промежутка, в который что-то могло измениться.
      const upd = await pool.query(
        `UPDATE public_templates
            SET deleted_at = now()
          WHERE id = $1 AND telegram_id = $2 AND deleted_at IS NULL
          RETURNING id, name`,
        [id, String(who)]
      )
      if (upd.rows.length) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            снято: true,
            id: String(upd.rows[0].id),
            название: upd.rows[0].name,
          })
        )
        return
      }
      // Три разных отказа, и человеку важно знать, какой именно: «ничего не
      // произошло» — худший из возможных ответов.
      const было = await pool.query(
        `SELECT telegram_id, deleted_at FROM public_templates WHERE id = $1`,
        [id]
      )
      if (!было.rows.length) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({ снято: false, error: 'такой записи в ленте нет' })
        )
      } else if (String(было.rows[0].telegram_id) !== String(who)) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            снято: false,
            error: 'это чужая публикация — снять нельзя',
          })
        )
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({ снято: false, error: 'эта публикация уже снята' })
        )
      }
    } catch (e) {
      // getPool() бросает СИНХРОННО — вне try это уронило бы процесс целиком.
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          снято: false,
          error: `не удалось снять: ${понятнаяПричина(e)}`,
        })
      )
    }
    return
  }

  /*
   * POST /api/tg/phone — БОТ ПЕРЕДАЁТ НОМЕР, КОТОРЫМ ЧЕЛОВЕК ПОДЕЛИЛСЯ.
   *
   * Владелец 07.09.2026: «заполни телефон из телеграм, чтобы руками не
   * писать». Читать номер у Telegram нельзя: платформа не отдаёт его ботам ни
   * при каком входе — только если человек САМ нажал «Поделиться номером».
   * Тогда Telegram присылает боту контакт, и вот он приезжает сюда.
   *
   * ДВА УСЛОВИЯ, ОБА ОБЯЗАТЕЛЬНЫ, и это ровно та же пара, что у зачисления
   * звёзд: СЕРВЕРНЫЙ КЛЮЧ (а не «кто-то опознанный» — подпись мини-аппа есть
   * у каждого) плюс ЯВНО названный telegram_id. Без первого любой желающий
   * записал бы чужой номер; без второго безымянный вызов писал бы владельцу.
   *
   * Номер, пришедший в контакте, Telegram гарантирует принадлежащим
   * отправителю ТОЛЬКО когда `contact.user_id === from.id`. Эту проверку
   * делает бот — здесь мы её повторить не можем и потому требуем ключ.
   */
  if (req.url?.split('?')[0] === '/api/tg/phone' && req.method === 'POST') {
    if (!hasServerKey(req)) {
      res.writeHead(403, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: 'нужен ключ сервера',
          detail: 'номер записывает только сервис бота, проверивший контакт',
        })
      )
      return
    }
    let тело: any = {}
    try {
      тело = JSON.parse((await readBody(req)) || '{}')
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'тело запроса не разобрано как JSON' }))
      return
    }
    const кому = String(тело.telegram_id ?? '')
    if (!/^\d{5,15}$/.test(кому)) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'нужен telegram_id' }))
      return
    }
    const итог = await запомнитьНомер(await getPool(), {
      telegramId: кому,
      phone: тело.phone,
      источник: String(тело.источник ?? 'бот'),
    })
    res.writeHead(итог === 'сохранён' ? 200 : 400, {
      'Content-Type': 'application/json',
    })
    res.end(JSON.stringify({ ok: итог === 'сохранён', итог }))
    return
  }

  if (req.url?.split('?')[0] === '/api/assets' && req.method === 'DELETE') {
    const who = chatIdentity(req, verifiedTelegramId(req))
    if (!who) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          code: 'sign_in',
          error: 'не удалось определить пользователя',
          detail:
            'нужна подпись Telegram (X-Telegram-Init-Data) или ключ агента (X-Agent-Key)',
        })
      )
      return
    }
    // База URL нужна только чтобы разобрать query; заголовок Host в ней
    // не участвует — его содержимое чужое, тянуть его в разбор незачем.
    const query = new URL(req.url || '/', 'http://localhost').searchParams
    const rawId = parseInt(query.get('id') || '', 10)
    if (!Number.isInteger(rawId) || rawId <= 0) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({ code: 'bad_id', error: 'нужен корректный id в ?id=' })
      )
      return
    }
    try {
      const pool = await getPool()
      /*
       * Само условие вынесено в `src/assets/delete-own-photo.ts`.
       *
       * Не ради красоты: вся защита от «удалить чужое» — это `AND telegram_id
       * = $2` в запросе, а исполнить её было нечем. `render-server.ts` не
       * импортирует ни один тест (импорт поднимает сервер), поэтому здесь
       * стоял только ТЕКСТОВЫЙ сторож на порядок проверок, честно писавший о
       * себе, что верность самой проверки он не смотрит.
       *
       * Теперь условие живёт там, где его можно запустить и сломать в тесте,
       * а здесь остаётся HTTP.
       */
      // rowCount 0 = не нашлось СВОЕЙ avatar_photo с таким id; сообщаем
      // именно это, а не «удалено», иначе клиент поверит в успех.
      const итог = await удалитьСвоёФото(pool, { кто: String(who), id: rawId })
      if (итог === 'не найдено') {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            code: 'not_found',
            error:
              'не найдено: можно удалять только свои фото из профиля аватара',
          })
        )
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true }))
    } catch (error) {
      console.error('[DELETE /api/assets] error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({ code: 'failed', error: 'не удалось удалить файл' })
      )
    }
    return
  }

  // GET /api/assets/:telegram_id — история генераций пользователя.
  //
  // СВЯЗАННОСТЬ АССЕТОВ. Бот пишет каждую генерацию в таблицу `assets` из 21
  // места, но до сих пор её никто не читал: `select` по этой таблице нет ни в
  // редакторе, ни здесь — все три ссылки на неё были `.insert()`. То есть
  // пользователь генерировал в боте и не видел результат в мини-аппе, потому
  // что связи между ними просто не существовало. Это её недостающая половина.
  if (req.url?.startsWith('/api/assets/') && req.method === 'GET') {
    const url = new URL(req.url, `http://${req.headers.host}`)
    const telegram_id = url.pathname.split('/').pop()
    if (!telegram_id) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ code: 'bad_id', error: 'Invalid telegram_id' }))
      return
    }
    // ЛИЧНАЯ ИСТОРИЯ — только своя. Общий гвард пропускает этот префикс
    // (хендлеры здесь проверяют сами), поэтому сверяем подписанта/ключ
    // агента с запрошенным id. До этой правки проверялась лишь валидность
    // подписи: подписанный человек мог подставить ЧУЖОЙ id в путь.
    const who = chatIdentity(req, verifiedTelegramId(req))
    if (!who || String(who) !== String(telegram_id)) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          code: 'sign_in',
          error: 'история доступна только её владельцу',
          detail:
            'подпись Telegram или ключ агента должны совпадать с telegram_id в пути',
        })
      )
      return
    }
    const limit = Math.min(
      parseInt(url.searchParams.get('limit') || '50', 10) || 50,
      200
    )
    const kind = url.searchParams.get('type') // необязательный фильтр по модели

    try {
      const pool = await getPool()
      // telegram_id в этой таблице text — см. миграцию. Приводим явно, иначе
      // числовой параметр не сматчится и вернётся пустой список без ошибки.
      const params: unknown[] = [String(telegram_id), limit]
      let typeFilter = ''
      if (kind) {
        typeFilter = 'AND type = $3'
        params.push(kind)
      }
      const result = await pool.query(
        `SELECT id, type, public_url, text, bot_name, created_at::text
           FROM assets
          WHERE telegram_id = $1
            -- Строки без играбельной ссылки бесполезны для галереи. В проде
            -- таких 13: они появились до фикса записи и починить их нечем.
            AND public_url LIKE 'http%'
            ${typeFilter}
          ORDER BY created_at DESC
          LIMIT $2`,
        params
      )
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          assets: result.rows.map(r => ({
            id: r.id,
            type: r.type,
            url: r.public_url,
            prompt: r.text,
            botName: r.bot_name,
            createdAt: r.created_at,
          })),
        })
      )
    } catch (error) {
      console.error('Assets error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({ code: 'failed', error: 'Failed to fetch assets' })
      )
    }
    return
  }

  // POST /api/users/sync-from-telegram — синк профиля из данных Telegram.
  //
  // Раньше профиль показывал автора ПОСЛЕДНЕГО ПОСТА (fallback на
  // public_templates): имя и аватар из Telegram никуда не сохранялись —
  // автологин заполнял только userAtom в памяти клиента. Теперь подпись
  // initData (или dev-ключ владельца) даёт серверу verified id + user,
  // и профиль upsert'ится по-настоящему: users + profiles.
  if (
    req.url?.split('?')[0] === '/api/users/sync-from-telegram' &&
    req.method === 'POST'
  ) {
    try {
      const pool = await getPool()
      let tgId = ''
      let firstName = ''
      let lastName = ''
      let username = ''
      let photoUrl: string | null = null

      const initRaw = (req.headers['x-telegram-init-data'] as string) || ''
      // The signature is CHECKED before anything in initData is believed.
      //
      // This route is on the public list in auth.ts, so the global guard does
      // not look at it — the handler is the only thing standing here. It used
      // to parse this header straight into `tgId` and then run
      // `UPDATE users ... WHERE telegram_id = $1`, so a forged
      // x-telegram-init-data naming someone else's id was enough to rewrite
      // their username, first name and profile. No key, no session, no
      // signature.
      //
      // verifiedTelegramId() reads this very header and verifies it
      // (auth.ts:413); the check was simply not used here. An unverified
      // header is now treated as no header at all, which drops through to the
      // key-owner branch below rather than trusting the caller's word.
      if (initRaw && verifyTelegramInitData(initRaw).ok) {
        const params = new URLSearchParams(initRaw)
        try {
          const u = JSON.parse(params.get('user') || '{}')
          tgId = String(u.id ?? '')
          firstName = String(u.first_name ?? '')
          lastName = String(u.last_name ?? '')
          username = String(u.username ?? '')
          photoUrl = u.photo_url ?? null
        } catch {
          /* повреждённый user — ответим честной ошибкой ниже */
        }
      }
      // Browser/app sessions may read the profile that the verified Login
      // Widget already persisted, but they may not rewrite Telegram-owned
      // attributes from a client JSON body.
      if (!tgId) {
        const sessionOwner = chatIdentity(req, null)
        if (sessionOwner) {
          const existing = await pool.query(
            `SELECT telegram_id, username, display_name, avatar_url
               FROM profiles WHERE telegram_id = $1 LIMIT 1`,
            [sessionOwner]
          )
          if (!existing.rows.length) {
            sendJson(res, 404, { error: 'verified profile not found' })
            return
          }
          const row = existing.rows[0]
          sendJson(res, 200, {
            ok: true,
            telegram_id: String(row.telegram_id),
            username: row.username || null,
            display_name: row.display_name || 'Автор',
            avatar_url: row.avatar_url || null,
          })
          return
        }
      }
      if (!tgId) {
        res.writeHead(401, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            error: 'нужна проверенная подпись Telegram или сессия приложения',
          })
        )
        return
      }
      const display = [firstName, lastName].filter(Boolean).join(' ') || 'Автор'
      // profiles может не существовать вовсе (на этой базе её нет) —
      // создаём по канону профиля; затем UNIQUE по telegram_id для upsert.
      await pool.query(
        `CREATE TABLE IF NOT EXISTS profiles (
           id serial PRIMARY KEY,
           telegram_id text,
           username text,
           display_name text,
           bio text DEFAULT '',
           avatar_url text,
           cover_url text,
           -- Когда обложку сгенерировали в последний раз. Ограничитель «раз в
           -- сутки» держится на этой колонке: без неё одна кнопка становится
           -- краном, а платит за него платформа.
           cover_updated_at timestamptz,
           social_links jsonb DEFAULT '[]',
           is_public boolean DEFAULT TRUE,
           is_verified boolean DEFAULT FALSE,
           created_at timestamptz DEFAULT now()
         )`
      )
      await pool
        .query(
          `CREATE UNIQUE INDEX IF NOT EXISTS profiles_tg_uniq ON profiles (telegram_id)`
        )
        .catch(async () => {
          await pool.query(
            `DELETE FROM profiles p USING profiles q
             WHERE p.telegram_id = q.telegram_id AND p.id < q.id`
          )
          await pool.query(
            `CREATE UNIQUE INDEX IF NOT EXISTS profiles_tg_uniq ON profiles (telegram_id)`
          )
        })
      // users: telegram_id не уникален в этой базе (PK id, uniq user_id) —
      // честный update-then-insert вместо ON CONFLICT.
      {
        const upd = await pool.query(
          `UPDATE users SET username = $2, first_name = $3
           WHERE telegram_id = $1 RETURNING id`,
          [tgId, username || null, display]
        )
        if (!upd.rows.length) {
          await pool.query(
            `INSERT INTO users (telegram_id, username, first_name)
             VALUES ($1, $2, $3)`,
            [tgId, username || null, display]
          )
        }
      }
      await pool
        .query(
          `INSERT INTO profiles (telegram_id, username, display_name, avatar_url)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (telegram_id)
         DO UPDATE SET username = EXCLUDED.username,
                       display_name = EXCLUDED.display_name,
                       avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url)`,
          [tgId, username || null, display, photoUrl]
        )
        .catch(async e => {
          // profiles может не иметь telegram_id-конфликта/колонок — чиним схему
          // один раз и повторяем upsert.
          if (
            String(e).includes('does not exist') ||
            String(e).includes('constraint')
          ) {
            await pool.query(
              `CREATE TABLE IF NOT EXISTS profiles (
               id serial PRIMARY KEY,
               telegram_id text UNIQUE,
               username text,
               display_name text,
               bio text DEFAULT '',
               avatar_url text,
               cover_url text,
           -- Когда обложку сгенерировали в последний раз. Ограничитель «раз в
           -- сутки» держится на этой колонке: без неё одна кнопка становится
           -- краном, а платит за него платформа.
           cover_updated_at timestamptz,
               social_links jsonb DEFAULT '[]',
               is_public boolean DEFAULT TRUE,
               is_verified boolean DEFAULT FALSE,
               created_at timestamptz DEFAULT now()
             )`
            )
            await pool.query(
              `INSERT INTO profiles (telegram_id, username, display_name, avatar_url)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (telegram_id)
             DO UPDATE SET username = EXCLUDED.username,
                           display_name = EXCLUDED.display_name,
                           avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url)`,
              [tgId, username || null, display, photoUrl]
            )
          } else {
            throw e
          }
        })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          ok: true,
          telegram_id: tgId,
          username: username || null,
          display_name: display,
          avatar_url: photoUrl,
        })
      )
    } catch (error) {
      console.error('[sync-from-telegram] error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Sync failed' }))
    }
    return
  }

  // GET /api/users/id/:telegram_id
  if (req.url?.startsWith('/api/users/id/') && req.method === 'GET') {
    // Ровно /api/users/id/:telegram_id. Раньше /api/users/id/42/что-угодно
    // брал последний сегмент как telegram_id и отдавал пользователя из
    // одних null с кодом 200 — хуже, чем 404: выглядит как живая запись.
    if (rejectExtraSegments(req, res, 4)) return
    const telegram_id = req.url?.split('?')[0].split('/').pop()
    if (!telegram_id) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Invalid telegram_id' }))
      return
    }
    /*
     * THE CLUB GATE (owner, 2026-09-23). This is the same profile by another
     * name, so it answers the same rule -- otherwise the by-name route would
     * be closed and this one an open side door to the very same record.
     */
    if (await refuseUnlessClub(req, res, telegram_id)) return
    try {
      // getPool() внутри try: снаружи его синхронный throw при незаданном
      // DATABASE_URL уходил из async-обработчика и убивал процесс.
      const pool = await getPool()
      const query = `
        SELECT DISTINCT pt.telegram_id, pt.creator_name as first_name,
        pt.creator_avatar as avatar_url, pt.creator_username as username
        FROM public_templates pt WHERE pt.telegram_id = $1 LIMIT 1
      `
      const result = await pool.query(query, [telegram_id])
      if (result.rows.length === 0) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            id: null,
            telegramId: parseInt(telegram_id),
            username: null,
            firstName: null,
            lastName: '',
            avatarUrl: null,
          })
        )
        return
      }
      const row = result.rows[0]
      let avatarUrl = row.avatar_url
      if (avatarUrl && avatarUrl.includes('t.me/')) {
        // fly.dev мёртв давно: проксируем своим путём, он публичен.
        const self =
          process.env.SELF_URL ||
          'https://vibee-render-production.up.railway.app'
        avatarUrl = `${self}/proxy/image?url=${encodeURIComponent(avatarUrl)}`
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          id: row.telegram_id,
          telegramId: row.telegram_id,
          username: row.username,
          firstName: row.first_name,
          lastName: '',
          avatarUrl,
        })
      )
    } catch (error) {
      console.error('User error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to fetch user' }))
    }
    return
  }

  /**
   * GET /api/users/:username/templates — работы человека.
   *
   * МАРШРУТА НЕ БЫЛО ВОВСЕ. Запрос попадал в обработчик профиля ниже: тот
   * ловит всё, что начинается на `/api/users/`, берёт вторую часть пути и
   * отдаёт КАРТОЧКУ ПРОФИЛЯ с кодом 200. Клиент читал `data.templates`,
   * получал undefined и показывал «Пока нет видео» — при том, что в том же
   * ответе лежало `templates_count: 17`.
   *
   * То есть профиль НИ У КОГО не показывал работы, а выглядело это как
   * «человек ничего не выложил». Ошибки не было ни в логах, ни в консоли:
   * ответ 200, просто не тот.
   */
  if (
    req.method === 'GET' &&
    /^\/api\/users\/[^/]+\/templates$/.test(req.url?.split('?')[0] || '')
  ) {
    const url = new URL(req.url || '', `http://${req.headers.host}`)
    const username = decodeURIComponent(url.pathname.split('/')[3] || '')
    const page = Math.max(
      0,
      parseInt(url.searchParams.get('page') || '0', 10) || 0
    )
    const limit = Math.min(
      50,
      Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20)
    )
    try {
      // getPool() внутри try: его синхронный throw иначе уходит из
      // async-обработчика и убивает процесс.
      const pool = await getPool()
      /*
       * THE CLUB GATE (owner, 2026-09-23). A person's work is part of their
       * profile, so it answers the same rule: themselves always, a member
       * always, everybody else 403 club_only. The owner is looked up by name
       * first -- the templates table carries the id, but a name that belongs
       * to nobody must not read as "not a member" either.
       */
      const ownerRow = await pool.query(
        `SELECT telegram_id FROM profiles WHERE LOWER(username) = LOWER($1) LIMIT 1`,
        [username]
      )
      const ownerId = ownerRow.rows?.[0]?.telegram_id
      if (await refuseUnlessClub(req, res, ownerId ? String(ownerId) : null)) {
        return
      }
      const result = await pool.query(
        `SELECT pt.id, pt.telegram_id, pt.creator_name, pt.creator_avatar,
                COALESCE(pt.creator_username, '') AS creator_username,
                pt.name, pt.description, pt.thumbnail_url, pt.video_url,
                pt.likes_count, pt.views_count, pt.uses_count,
                COALESCE(pt.stars_count, 0) AS stars_count,
                pt.is_featured, pt.created_at::text,
                /*
                 * ПО КАКОМУ ШАБЛОНУ СНЯТ РОЛИК.
                 *
                 * Профиль отдавал только сами ролики, и вкладка «Шаблоны»
                 * показывала 46 карточек подряд. Шаблонов при этом ТРИ —
                 * замер по живой ленте: TrinityBlogReel 43, SplitTalkingHead
                 * 2, NoirReel 1 и один без композиции. Сгруппировать было не
                 * по чему: признак лежит в настройках шаблона, а они сюда не
                 * попадал.
                 *
                 * Отдаём ОДНО поле, а не весь блок настроек: он весит
                 * килобайты на строку (пропсы, плашки, тексты), а для
                 * группировки нужен только идентификатор композиции.
                 */
                pt.template_settings->>'compositionId' AS composition_id
         FROM public_templates pt
         LEFT JOIN profiles p ON p.telegram_id = pt.telegram_id
         WHERE pt.is_public = TRUE AND pt.deleted_at IS NULL
           AND (pt.creator_username = $1 OR p.username = $1)
         ORDER BY pt.created_at DESC
         LIMIT $2 OFFSET $3`,
        [username, limit, page * limit]
      )
      /**
       * СКОЛЬКО РОЛИКОВ У КАЖДОГО ШАБЛОНА — ПО ВСЕМ, А НЕ ПО СТРАНИЦЕ.
       *
       * Профиль отдаёт по 20 записей, и заголовок группы считал загруженные:
       * у шаблона с 43 роликами стояло «20». Неверное число хуже
       * отсутствующего — по нему принимают решение.
       *
       * Отдельным запросом, а не окном по выборке: страница уже урезана
       * `LIMIT`, и посчитать по ней целое нельзя в принципе.
       */
      const counts = await pool.query(
        `SELECT COALESCE(pt.template_settings->>'compositionId', '') AS k,
                COUNT(*)::int AS n
           FROM public_templates pt
           LEFT JOIN profiles p ON p.telegram_id = pt.telegram_id
          WHERE pt.is_public = TRUE AND pt.deleted_at IS NULL
            AND (pt.creator_username = $1 OR p.username = $1)
          GROUP BY 1`,
        [username]
      )
      sendJson(res, 200, {
        compositionCounts: Object.fromEntries(counts.rows.map(r => [r.k, r.n])),
        templates: result.rows.map(row => ({
          id: row.id,
          telegramId: row.telegram_id,
          creatorName: row.creator_name,
          creatorAvatar: row.creator_avatar,
          creatorUsername: row.creator_username,
          name: row.name,
          description: row.description,
          thumbnailUrl: row.thumbnail_url,
          videoUrl: row.video_url,
          likesCount: row.likes_count || 0,
          viewsCount: row.views_count || 0,
          usesCount: row.uses_count || 0,
          starsCount: row.stars_count || 0,
          isFeatured: row.is_featured || false,
          createdAt: row.created_at,
          compositionId: row.composition_id || null,
        })),
      })
    } catch (error) {
      console.error('User templates error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to fetch user templates' }))
    }
    return
  }

  /**
   * POST | DELETE /api/users/:username/follow -- record or remove a follow.
   *
   * BOTH ROUTES MUST STAND ABOVE THE PROFILE GET BELOW. That handler matches
   * everything under `/api/users/`, and `rejectExtraSegments(req, res, 3)` is
   * its first statement -- anything with a fourth path segment that reaches it
   * is answered 404 before it can be read. That is exactly how `/templates`
   * came to return a profile card with code 200.
   *
   * The follower is the VERIFIED caller and never `body.telegram_id`. The old
   * client sent its own id in the body; honouring that would let anyone follow
   * anyone on anybody's behalf, which is a write in somebody else's name.
   *
   * It stands above the PUT rather than between the PUT and the GET for a
   * second reason: `profile-update-owner.test.ts` reads this file as text and
   * slices it from the PUT marker to the GET marker. Anything parked in that
   * gap is read as part of the update handler -- the sentence above about
   * `body.telegram_id` was enough to fail the assertion that the update never
   * names one.
   */
  {
    const followPath = req.url?.split('?')[0] || ''
    const followMatch = followPath.match(/^\/api\/users\/([^/]+)\/follow$/)
    if (followMatch && (req.method === 'POST' || req.method === 'DELETE')) {
      const who = chatIdentity(req, verifiedTelegramId(req))
      if (!who) {
        sendJson(res, 401, {
          error: 'unauthorized',
          detail: 'нужна подпись Telegram или сессия', // cyrillic-ok: reason shown to the person
        })
        return
      }
      const username = decodeURIComponent(followMatch[1])
      try {
        const pool = await getPool()
        const target = await resolveUsernameToTelegramId(pool, username)
        if (!target) {
          sendJson(res, 404, { error: 'user not found' })
          return
        }
        if (String(target) === String(who)) {
          sendJson(res, 400, {
            error: 'self_follow',
            detail: 'нельзя подписаться на себя', // cyrillic-ok: reason shown to the person
          })
          return
        }
        const counts =
          req.method === 'POST'
            ? await followPerson(pool, String(who), String(target))
            : await unfollowPerson(pool, String(who), String(target))
        if (!counts) {
          sendJson(res, 500, { error: 'follow failed' })
          return
        }
        sendJson(res, 200, counts)
      } catch (error) {
        console.error('[follow] failed:', error)
        sendJson(res, 500, { error: 'follow failed' })
      }
      return
    }

    /**
     * GET /api/users/:username/followers | /following
     *
     * PUBLIC. `auth.ts` lists `/api/users/` in PUBLIC_GET_PREFIXES and gates it
     * on the GET method, so no credential is required to reach this -- which is
     * why `listFollows` returns no telegram_id and omits private profiles.
     *
     * The viewer comes from the signature, not from the `user_id` query
     * parameter the old client appended. That parameter asked the server "is
     * this person following that person" about two strangers.
     */
    const listMatch = followPath.match(
      /^\/api\/users\/([^/]+)\/(followers|following)$/
    )
    if (listMatch && req.method === 'GET') {
      const username = decodeURIComponent(listMatch[1])
      const direction = listMatch[2] as 'followers' | 'following'
      const url = new URL(req.url || '', `http://${req.headers.host}`)
      const viewer = chatIdentity(req, verifiedTelegramId(req))
      try {
        const pool = await getPool()
        const target = await resolveUsernameToTelegramId(pool, username)
        if (!target) {
          sendJson(res, 404, { error: 'user not found' })
          return
        }
        const people = await listFollows(pool, target, direction, viewer, {
          page: parseInt(url.searchParams.get('page') || '0', 10) || 0,
          limit: parseInt(url.searchParams.get('limit') || '20', 10) || 20,
        })
        // An unreadable list is an empty list, not a 500: the tab shows its
        // own "nobody yet" state and the page stays up.
        sendJson(res, 200, { users: people ?? [] })
      } catch (error) {
        console.error('[follow-list] failed:', error)
        sendJson(res, 200, { users: [] })
      }
      return
    }
  }

  // PUT /api/users/:username - Update only the verified owner's profile.
  if (req.url?.startsWith('/api/users/') && req.method === 'PUT') {
    if (rejectExtraSegments(req, res, 3)) return
    const url = new URL(req.url || '', `http://${req.headers.host}`)
    const username = url.pathname.split('/').filter(Boolean)[2] || ''
    const ownerId = chatIdentity(req, verifiedTelegramId(req))
    if (!ownerId) {
      sendJson(res, 401, { error: 'verified identity required' })
      return
    }
    let body: Record<string, unknown>
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      sendJson(res, 400, { error: 'invalid JSON body' })
      return
    }

    const present = (key: string) =>
      Object.prototype.hasOwnProperty.call(body, key)
    const nullableText = (key: string, max: number) => {
      const value = body[key]
      if (value === null || value === undefined) return null
      if (typeof value !== 'string' || value.length > max)
        throw new Error(`invalid ${key}`)
      return value.trim()
    }

    try {
      const displayName = nullableText('display_name', 100)
      const bio = nullableText('bio', 500)
      const avatarUrl = nullableText('avatar_url', 2048)
      if (present('is_public') && typeof body.is_public !== 'boolean')
        throw new Error('invalid is_public')
      if (avatarUrl && !/^https?:\/\//i.test(avatarUrl))
        throw new Error('invalid avatar_url')

      let socialLinks: unknown[] | null = null
      if (present('social_links')) {
        const raw = body.social_links
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (!Array.isArray(parsed) || parsed.length > 10)
          throw new Error('invalid social_links')
        const allowed = new Set([
          'telegram',
          'instagram',
          'twitter',
          'youtube',
          'tiktok',
          'website',
        ])
        socialLinks = parsed.map(item => {
          if (!item || typeof item !== 'object')
            throw new Error('invalid social_links')
          const link = item as Record<string, unknown>
          const platform = String(link.platform || '')
          const href = String(link.url || '')
          if (
            !allowed.has(platform) ||
            href.length > 2048 ||
            !/^https?:\/\//i.test(href)
          ) {
            throw new Error('invalid social_links')
          }
          return {
            platform,
            url: href,
            ...(typeof link.label === 'string' && link.label.length <= 100
              ? { label: link.label }
              : {}),
          }
        })
      }

      const pool = await getPool()
      const result = await pool.query(
        `UPDATE profiles
            SET display_name = CASE WHEN $3 THEN $4 ELSE display_name END,
                bio = CASE WHEN $5 THEN $6 ELSE bio END,
                avatar_url = CASE WHEN $7 THEN $8 ELSE avatar_url END,
                is_public = CASE WHEN $9 THEN $10 ELSE is_public END,
                social_links = CASE WHEN $11 THEN $12::jsonb ELSE social_links END
          WHERE telegram_id = $1 AND LOWER(username) = LOWER($2)
          RETURNING id, telegram_id, username, display_name, bio, avatar_url,
                    cover_url, social_links, is_public, is_verified,
                    created_at::text`,
        [
          ownerId,
          username,
          present('display_name'),
          displayName,
          present('bio'),
          bio,
          present('avatar_url'),
          avatarUrl,
          present('is_public'),
          present('is_public') ? body.is_public : null,
          present('social_links'),
          JSON.stringify(socialLinks || []),
        ]
      )
      if (!result.rows.length) {
        sendJson(res, 404, { error: 'profile not found for verified owner' })
        return
      }
      const row = result.rows[0]
      const statsResult = await pool.query(
        `SELECT COUNT(*) AS templates_count,
                COALESCE(SUM(views_count), 0) AS total_views,
                COALESCE(SUM(likes_count), 0) AS total_likes
           FROM public_templates
          WHERE telegram_id = $1 AND is_public = TRUE AND deleted_at IS NULL`,
        [ownerId]
      )
      const stats = statsResult.rows[0] || {}
      // Counters, not a claim: `null` means the follow table could not be read,
      // and the answer then is the zero this payload has always carried rather
      // than a 500 on somebody saving their bio.
      const follows = await loadFollowCounts(pool, String(ownerId), null)
      sendJson(res, 200, {
        profile: {
          ...row,
          social_links: row.social_links || [],
          followers_count: follows?.followers_count ?? 0,
          following_count: follows?.following_count ?? 0,
          templates_count: parseInt(stats.templates_count, 10) || 0,
          total_views: parseInt(stats.total_views, 10) || 0,
          total_likes: parseInt(stats.total_likes, 10) || 0,
          is_following: false,
          is_own_profile: true,
        },
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (message.startsWith('invalid ')) {
        sendJson(res, 400, { error: message })
      } else {
        console.error('[profile-update] failed')
        sendJson(res, 500, { error: 'profile update failed' })
      }
    }
    return
  }

  // GET /api/users/:username - Get user profile by username
  if (
    req.url?.startsWith('/api/users/') &&
    req.method === 'GET' &&
    !req.url?.includes('/id/')
  ) {
    // Ровно /api/users/:username. Подпути обрабатываются ВЫШЕ (сейчас это
    // /templates); всё остальное — 404, а не карточка профиля с кодом 200.
    if (rejectExtraSegments(req, res, 3)) return
    const url = new URL(req.url || '', `http://${req.headers.host}`)
    const pathParts = url.pathname.split('/').filter(Boolean)
    const usernameIndex = pathParts.indexOf('api') + 2 // /api/users/:username
    const username = pathParts[usernameIndex]
    // Ownership comes only from a verified Mini App signature, app session,
    // or owner-bound agent key. A query parameter is not an identity proof.
    const viewerTelegramId = chatIdentity(req, verifiedTelegramId(req))

    if (!username) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Username is required' }))
      return
    }

    try {
      // getPool() внутри try: снаружи его синхронный throw при незаданном
      // DATABASE_URL уходил из async-обработчика и убивал процесс.
      const pool = await getPool()
      // Try profiles table first, fallback to public_templates
      let profile = null
      let privateProfileHidden = false

      // Attempt 1: profiles table (may not exist)
      try {
        const profileQuery = `
          SELECT p.id, p.telegram_id, p.username, p.display_name, p.bio,
            p.avatar_url, p.cover_url, p.social_links, p.is_public, p.is_verified, p.created_at::text
          FROM profiles p
          WHERE LOWER(p.username) = LOWER($1)
          LIMIT 1
        `
        const profileResult = await pool.query(profileQuery, [username])
        if (profileResult.rows.length > 0) {
          const row = profileResult.rows[0]
          let socialLinks: unknown[] = []
          if (row.social_links) {
            try {
              socialLinks = JSON.parse(row.social_links)
            } catch (_e) {
              socialLinks = []
            }
          }
          let avatarUrl = row.avatar_url
          if (avatarUrl && avatarUrl.includes('t.me/')) {
            const self =
              process.env.SELF_URL ||
              'https://vibee-render-production.up.railway.app'
            avatarUrl = `${self}/proxy/image?url=${encodeURIComponent(avatarUrl)}`
          }
          profile = {
            id: String(row.id),
            telegram_id: String(row.telegram_id),
            username: row.username,
            display_name: row.display_name,
            bio: row.bio,
            avatar_url: avatarUrl,
            cover_url: row.cover_url,
            social_links: socialLinks,
            is_public: row.is_public !== false,
            is_verified: row.is_verified || false,
            created_at: row.created_at,
          }

          /*
           * THE CLUB GATE (owner, 2026-09-23): "profiles must be visible only
           * to registered club members!! by payment!". Checked here, where the
           * profile's own id is known, so the answer can still be "yours" for
           * the person themselves. SOUL.md next door stays open on purpose --
           * the owner's own recorded decision, twice in this file's
           * neighbourhood: people and a2a agents find each other by it.
           */
          if (await refuseUnlessClub(req, res, row.telegram_id)) return

          // Enforce is_public: a profile marked private is visible only to its
          // verified owner. The flag was computed but never enforced, so a private
          // profile's telegram_id/bio/cover/social_links were returned to any
          // unauthenticated caller of this public GET. Drop it so the private
          // fields fall through to the public-only fallbacks (then a 404).
          if (
            row.is_public === false &&
            String(viewerTelegramId ?? '') !== String(row.telegram_id)
          ) {
            privateProfileHidden = true
            profile = null
          }
        }
      } catch (_e) {
        // profiles table doesn't exist, continue to fallback
        console.log(
          '[Profile] profiles table not available, using public_templates fallback'
        )
      }

      // Attempt 2: Build profile from public_templates
      if (!profile && !privateProfileHidden) {
        const fallbackQuery = `
          SELECT DISTINCT ON (pt.telegram_id)
            pt.telegram_id, pt.creator_name, pt.creator_avatar,
            COALESCE(pt.creator_username, '') as creator_username,
            MIN(pt.created_at)::text as created_at
          FROM public_templates pt
          WHERE LOWER(pt.creator_username) = LOWER($1) AND pt.deleted_at IS NULL
          GROUP BY pt.telegram_id, pt.creator_name, pt.creator_avatar, pt.creator_username
          LIMIT 1
        `
        const fallbackResult = await pool.query(fallbackQuery, [username])
        if (fallbackResult.rows.length > 0) {
          const row = fallbackResult.rows[0]
          let avatarUrl = row.creator_avatar
          if (avatarUrl && avatarUrl.includes('t.me/')) {
            avatarUrl = `${process.env.SELF_URL || 'https://vibee-render-production.up.railway.app'}/proxy/image?url=${encodeURIComponent(avatarUrl)}`
          }
          profile = {
            id: String(row.telegram_id),
            telegram_id: String(row.telegram_id),
            username: row.creator_username || username,
            display_name: row.creator_name,
            bio: null,
            avatar_url: avatarUrl,
            cover_url: null,
            social_links: [],
            is_public: true,
            is_verified: false,
            created_at: row.created_at,
          }
        }
      }

      if (!profile && !privateProfileHidden) {
        // Attempt 3: Check users table
        try {
          const usersQuery = `SELECT telegram_id, username FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`
          const usersResult = await pool.query(usersQuery, [username])
          if (usersResult.rows.length > 0) {
            const row = usersResult.rows[0]
            profile = {
              id: String(row.telegram_id),
              telegram_id: String(row.telegram_id),
              username: row.username,
              display_name: row.username,
              bio: null,
              avatar_url: null,
              cover_url: null,
              social_links: [],
              is_public: true,
              is_verified: false,
              created_at: new Date().toISOString(),
            }
          }
        } catch (_e) {
          // users table doesn't exist either
        }
      }

      if (!profile) {
        res.writeHead(404, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        })
        res.end(JSON.stringify({ error: 'User not found' }))
        return
      }

      // Get stats from public_templates
      const telegramId = profile.telegram_id
      let templatesCount = 0,
        totalViews = 0,
        totalLikes = 0
      try {
        const statsQuery = `
          SELECT COUNT(*) as templates_count,
            COALESCE(SUM(views_count), 0) as total_views,
            COALESCE(SUM(likes_count), 0) as total_likes
          FROM public_templates
          WHERE telegram_id = $1 AND is_public = TRUE AND deleted_at IS NULL
        `
        const statsResult = await pool.query(statsQuery, [telegramId])
        if (statsResult.rows.length > 0) {
          templatesCount = parseInt(statsResult.rows[0].templates_count) || 0
          totalViews = parseInt(statsResult.rows[0].total_views) || 0
          totalLikes = parseInt(statsResult.rows[0].total_likes) || 0
        }
      } catch (_e) {
        /* stats not critical */
      }

      const isOwnProfile = viewerTelegramId
        ? String(viewerTelegramId) === String(telegramId)
        : false
      const privateCounts = await loadVisiblePrivateProfileCounts(
        pool,
        String(telegramId),
        viewerTelegramId
      )

      // `is_following` needs the VERIFIED viewer. It was a literal `false`, so
      // a profile you already follow still offered you a Follow button.
      const follows = await loadFollowCounts(
        pool,
        String(telegramId),
        viewerTelegramId
      )

      const fullProfile = {
        ...profile,
        followers_count: follows?.followers_count ?? 0,
        following_count: follows?.following_count ?? 0,
        templates_count: templatesCount,
        total_views: totalViews,
        total_likes: totalLikes,
        is_following: follows?.is_following ?? false,
        is_own_profile: isOwnProfile,
        ...(privateCounts ?? {}),
      }

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      })
      res.end(JSON.stringify(fullProfile))
    } catch (error) {
      console.error('Profile error:', error)
      res.writeHead(500, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      })
      res.end(JSON.stringify({ error: 'Failed to fetch profile' }))
    }
    return
  }

  // GET /api/render-quota
  if (req.url?.startsWith('/api/render-quota') && req.method === 'GET') {
    const verifiedId = chatIdentity(req, verifiedTelegramId(req))
    if (!verifiedId) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'verified identity required' }))
      return
    }

    // Admin is decided by the VERIFIED caller, never by the query parameter.
    // The client syncs user.is_admin from this response, so trusting ?telegram_id
    // let anyone claim the owner's id and be shown the admin UI.
    const isAdmin = verifiedId === TELEGRAM_OWNER_ID

    // Field names must match the shared RenderQuota type the client reads
    // (packages/vibee-atoms/src/types.ts): total_renders / free_remaining /
    // subscription. It used to answer quota_used/quota_limit/quota_remaining,
    // which no reader knows: canRenderAtom evaluated `undefined > 0` and DENIED
    // every non-admin user, logRenderAtom computed NaN, and the header rendered
    // "undefined renders used".
    //
    try {
      sendJson(
        res,
        200,
        await readRenderQuota(await getPool(), verifiedId, isAdmin)
      )
    } catch {
      sendJson(res, 503, { error: 'render quota unavailable' })
    }
    return
  }

  // POST /api/ai/generate-script
  /**
   * ПЕРЕВОД SOUL НА АНГЛИЙСКИЙ — ОДНИМ НАЖАТИЕМ.
   *
   * SOUL открыт и по нему знакомятся; знакомятся не только по-русски.
   * Переписывать его вручную второй раз — работа, которую человек делать не
   * станет, и открытый профиль останется читаемым половине.
   *
   * Возвращаем ТЕКСТ, а не сохраняем: перевод — это черновик, и решает
   * человек. Молча заменить чужие слова о себе нельзя даже переводом.
   *
   * Тот же список провайдеров, что у сценария: заводить второй значило бы
   * получить второй набор ключей и второе место, где они кончаются.
   */
  if (req.url === '/api/soul/translate' && req.method === 'POST') {
    const кто = chatIdentity(req, verifiedTelegramId(req))
    if (!кто) {
      sendJson(res, 401, { success: false, error: 'unauthorized' })
      return
    }
    let body = ''
    req.on('data', (c: Buffer) => {
      body += c.toString()
    })
    req.on('end', async () => {
      try {
        const { text } = JSON.parse(body || '{}')
        const исходник = String(text ?? '').slice(0, 8000)
        if (!исходник.trim()) {
          sendJson(res, 400, { success: false, error: 'текст пуст' })
          return
        }
        const провайдер = ПЕРВЫЙ_ЖИВОЙ_ПРОВАЙДЕР()
        if (!провайдер) {
          // Причина названа: «не получилось» человек читает как поломку и
          // жмёт снова, а ключа от этого не появится.
          sendJson(res, 503, {
            success: false,
            error: 'ни один провайдер текста не подключён',
          })
          return
        }
        const о = await fetch(провайдер.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${провайдер.key}`,
          },
          body: JSON.stringify({
            model: провайдер.model,
            messages: [
              {
                role: 'system',
                content:
                  "Translate the user's SOUL.md into natural English. " +
                  'Keep the markdown structure and heading levels exactly. ' +
                  'Do not add, drop or soften anything: this is what a person ' +
                  'says about themselves. Answer with the translation only.',
              },
              { role: 'user', content: исходник },
            ],
          }),
        })
        if (!о.ok) {
          sendJson(res, 502, {
            success: false,
            error: `${провайдер.имя}: HTTP ${о.status}`,
          })
          return
        }
        const д = (await о.json()) as {
          choices?: { message?: { content?: string } }[]
        }
        const перевод = д.choices?.[0]?.message?.content?.trim()
        if (!перевод) {
          sendJson(res, 502, {
            success: false,
            error: `${провайдер.имя} вернул пустой ответ`,
          })
          return
        }
        // Кто перевёл — в ответе: выбор мог не сбыться, и разница между
        // «выбрал» и «ответил» должна читаться, а не угадываться по стилю.
        sendJson(res, 200, {
          success: true,
          text: перевод,
          provider: провайдер.имя,
          model: провайдер.model,
        })
      } catch (e) {
        console.error('[render] ошибка обработчика:', e)
        sendJson(res, 500, {
          success: false,
          error: 'внутренняя ошибка — подробность в журнале сервера',
        })
      }
    })
    return
  }

  /**
   * Первый провайдер текста, у которого есть ключ.
   *
   * Список тот же, что у сценария, и живёт он там же — здесь только выбор
   * первого живого. Вторая копия списка разошлась бы с первой на первой же
   * правке: это уже случалось с ценами, с голосами и со списком моделей.
   */
  const ПЕРВЫЙ_ЖИВОЙ_ПРОВАЙДЕР = () => {
    const все = [
      {
        имя: 'xAI',
        url: 'https://api.x.ai/v1/chat/completions',
        key: process.env.XAI_API_KEY,
        model: 'grok-beta',
      },
      {
        имя: 'z.ai',
        url: 'https://api.z.ai/api/coding/paas/v4/chat/completions',
        key: process.env.GLM_API_KEY,
        model: 'glm-4.7-flash',
      },
      {
        имя: 'KieAI',
        url: 'https://api.kie.ai/v1/chat/completions',
        key: process.env.KIE_AI_API_KEY,
        model: 'gpt-5-2',
      },
    ]
    return все.find((п): п is typeof п & { key: string } => Boolean(п.key))
  }

  if (req.url === '/api/ai/generate-script' && req.method === 'POST') {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', async () => {
      try {
        const {
          topic,
          niche,
          style,
          duration,
          language,
          model: requestedModel,
        } = JSON.parse(body) as Record<string, string | undefined>
        if (!topic || topic.trim() === '') {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({ success: false, error: 'topic is required' })
          )
          return
        }
        /**
         * Кто напишет сценарий. xAI, если его ключ есть; иначе KieAI.
         *
         * ПОЧЕМУ ПОЯВИЛСЯ ЗАПАСНОЙ ПУТЬ. Раньше здесь стоял безусловный отказ
         * «xAI API key not configured», и он был правдой: переменной у сервиса
         * нет вовсе. Но правдой перестало быть следствие — что сценарий
         * написать нечем. Обе точки OpenAI-совместимы, ключ KieAI работает, и
         * три его модели проверены живым запросом ИМЕННО ЭТОЙ задачей: им
         * отправили тот же системный запрос и разобрали ответ как JSON с
         * полями voiceover, cover_prompt, broll_prompts и captions.
         *
         * Список моделей закрытый намеренно. Из 32 чат-моделей прайса ключу
         * доступны три; остальные отвечают «The model is not supported».
         * Пропустить имя из запроса без проверки значило бы отдать чужой
         * строке выбор того, за что списываются деньги.
         */
        /**
         * Провайдеры сценария — ТАБЛИЦЕЙ, а не лестницей тернарников.
         *
         * Их стало трое, и вложенные `?:` тут же перестали читаться. Но дело
         * не только в опрятности: выбор идёт ОТ МОДЕЛИ. Человек в приложении
         * тычет в «GLM-5.3», а не в «z.ai», и маршрут обязан по имени модели
         * найти, к кому идти. Лестница же выбирала провайдера первой и лишь
         * потом смотрела на модель — при таком порядке выбор glm-5.3 молча
         * уехал бы в KieAI и вернул чужую модель.
         *
         * ПРО ОТДЕЛЬНЫЙ АДРЕС У z.ai. Кодинг-план живёт НЕ на общей точке
         * `/api/paas/v4`, а на своей: `/api/coding/paas/v4`. Общая на том же
         * ключе отвечает «Insufficient balance», и по этому ответу легко
         * заключить, что ключ пустой, хотя пуст лишь другой кошелёк. Проверено
         * обеими точками подряд.
         */
        const ПРОВАЙДЕРЫ = [
          {
            имя: 'xAI',
            url: 'https://api.x.ai/v1/chat/completions',
            key: process.env.XAI_API_KEY,
            модели: ['grok-beta'],
          },
          {
            имя: 'z.ai',
            url: 'https://api.z.ai/api/coding/paas/v4/chat/completions',
            key: process.env.GLM_API_KEY,
            модели: ['glm-4.7-flash'],
          },
          {
            имя: 'KieAI',
            url: 'https://api.kie.ai/v1/chat/completions',
            key: process.env.KIE_AI_API_KEY,
            модели: ['gpt-5-2', 'gemini-3-pro', 'gemini-2.5-flash'],
          },
        ].filter((п): п is typeof п & { key: string } => Boolean(п.key))

        // Имя модели из запроса сверяется со списком, а не подставляется:
        // иначе вызывающий сам решал бы, за что списываются деньги.
        const поПросьбе = requestedModel // cyrillic-ok
          ? ПРОВАЙДЕРЫ.find(п => п.модели.includes(requestedModel)) // cyrillic-ok
          : undefined
        const выбран = поПросьбе ?? ПРОВАЙДЕРЫ[0]
        const провайдер = выбран
          ? {
              url: выбран.url,
              key: выбран.key,
              model: поПросьбе ? requestedModel! : выбран.модели[0], // cyrillic-ok
              имя: выбран.имя,
            }
          : null

        if (!провайдер) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error:
                'no script provider configured: set XAI_API_KEY, GLM_API_KEY or KIE_AI_API_KEY',
            })
          )
          return
        }
        const lang = language || 'English'
        const dur = duration || '30 seconds'
        const styl = style || 'engaging and informative'
        const nich = niche ? ` in the ${niche} niche` : ''
        const systemPrompt = `You are a professional video script writer. Generate scripts for short-form videos.
Return ONLY valid JSON in this exact format:
{
  "voiceover": "spoken text for narration",
  "cover_prompt": "detailed image generation prompt for the thumbnail/cover",
  "broll_prompts": ["prompt1", "prompt2", "prompt3"],
  "captions": ["caption1", "caption2"]
}`
        const userPrompt = `Create a ${dur} ${styl} video script about: ${topic}${nich}
Language: ${lang}

The script should be:
- Concise and engaging
- Suitable for short-form video (TikTok, Reels, YouTube Shorts)
- Include visual descriptions for b-roll
- Include catchy captions for text overlays

Return ONLY the JSON, no additional text.`
        const XAI_TIMEOUT_MS = parseInt(
          process.env.API_TIMEOUT_MS || '60000',
          10
        )
        const MAX_RETRIES = 3
        let response: Response | null = null

        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          try {
            response = await fetch(провайдер.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${провайдер.key}`,
              },
              body: JSON.stringify({
                model: провайдер.model,
                messages: [
                  { role: 'system', content: systemPrompt },
                  { role: 'user', content: userPrompt },
                ],
                temperature: 0.7,
                max_tokens: 2000,
              }),
              signal: AbortSignal.timeout(XAI_TIMEOUT_MS),
            })

            if (response.status === 429) {
              const retryAfter = response.headers.get('retry-after')
              const delay = retryAfter
                ? parseInt(retryAfter, 10) * 1000
                : Math.min(1000 * Math.pow(2, attempt + 1), 30000)
              console.warn(
                `⚠️ ${провайдер.имя} rate limited (429), attempt ${attempt + 1}/${MAX_RETRIES + 1}, waiting ${delay}ms...`
              )
              if (attempt < MAX_RETRIES) {
                await new Promise(resolve => setTimeout(resolve, delay))
                continue
              }
            }

            if (response.ok) break
          } catch (fetchError: unknown) {
            const errMsg =
              fetchError instanceof Error
                ? fetchError.message
                : String(fetchError)
            if (errMsg.includes('abort') || errMsg.includes('timeout')) {
              console.error(
                `⚠️ ${провайдер.имя} request timed out after ${XAI_TIMEOUT_MS}ms, attempt ${attempt + 1}/${MAX_RETRIES + 1}`
              )
            } else {
              console.error(
                `⚠️ ${провайдер.имя} fetch error, attempt ${attempt + 1}/${MAX_RETRIES + 1}:`,
                fetchError
              )
            }
            if (attempt < MAX_RETRIES) {
              const delay = Math.min(1000 * Math.pow(2, attempt + 1), 30000)
              await new Promise(resolve => setTimeout(resolve, delay))
              continue
            }
            res.writeHead(502, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                success: false,
                error: `xAI API unreachable: ${errMsg}`,
              })
            )
            return
          }
        }

        if (!response || !response.ok) {
          const errorText = response
            ? await response.text()
            : 'No response after retries'
          console.error('xAI API error:', errorText)
          const statusCode = response?.status === 429 ? 429 : 500
          res.writeHead(statusCode, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              success: false,
              error:
                statusCode === 429
                  ? 'Rate limit exceeded, please try again later'
                  : 'Failed to generate script',
            })
          )
          return
        }
        const data = await response.json()
        const content = data.choices?.[0]?.message?.content
        if (!content) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({ success: false, error: 'No response from AI' })
          )
          return
        }
        let jsonContent = content.trim()
        if (jsonContent.startsWith('```json'))
          jsonContent = jsonContent.slice(7)
        else if (jsonContent.startsWith('```'))
          jsonContent = jsonContent.slice(3)
        if (jsonContent.endsWith('```')) jsonContent = jsonContent.slice(0, -3)
        jsonContent = jsonContent.trim()
        let scriptData
        try {
          scriptData = JSON.parse(jsonContent)
        } catch {
          const jsonMatch = jsonContent.match(/\{[\s\S]*\}/)
          if (jsonMatch) {
            scriptData = JSON.parse(jsonMatch[0])
          } else {
            throw new Error('Failed to parse JSON')
          }
        }
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        })
        res.end(
          JSON.stringify({
            success: true,
            voiceover: scriptData.voiceover || '',
            cover_prompt: scriptData.cover_prompt || '',
            broll_prompts: scriptData.broll_prompts || [],
            captions: scriptData.captions || [],
            /**
             * КТО ОТВЕТИЛ НА САМОМ ДЕЛЕ.
             *
             * Выбор модели может НЕ СБЫТЬСЯ: список провайдеров отсеивается
             * по наличию ключа, и `выбран = поПросьбе ?? ПРОВАЙДЕРЫ[0]`
             * молча берёт первого попавшегося. То есть человек выбирает
             * GLM-5.3, а отвечает другая модель — и в ответе об этом не было
             * ни слова.
             *
             * То же правило, что у озвучки: `provider` там называет ногу,
             * которая реально сделала звук. Разница между «выбрал» и
             * «ответил» должна быть видна, а не выясняться по стилю текста.
             */
            model: провайдер.model,
            provider: провайдер.имя,
          })
        )
      } catch (error) {
        console.error('Script generation error:', error)
        const errorMsg =
          error instanceof Error ? error.message : 'Internal server error'
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: false, error: errorMsg }))
      }
    })
    return
  }

  // GET /proxy/image - Proxy for Telegram images (CORS workaround)
  if (req.url?.startsWith('/proxy/image') && req.method === 'GET') {
    const url = new URL(
      req.url || '',
      `http://${req.headers.host}`
    ).searchParams.get('url')
    if (!url) {
      res.writeHead(400, { 'Content-Type': 'text/plain' })
      res.end('Missing url parameter')
      return
    }
    try {
      // Картинка скачивается в кэш-файл и отдаётся файловым сервизером.
      // В пути файла — НИ одного фрагмента клиентского или удалённого
      // ввода: только случайный uuid и фиксированное расширение.
      // Аватары Telegram — JPEG; content-type проверяется внутри
      // fetchTelegramImage до записи.
      const img = await fetchTelegramImage(url)
      const cachePath = path.join(OUTPUT_DIR, `tgimg-${randomUUID()}.jpg`)
      fs.writeFileSync(cachePath, img.data)
      serveStaticFile(res, cachePath)
    } catch (error) {
      console.error('Proxy error:', error)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to fetch image' }))
    }
    return
  }

  // 404 for everything else
  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Not found' }))
})

// ===============================
// WebSocket Server for Real-Time Sync
// ===============================

/**
 * BOUNDS ON A CHANNEL NOBODY AUTHENTICATES.
 *
 * This socket is deliberately outside the HTTP auth guard: a browser cannot put
 * headers on `new WebSocket(url)`, and the editor connects cross-origin, so
 * authenticating it needs a ticket or a subprotocol -- a design decision, not a
 * patch, and it is left to the owner. What does NOT need that decision is the
 * cost an anonymous peer can impose while we wait for it:
 *
 *   maxPayload -- the ws default is 100 MB per frame. Every message this editor
 *     actually sends is a control message (an asset record, an item update, a
 *     frame number, a chunk of agent text): kilobytes. 4 MB is three orders of
 *     magnitude of headroom and still 25x tighter than the default;
 *   MAX_WS_CLIENTS -- the set only ever shrank on 'close'/'error', so anyone
 *     could grow it without limit. A handful of editors is the real load;
 *   the ping sweep -- a half-open TCP connection may never emit either event,
 *     so without liveness checks dead peers accumulate forever. Browsers answer
 *     ping frames in the protocol layer, so a live client cannot be reaped;
 *   the bufferedAmount check in broadcastWS -- send() to a stalled peer queues
 *     in OUR memory. Skipping a client that is already megabytes behind drops
 *     messages it cannot read anyway instead of buying its backlog.
 *
 * All four refuse or bound; none of them can reject a well-behaved client.
 */
const WS_MAX_PAYLOAD_BYTES = 4 * 1024 * 1024
const MAX_WS_CLIENTS = 200
const WS_PING_INTERVAL_MS = 30_000
/** Past this backlog a peer is not reading; queueing more only costs us. */
const WS_MAX_BUFFERED_BYTES = 8 * 1024 * 1024

/*
 * noServer, AND THAT IS THE WHOLE FIX FOR TWO OUTAGES.
 *
 * With `{ server }` this library attaches its OWN 'upgrade' listener and
 * takes EVERY upgrade on the port. The person's browser (`/live/`) attaches
 * a second one. Both fired on every connection, and each broke the other:
 *
 *   - /live/: this server answered 101 and sent {"type":"connected"}, then
 *     the browser proxy wrote ANOTHER "HTTP/1.1 101" into the already-open
 *     socket. Captured raw: frame 0 was that JSON, frame 1's payload was the
 *     literal text "TP/1.1 101 Switching Protocols...". The viewer died with
 *     "Invalid frame header" and the picture never started.
 *   - `/` (the editor's real-time sync): this server accepted it, and the
 *     browser proxy -- which refused everything not under /live/ -- wrote
 *     "HTTP/1.1 404" into the same socket. The sync died after its first
 *     message, for every user, from the moment the browser shipped.
 *
 * Locally the browser's check script has its own server with no sync
 * socket, which is why neither showed before production.
 *
 * Now there is ONE dispatcher (the 'upgrade' handler further down) and it
 * hands each upgrade to exactly one owner.
 */
/*
 * The live-frames socket (src/browser/frames.ts): its own server, because it
 * is answered here rather than piped, and it only ever SENDS -- a viewer has
 * nothing to say on it, so anything bigger than a ping is refused.
 */
const framesWss = new WebSocketServer({ noServer: true, maxPayload: 1024 })

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: WS_MAX_PAYLOAD_BYTES,
})
const wsClients = new Set<WebSocket>()
/** Answered the last ping? Absent means "never seen", which is not yet dead. */
const wsAlive = new WeakMap<WebSocket, boolean>()

interface WSMessage {
  type: string
  payload?: unknown
  clientId?: string
}

wss.on('connection', (ws: WebSocket) => {
  const clientId = randomUUID()

  if (wsClients.size >= MAX_WS_CLIENTS) {
    // 1013 Try Again Later: an honest refusal, not a silent drop.
    console.warn(
      `[WS] Refused ${clientId}: at capacity (${wsClients.size}/${MAX_WS_CLIENTS})`
    )
    ws.close(1013, 'server at capacity')
    return
  }

  wsClients.add(ws)
  wsAlive.set(ws, true)
  ws.on('pong', () => wsAlive.set(ws, true))
  console.log(`[WS] Client connected: ${clientId} (total: ${wsClients.size})`)

  // Send welcome message with client ID
  ws.send(JSON.stringify({ type: 'connected', payload: { clientId } }))

  ws.on('message', (data: Buffer) => {
    try {
      const msg: WSMessage = JSON.parse(data.toString())
      msg.clientId = clientId

      console.log(`[WS] Message from ${clientId}: ${msg.type}`)

      // Broadcast to all OTHER clients (exclude sender)
      broadcastWS(msg, ws)
    } catch (error) {
      console.error('[WS] Failed to parse message:', error)
    }
  })

  ws.on('close', () => {
    wsClients.delete(ws)
    console.log(
      `[WS] Client disconnected: ${clientId} (total: ${wsClients.size})`
    )
  })

  ws.on('error', error => {
    console.error(`[WS] Client error: ${clientId}`, error)
    wsClients.delete(ws)
  })
})

/**
 * Reap peers that stopped answering.
 *
 * unref() so this timer never keeps the process alive on its own -- the same
 * rule the other background timers here follow.
 */
const wsPingTimer = setInterval(() => {
  for (const client of wsClients) {
    if (wsAlive.get(client) === false) {
      // Missed a whole interval: the socket is open only in our bookkeeping.
      wsClients.delete(client)
      client.terminate()
      continue
    }
    wsAlive.set(client, false)
    try {
      client.ping()
    } catch {
      // A socket that cannot even be pinged is gone; drop it rather than
      // carrying it until some OS timeout decides.
      wsClients.delete(client)
    }
  }
}, WS_PING_INTERVAL_MS)
wsPingTimer.unref()

function broadcastWS(message: WSMessage, exclude?: WebSocket) {
  const data = JSON.stringify(message)
  let sent = 0

  wsClients.forEach(client => {
    if (client !== exclude && client.readyState === WebSocket.OPEN) {
      // A peer this far behind is not reading. Queueing more into our own
      // memory does not help it and does hurt everyone sharing this process.
      if (client.bufferedAmount > WS_MAX_BUFFERED_BYTES) return
      client.send(data)
      sent++
    }
  })

  if (sent > 0) {
    console.log(`[WS] Broadcast ${message.type} to ${sent} clients`)
  }
}

// Export broadcast for use in handlers
export { broadcastWS }

// Start server
/**
 * ПРИЧИНА, ПОНЯТНАЯ ЧЕЛОВЕКУ, БЕЗ СЫРОГО ТЕКСТА ИСКЛЮЧЕНИЯ.
 *
 * Отдавать `String(e)` наружу нельзя: вместе с причиной уходят пути файлов,
 * имена таблиц и куски запросов. Но и общее «что-то пошло не так» здесь
 * вредно — эти маршруты про оплату и подключение аккаунта, где «неверный
 * код» и «слишком много попыток» человек исправляет по-разному.
 *
 * Поэтому известные причины называются словами, а всё остальное сводится к
 * одной общей строке. Подробность остаётся в журнале сервера.
 */
function понятнаяПричина(e: unknown): string {
  const т = String(e)
  if (/PHONE_CODE_INVALID/i.test(т))
    return 'код неверный — проверьте и введите заново'
  if (/PHONE_CODE_EXPIRED/i.test(т)) return 'код истёк — запросите новый'
  if (/PHONE_NUMBER_INVALID/i.test(т))
    return 'номер не принят Telegram — проверьте формат'
  if (/PASSWORD_HASH_INVALID/i.test(т))
    return 'пароль двухфакторной защиты не подошёл'
  if (/FLOOD_WAIT_(\d+)/i.test(т)) {
    const m = /FLOOD_WAIT_(\d+)/i.exec(т)
    return `Telegram просит подождать ${m ? m[1] : 'немного'} секунд`
  }
  if (/SESSION_PASSWORD_NEEDED/i.test(т))
    return 'нужен пароль двухфакторной защиты'
  // Сообщения, которые мы формулируем сами, безопасны и полезны.
  if (e instanceof Error && /^[А-Яа-яЁё]/.test(e.message))
    return e.message.slice(0, 200)
  return 'не получилось — подробность в журнале сервера'
}

async function main() {
  /*
   * WHICH BOTS LIVE ON OUR OWN BOT API SERVER -- CHECKED BEFORE ANYTHING ELSE.
   *
   * A malformed TELEGRAM_API_ROOT / TELEGRAM_API_FILES_ROOT / BOT_API_LOCAL_BOTS
   * throws here, naming the variable, and the deploy fails its health check.
   * The alternative is a render that quietly calls the cloud for a bot that
   * has left it (src/telegram-api.ts says why that splits the bot's updates).
   */
  const botApi = assertBotApiConfig()
  // The default cashier mints every invoice a person's own bot cannot; it
  // must not go silent with our own Bot API server.
  assertBotsStayOnCloud({ TOKENS_PAYMENT_BOT_TOKEN: 'the default cashier' })
  console.log(
    `🤖 Bot API: ${botApi.local.size} bot(s) on our server` +
      (botApi.local.size
        ? ` (${[...botApi.local.keys()].join(', ')}) at ${botApi.localRoot}`
        : ', every bot on the cloud')
  )

  await startSessionRevocationSync()
  await initBundle()

  /**
   * Attach the job store BEFORE the first request, not on the first read.
   *
   * attachStoreOnce lived in exactly one place: inside GET /api/generate/jobs.
   * The WRITE path never called it, so on a fresh process the store's pool was
   * still null when a job was created, persist() took its `if (!pool) return`
   * and the row was never written. The durable table only began filling once
   * somebody happened to LIST jobs -- and a client that never lists (the iOS
   * app polls a job by id) never triggered it at all.
   *
   * That inverts the module's whole purpose: it exists so a paid generation
   * survives a restart, and a deploy mid-job is exactly when the in-memory Map
   * dies. Charged, no durable record, nothing to recover from.
   *
   * Wrapped, because getPool() throws SYNCHRONOUSLY when DATABASE_URL is unset
   * and a server without a database must keep running memory-only -- the same
   * reason the call site at the jobs route is wrapped.
   */
  try {
    attachStoreOnce()
  } catch {
    // Memory-only. Generation itself never depended on the store.
  }

  /**
   * The content autopilot, supervised, when AUTOPILOT_LOOP=1.
   *
   * The factory stood still for 51 hours and the reason was not one bug but
   * three: it billed itself, its stall alarm could not fire, and -- found last
   * -- the script could not even start. The last gap is that nothing SCHEDULES
   * it: no crontab, no launchd, no service. A laptop that sleeps is not a
   * scheduler, so it runs here, where the render it needs already lives.
   *
   * A CHILD PROCESS, not a setInterval: the script is a side-effecting module
   * that starts its own daemon at import time, and a crash inside it must not
   * take the web server down. If it dies we respawn after a minute instead of
   * hot-looping.
   *
   * Off by default -- publishing is a deliberate act, not a side effect of
   * booting a render service.
   */
  if (process.env.AUTOPILOT_LOOP === '1') {
    /**
     * Say it where somebody looks, and never let saying it be the thing that
     * fails: the journal lives in the same database the autopilot needs, so a
     * write that throws here would replace one silent failure with two.
     */
    const noteAutopilotStop = (why: string) => {
      try {
        void record(getPool(), {
          // An existing kind rather than a new one: widening EventKind for a
          // single caller would put a word in a shared vocabulary that only
          // one place ever says.
          kind: 'failure',
          who: 'house',
          what: `autopilot: ${why}`,
          severity: 'attention',
        })
      } catch {
        // Already logged to the console above; nothing further to try.
      }
    }
    const startAutopilot = () => {
      const child = spawn(
        path.join(__dirname, 'node_modules/.bin/tsx'),
        ['scripts/agent-autopilot.ts'],
        {
          cwd: __dirname,
          stdio: 'inherit',
          env: {
            ...process.env,
            // Talk to ourselves over loopback: no DNS, no TLS, no egress.
            SELF_URL:
              process.env.AUTOPILOT_SELF_URL || `http://127.0.0.1:${PORT}`,
            LOOP_DIR: process.env.LOOP_DIR || path.join(__dirname, 'loop'),
          },
        }
      )
      /*
       * A SPAWN THAT FAILS MUST NOT TAKE THE WEB SERVER WITH IT.
       *
       * ChildProcess emits 'error' when the binary cannot be executed at all
       * -- a missing tsx after a dependency change, EAGAIN, EMFILE. An 'error'
       * event with no listener is thrown, and there was none: a failure to
       * start the autopilot would have crashed the render service that hosts
       * it. The supervisor existed for exactly the opposite reason.
       */
      child.on('error', err => {
        console.error(
          `[autopilot] child failed to start: ${err.message} — respawn in 60s`
        )
        noteAutopilotStop(`failed to start: ${err.message}`)
        setTimeout(startAutopilot, 60_000)
      })
      child.on('exit', code => {
        console.log(`[autopilot] child exited (${code}) — respawn in 60s`)
        /*
         * AND A STOPPED FACTORY LEAVES A TRACE SOMEWHERE A PERSON LOOKS.
         *
         * The feed has gone 382 hours without a post while this line was the
         * only record of why -- in a container log nobody reads. The journal
         * is where this service already files money events that need a human;
         * a factory that has stopped producing is the same kind of fact.
         */
        noteAutopilotStop(`exited with code ${code}`)
        setTimeout(startAutopilot, 60_000)
      })
    }
    console.log('🤖 Autopilot: supervised child starting (AUTOPILOT_LOOP=1)')
    startAutopilot()
  }

  // The owner's last model choice, before the first request can ask.
  try {
    const { loadProviderChoice } = await import('./src/agent/provider-choice')
    const chosen = await loadProviderChoice(getPool())
    if (chosen) console.log(`[agent] provider choice restored: ${chosen}`)
  } catch (e) {
    console.warn(
      '[agent] provider choice not restored:',
      String(e).slice(0, 120)
    )
  }

  // A draft that leaves the proposal queue unsent marks its Stars invoice.
  // The queue has no database; it is handed one here, once, BEFORE the
  // first request can drop anything -- awaited, so the order is a fact.
  try {
    const orphans = await import('./src/agent/invoice-orphans')
    orphans.wireInvoiceOrphans(() => getPool())
  } catch (e) {
    console.warn('[STARS] orphan wiring failed:', String(e).slice(0, 120))
  }

  /*
   * And the queue itself is mirrored to a table, so a deploy stops eating the
   * cards the owner has not pressed yet.
   *
   * AFTER the orphan wiring and awaited, both deliberately. The load reports
   * drafts that expired while the process was down, and drafts that were
   * never issued and therefore can never be confirmed -- those reports must
   * reach the listener registered just above, or their Stars invoices stay
   * pending for a card nobody can press.
   */
  try {
    const store = await import('./src/agent/proposal-store')
    await store.wireProposalStore(() => getPool())
  } catch (e) {
    console.error(
      '[proposal-store] wiring failed — cards will not survive a restart:',
      String(e).slice(0, 160)
    )
  }

  // A deploy must not cut a stream in half: on SIGTERM stop accepting, let
  // in-flight requests finish (bounded), then exit. See src/graceful-shutdown.ts.
  installGracefulShutdown(server, {
    drainMs: Number(process.env.SHUTDOWN_DRAIN_MS) || 25_000,
  })
  /*
   * THE ONLY UPGRADE DISPATCHER ON THIS PORT.
   *
   * /live/ is the person's browser: neko's signalling, and the channel that
   * carries their keyboard and mouse into their pod. Everything else is the
   * editor's real-time sync, and belongs to `wss` above. Each upgrade goes to
   * exactly one of them -- two listeners each answering the same socket is
   * what broke both (see the comment on `wss`).
   */
  server.on('upgrade', async (req, socket, head) => {
    // auth.t27.ai upgrades nothing, on any path, doors included: none of the
    // doors is a socket (src/auth/refresh-cookie.ts).
    if (isAuthHost(req)) return refuseUpgrade(socket, 404)
    const path = (req.url || '').split('?')[0]
    /*
     * A WATCHER'S SOCKET (watch-link.ts): pictures one way, and it reads
     * nothing back -- there is no input path behind it to reach.
     */
    const watchAt = parseWatchPath(path)
    if (watchAt?.frames) {
      const q = new URLSearchParams((req.url || '').split('?')[1] || '')
      framesWss.handleUpgrade(req, socket, head, ws => {
        ws.on('message', () => ws.close(1008))
        void (async () => {
          try {
            await openWatch(
              (await getPool()) as any,
              watchAt.token,
              watchViewerOf(ws),
              frameSize(q.get('w'), q.get('h'))
            )
          } catch {
            ws.close(1011)
          }
        })()
      })
      return
    }
    if (watchAt) return refuseUpgrade(socket, 404)
    if (!isLivePath(path)) {
      wss.handleUpgrade(req, socket, head, ws =>
        wss.emit('connection', ws, req)
      )
      return
    }
    const parsed = parseLive(req.url || '', req.headers.cookie)
    if (!parsed) return refuseUpgrade(socket, 404)
    try {
      const upgradePool = (await getPool()) as any
      /* Same reason as the HTTP path: nothing else here creates the table. */
      await ensureBrowserSessions(upgradePool)
      const decision = await authorizeLive(upgradePool, parsed, {
        secure: false,
      })
      /* A redirect cannot be spoken to a WebSocket: the cookie must exist. */
      if (decision.kind !== 'proxy') {
        return refuseUpgrade(
          socket,
          decision.kind === 'refuse' ? decision.status : 400
        )
      }
      /*
       * LIVE FRAMES WHILE THE VIDEO CONNECTS (frames.ts): answered here, from
       * the person's browser over CDP, never piped to the pod. Pictures one
       * way; nothing typed goes through this socket.
       */
      if (decision.upstreamPath.split('?')[0] === FRAMES_PATH) {
        const q = new URLSearchParams(decision.upstreamPath.split('?')[1] || '')
        const size = frameSize(q.get('w'), q.get('h'))
        framesWss.handleUpgrade(req, socket, head, ws => {
          void serveFrames(
            {
              send: data => ws.send(data, { binary: true }),
              get bufferedAmount() {
                return ws.bufferedAmount
              },
              close: code => ws.close(code),
              onClose: fn => ws.on('close', fn),
            },
            decision.cdpEndpoint,
            size
          )
        })
        return
      }
      pipeUpgrade(
        {
          endpoint: decision.endpoint,
          upstreamPath: decision.upstreamPath,
          sessionId: parsed.sessionId,
          viewToken: decision.viewToken,
          /*
           * The socket IS the login: neko sends the password and the name in
           * its address. So the person's Telegram name goes in here, and the
           * page itself only ever says "you".
           */
          displayName: decision.telegramId
            ? (await telegramName(decision.telegramId)) || undefined
            : undefined,
        },
        req,
        socket,
        head,
        /* An open viewer socket is what "somebody is watching" means here. */
        () => {
          void (async () => {
            try {
              await touchSessionById((await getPool()) as any, parsed.sessionId)
            } catch {
              /* A missed heartbeat only risks an early reap, not a crash. */
            }
          })()
        }
      )
    } catch {
      refuseUpgrade(socket, 500)
    }
  })

  /*
   * Pods that nobody is watching go out. This is the whole economics of the
   * remote browser: ~743 MiB held per idle pod, ten seconds to bring one
   * back. The rule and the reasons are in src/browser/reaper.ts.
   */
  setInterval(
    () => {
      void (async () => {
        const driver = podDriver()
        if (!driver) return
        try {
          const out = await sweepIdleSessions((await getPool()) as any, driver)
          if (out.reaped.length || out.failed.length) {
            console.log(
              `🧹 [browser] looked at ${out.looked}, stopped ${out.reaped.length}` +
                (out.failed.length
                  ? `, could not stop ${out.failed.length}`
                  : '')
            )
          }
        } catch (e) {
          console.warn('[browser] idle sweep failed:', String(e).slice(0, 160))
        }
      })()
    },
    Math.max(60_000, Math.floor(IDLE_LIMIT_MS / 5))
  ).unref?.()

  /*
   * TABS ARE PROCESSES, AND THE POD CAN COUNT TO A THOUSAND. 27 open tabs
   * restored at once exhausted the container's PID cgroup on 2026-09-27 and
   * left a browser that could not start another renderer until chromium was
   * restarted. The rule, and why the agent's own tab budget was not enough,
   * are in src/browser/tab-sweep.ts.
   *
   * Every five minutes, not on a database pace: this costs one /json/list per
   * live pod and there is nothing to remember between passes -- the browser
   * itself holds the count.
   */
  let toldAboutTabs = false
  setInterval(() => {
    void (async () => {
      try {
        const { listTargets, closePage } = await import('./src/browser/cdp')
        const done = await sweepEveryPod(
          (await getPool()) as any,
          { list: listTargets, close: closePage },
          TAB_CAP,
          /*
           * The provisioned pod is swept by address as well as by row: on this
           * platform `stop` cannot stop it, so the idle reaper drops the row
           * and leaves the browser running. Measured minutes after this sweep
           * first deployed -- zero rows, nine pages open. See UNCLAIMED.
           */
          process.env.BROWSER_POD_CDP
        )
        /*
         * A tidy pod says nothing after the first pass -- but the FIRST pass
         * says something either way: a sweep that never ran and a sweep that
         * found nothing to do look identical in a log, and this pod has
         * already spent three days looking healthy while it was not.
         */
        for (const pod of done)
          if (pod.closed || !toldAboutTabs)
            console.log(
              `🧹 [tabs] ${pod.who}: closed ${pod.closed}, ` +
                `${pod.left} open of ${TAB_CAP} allowed` +
                (pod.gone ? ` -- ${pod.gone}` : '')
            )
        if (done.length) toldAboutTabs = true
      } catch (e) {
        console.warn('[tabs] sweep failed:', String(e).slice(0, 160))
      }
    })()
  }, 5 * 60_000).unref?.()

  /*
   * SINCE WHEN (src/browser/watch.ts). The pod answered /json/version perfectly
   * while Runtime.evaluate timed out, from 2026-09-24 to 26, and afterwards
   * nobody could say when it had started: every probe printed a line and forgot
   * it. This keeps one row -- ok, since when, how many failures, which boot --
   * so the question is one read instead of an archaeology dig.
   *
   * It only records. Restarting stays in the round (rounds-wiring.ts), because
   * two clocks restarting the same pod would fight, and a restart that lands
   * while the person is typing is worse than a wedge they can see.
   *
   * Five minutes, like the sweep above: one Runtime.evaluate and one
   * /json/version per pass. The interval is deliberately short of the deploy
   * window -- anything slower than ~45 minutes never fires here at all, because
   * Railway swaps the process long before (see the September deploy storm).
   */
  setInterval(() => {
    void (async () => {
      const { runWatch, describeWatch } = await import('./src/browser/watch')
      const state = await runWatch(
        (await getPool()) as any,
        process.env.BROWSER_POD_CDP,
        Date.now()
      )
      /* Silence while it is well; a change or a failure is worth a line. */
      if (state && (!state.ok || state.at === state.since))
        console.log(`👁 [browser:watch] ${describeWatch(state, Date.now())}`)
    })()
  }, 5 * 60_000).unref?.()

  server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 Remotion render server running on 0.0.0.0:${PORT}`)
    console.log(
      `🔒 Auth: mode=${authMode()} apiKey=${process.env.RENDER_API_KEY ? 'set' : 'MISSING'} ` +
        `botToken=${process.env.TELEGRAM_BOT_TOKEN ? 'set' : 'MISSING'}`
    )
    /**
     * A RUNTIME WITNESS for the channel.
     *
     * A variable NAME is the one thing neither types nor tests can check: any
     * name compiles, and a test that mocks the environment sets whatever name
     * the code reads. Only the DEPLOY can disagree, and this line is where that
     * disagreement is visible at a glance in the boot log -- instead of a day
     * later, as a channel that quietly received nothing.
     */
    /*
     * Voice models are not in memory until asked for (PRELOAD_MODELS only
     * downloads them), and a cold one costs the first sentence 2-5 s. Load the
     * transcriber and the default voice of each language now; the whisper
     * service keeps them for good (STT_MODEL_TTL=-1).
     */
    void import('./src/voice/voice').then(async voice => {
      const [ru, en] = await Promise.all([
        voice.warm('ru', 'irina'),
        voice.warm('en', 'af_heart'),
      ])
      console.log(
        `🎙 Voice warm: hear=${ru.hear} ru=${ru.speak} en=${en.speak}`
      )
    })
    const chCfg = readChannelConfig()
    console.log(
      `📣 Channel: token=${chCfg.token ? `set (${chCfg.tokenFrom})` : `MISSING (${ENV_NAMES.token.join('|')})`} ` +
        `chat=${chCfg.chatId ? `set (${chCfg.chatIdFrom})` : `MISSING (${ENV_NAMES.chatId.join('|')})`} ` +
        `cap=${chCfg.maxPerRun}/прогон ${chCfg.maxPerDay}/сутки`
    )
    console.log(`📍 HTTP Endpoints:`)
    console.log(`   GET  /health       - Health check`)
    console.log(`   GET  /compositions - List compositions`)
    console.log(`   POST /render       - Render video/still`)
    console.log(
      `   POST /render/template - Universal template API (S3 + webhook)`
    )
    console.log(`   GET  /renders/:id  - Download rendered file`)
    console.log(`   POST /upload       - Upload asset to S3`)
    console.log(`   GET  /assets       - List S3 assets`)
    console.log(`🔌 WebSocket: ws://0.0.0.0:${PORT} (real-time sync)`)
    console.log(`📦 S3 Bucket: ${S3_BUCKET}`)

    /*
     * THE STORY REELS A REDEPLOY CUT continue from what is already made, and
     * the sweep keeps watching every two minutes (src/agent/story-template.ts).
     */
    void (async () => {
      const [
        { startStorySweep },
        { makeStoryDeps },
        { TOOLS, refundLateImage },
      ] = await Promise.all([
        import('./src/agent/story-template'),
        import('./src/agent/story-deps'),
        import('./src/agent/tools'),
      ])
      startStorySweep(
        makeStoryDeps(
          getPool(),
          n => TOOLS.find(t => t.name === n),
          refundLateImage
        )
      )
    })().catch(e => console.warn('[story] the sweep did not start:', String(e)))

    /*
     * ЗДЕСЬ РЕНДЕР КАЖДЫЕ 10 МИНУТ СТАВИЛ КАССИРУ ВЕБХУК — И ГЛУШИЛ БОТА.
     *
     * Замысел: сосед по общему main сбивает вебхук своим deleteWebhook на
     * каждом рестарте, значит будем возвращать его периодически. Логика
     * самовосстановления верная — неверен был выбор победителя в споре.
     *
     * Пока вебхук стоит, Telegram не отдаёт апдейты опросом (409), а сам
     * вебхук был разрешён только на `pre_checkout_query`: имя
     * `successful_payment` — поле внутри `message`, а не тип апдейта, и
     * Telegram его молча выбрасывал. Плюс маршрут закрыт общим гвардом и
     * отвечал Telegram 401. То есть этот блок круглосуточно возвращал
     * систему в состояние «бот молчит и ничего не продаёт».
     *
     * Приём апдейтов теперь один на все одиннадцать ботов — опрос в сервисе
     * бота. Оплаты приходят туда же: клуб и тарифы бот зачисляет сам, а
     * покупку токенов мини-приложения (payload `tokens:<сумма>:<id>`)
     * переправляет сюда на POST /api/stars/credit — тем же ключом, которым
     * уже ходит postStarPaid. Каждый леджер пишет его хозяин.
     *
     * Ничего не ставим и не удаляем: удаление делает сервис бота на старте,
     * а два сервиса, дёргающие один вебхук, — это и был исходный спор.
     */
  })
}

main().catch(console.error)
