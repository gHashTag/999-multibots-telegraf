import {
  Fragment,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type KeyboardEvent,
} from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useAtom, useAtomValue, useStore } from 'jotai'
import { agentMessagesAtomFor, agentDraftAtomFor } from '@/atoms/agentChat'
import { clientWidgetsAtom } from '@/atoms/clientWidgets'
import { widgetContext } from '@/lib/clientWidgets'
import {
  sendOrQueue,
  agentBusyThreadsAtom,
  agentQueueAtom,
  isAgentBusy,
  removeQueued,
} from '@/lib/agentStream'
import {
  shouldAdoptHistory,
  adoptHistory,
  turnsFromResponse,
  surfaceLabel,
} from '@/lib/agentHistory'
import type {
  AgentAttachment,
  AgentAttachmentKind,
  Message,
} from '@/atoms/agentChat'
import { useLanguage } from '@/hooks/useLanguage'
import { ClientAside } from '@/components/Crm/ClientAside'
import { AutoChip } from '@/components/Crm/AutoChip'
import { QueenPanel } from '@/components/Crm/QueenPanel'
import { useTokenTopUp } from '@/hooks/useTokenTopUp'
import { Header } from '@/components/Header'
import { ChatAssets } from '@/components/Chat/ChatAssets'
import { API_BASE } from '@/config'
import { apiFetch, authHeaders } from '@/lib/apiFetch'
import { uploadToS3 } from '@/lib/s3Upload'
import { toAbsoluteUrl } from '@/lib/mediaUrl'
import { parseCards, cardStates, answerFor } from '@/lib/agentCards'
import { AgentCards } from '@/components/Chat/AgentCards'
import { ChatThreads } from '@/components/Chat/ChatThreads'
import { TeamRow } from '@/components/Chat/TeamRow'
import { SendCardView } from '@/components/Chat/SendCardView'
import { marketplaceAgentById } from '../../../packages/vibee-atoms/src/agent-marketplace'
import { useIsKeeper } from '@/hooks/useIsKeeper'
import { useEarnedAgent } from '@/hooks/useAgentAcceptance'
import { AgentSkillsPanel } from '@/components/Chat/AgentSkillsPanel'
import { MyStoryWidget } from '@/components/Story/MyStoryWidget'
import { AgentTemplates } from '@/components/Chat/AgentTemplates'
import { PromoPanel } from '@/components/Promo/PromoPanel'
import { RepliesPanel } from '@/components/Replies/RepliesPanel'
import { AgentAside } from '@/components/Chat/AgentAside'
import { ClientHelperPicker } from '@/components/Chat/ClientHelperPicker'
import { PhotoActionChips } from '@/components/Chat/PhotoActionChips'
import { lastPicture, photoRowShown } from '@/lib/photoActions'
import { ConversationRail } from '@/components/Chat/ConversationRail'
import { stopAgent, threadKeyOf } from '@/lib/agentStream'
import {
  createChatVoiceSession,
  voiceSeparateAtom,
} from '@/lib/voice/chatVoice'
import type { VoiceSession } from '@/lib/voice/session'
import { VoiceOverlay } from '@/components/Voice/VoiceOverlay'
import { VoiceDock } from '@/components/Voice/VoiceDock'
import { isConversationId, newConversationId } from '@/lib/conversations'
import { AgStatusLine, AgToolCallRow } from '@/components/Kit/agent'
import { KitArea, KitButton, KitCard, KitLink } from '@/components/Kit/controls'
import { KitMark } from '@/components/Kit/KitMark'
import { KitSnow } from '@/components/Kit/KitSnow'
import { StudioBar } from '@/components/Studio/StudioBar'
import { StudioCard } from '@/components/Studio/StudioCard'
import { StudioHero } from '@/components/Studio/StudioHero'
import { studioCopy } from '@/components/Studio/copy'
import { readyDeck, useStudio, wantsDeck, type StudioItem } from '@/lib/studio'
import { useCrew } from '@/lib/crew'
import PaperPanel from '@/components/Paper/PaperPanel'
import { isPaperCrew } from '@/components/Paper/paper'
import { RunCard } from '@/components/Studio/RunCard'
import { RoomPage } from '@/components/Rooms/RoomPage'
import { RoomCalls } from '@/components/Rooms/RoomCalls'
import { useRooms } from '@/lib/rooms'
import { CommandMenu } from '@/components/Studio/CommandMenu'
import {
  byFinger,
  commandIn,
  commandsFor,
  composing,
  useDrop,
  useGrow,
  useSlashFocus,
  type Command,
} from '@/lib/composer'
import { findDoor } from '@/vendor/t27-chat/lib/homeAgent'
import {
  crewOf,
  isRunMode,
  memberIn,
  MEMBER_LIST,
  modeOf,
  needsPay,
  snowsOn,
  type CrewId,
} from '../../../packages/vibee-atoms/src/chat-studio'
import '@/components/Studio/Studio.css'
import { useBackTo } from '@/lib/backTo'
import {
  AGENT_SUGGESTIONS,
  AGENT_TEMPLATES,
  agentGate,
} from './agentSuggestions'
import './Chat.css'

/**
 * Чат с агентом.
 *
 * ПОЧЕМУ ЭТОТ ФАЙЛ ПЕРЕПИСАН ЦЕЛИКОМ. Прежняя версия была скриптованной
 * заглушкой: она сопоставляла ключевые слова во вводе и отдавала заранее
 * записанные ответы через setTimeout. Никакого сервера, никакой модели —
 * «агент» разговаривал сам с собой. Владелец назвал это фейком, и правильно.
 *
 * Теперь чат говорит с настоящим агентом на /api/agent/chat: модель glm-5.3
 * с доступом к инструментам приложения (лента, файлы, публикация). Ответ
 * приходит ПОТОКОМ (NDJSON), и человек видит работу: размышление, вызов
 * инструмента, его результат, текст — по мере поступления, а не после паузы.
 *
 * Поток читается сырым fetch, а не apiFetch: apiFetch разбирает тело как один
 * JSON, а здесь нужно читать построчно. Подпись initData ставит authHeaders —
 * тот же механизм, что у остальных запросов к серверу.
 */

// Форма сообщения переехала в atoms/agentChat.ts вместе с хранением: тип и
// его хранилище должны меняться в одном месте.

/** Приветствие вынесено из эффекта: его ставят и при первом входе, и по
 *  кнопке «Новый разговор». Две копии одного текста разошлись бы. */
const WELCOME: Message = {
  id: 'welcome',
  role: 'assistant',
  text:
    'Привет! Я агент Trinity S³AI. Я не просто отвечаю — я смотрю в приложение ' +
    'своими инструментами: читаю ленту, твои файлы и шаблоны, публикую рилсы.\n\n' +
    // THE SAME LESSON AS THE PROMISE BELOW, AND IT COST MORE. This line
    // spelled out four prices by hand -- 1 / 1 / 6 / 20 -- and every one was
    // half of what the server charges: the owner's markup reached the charge
    // and never reached this greeting. A static string cannot know a price,
    // so it no longer names one -- the balance in the header and the price on
    // each button come from the server, and the agent quotes my_balance.
    'Платные — генерации: картинка, рилс, озвучка, видео. Цена каждой ' +
    'стоит на её кнопке, баланс виден вверху, а точный прайс я назову ' +
    'по первому вопросу. Бесплатно: лента, файлы, SOUL, аналитика, ' +
    'публикация.\n\n' +
    // ЗДЕСЬ БЫЛО ОБЕЩАНИЕ: «Могу сразу сделать картинку за 1 токен — только
    // скажи тему». Замер 2026-08-26: у FAL кончился баланс, картинки не
    // выходят вовсе. То есть первый же текст, который человек читает, врал —
    // и узнавал он об этом, потратив ход.
    //
    // Инструменты агента я научил проверять providers_status перед обещанием
    // (PR #717), но приветствие — не его ответ, а статичная строка, и она
    // проверок не делает. Поэтому она больше ничего не обещает: спрашивает.
    // Что доступно, агент выяснит и скажет сам, когда человек ответит.
    'С чего начнём? Скажи, что хочешь получить — я проверю, что из этого ' +
    'работает прямо сейчас, и сделаю.',
}

/**
 * ЧЕТЫРЕ ПЕРВЫХ ВОПРОСА — ЭТО ВИТРИНА ВОЗМОЖНОСТЕЙ АГЕНТА.
 *
 * Прежние («Что уже есть в ленте?», «Покажи мои шаблоны», «Сколько у меня
 * публикаций?», «Как опубликовать рилс?») не менялись с первого дня. Три из
 * четырёх спрашивали ЧИСЛА, четвёртый — инструкцию. Ни один не вёл к работе,
 * и ни один не знал про то, что у агента появилось с тех пор: контент-план,
 * SOUL, проверка провайдеров.
 *
 * Человек читает эти кнопки как ответ на вопрос «а что ты вообще умеешь».
 * Значит они должны показывать умения, а не счётчики.
 *
 * Порядок намеренный: сначала «что работает» — потому что у FAL кончился
 * баланс, и честнее узнать это до того, как что-то заказывать.
 */
const SUGGESTIONS = [
  'Что сейчас работает, а что нет?',
  'Покажи мой контент-план',
  'Что мне снять дальше — предложи три темы',
  'Что ты знаешь обо мне?',
]

/**
 * WHICH THREAD THIS SCREEN SHOWS.
 *
 * `/chat` is the person's own thread and behaves exactly as before. On
 * `/crm/:clientId/chat` the same screen shows the thread ABOUT one client:
 * its own storage key, `?client=` on history reads and clears, `client` in
 * the chat request. The owner asked for this in one sentence -- every client
 * was landing in one place -- and the split is the whole feature.
 *
 * The thread is a `key` on the inner component, so moving from one client to
 * another remounts it: the mount-once effects below (history fetch, greeting)
 * then run for the new thread instead of keeping the old one on screen.
 */
/**
 * First questions ABOUT a client. They point at the client's data -- profile,
 * plan, last DMs -- not at the agent's general abilities.
 */
const CLIENT_SUGGESTIONS = [
  'Что мы знаем об этом клиенте?',
  'Где он в контент-плане и что снять дальше?',
  'Что ответить ему следующим сообщением?',
]

const BLOGGER_WELCOME: Message = {
  id: 'welcome',
  role: 'assistant',
  text:
    'Я Блогер T27 — первый рабочий агент на бирже. Найду подтверждённую работу, ' +
    'о которой ещё не писал блог, соберу полные EN/RU версии, триптих, ' +
    'хештеги, офер и адаптации для X, LinkedIn и Telegram.\n\n' +
    'Сначала покажу доказательства и пробел в публикациях. Внешние публикации ' +
    'делаю только после явного подтверждения, а в конце возвращаю живые ссылки.',
}

function ChatPage() {
  const { clientId, agentId } = useParams<{
    clientId?: string
    agentId?: string
  }>()
  const client = clientId && /^\d{5,15}$/.test(clientId) ? clientId : null
  /*
   * A live agent is open to everybody; a trainee only to a keeper (#2957),
   * and the server's gate (threadFor) says the same. While the answer is
   * not known yet nothing is drawn, so a keeper is not bounced to /agents.
   */
  const listing = agentId ? marketplaceAgentById(agentId) : null
  const trainee = listing !== null && listing.status !== 'live'
  const keeper = useIsKeeper(trainee)
  /*
   * A trainee that EARNED the market (seven passing days) opens to anybody,
   * as the server's gate already does (routes.ts earnedAgent) -- otherwise
   * the Hire button on its card led a client straight back to the market.
   */
  const earned = useEarnedAgent(
    listing?.id ?? null,
    trainee && keeper === false
  )
  const gate = listing
    ? agentGate({ id: listing.id, status: listing.status, keeper, earned })
    : 'market'
  if (gate === 'wait') return null
  const marketplaceAgent = gate === 'market' ? null : gate
  if (agentId && !marketplaceAgent) return <Navigate to="/agents" replace />
  return (
    <ChatWithConversation client={client} marketplaceAgent={marketplaceAgent} />
  )
}

/**
 * WHICH OF SEVERAL CONVERSATIONS IS OPEN (owner, 2026-09-26).
 *
 * The own thread and a specialist's split into conversations, named by `?c=`
 * in the URL so a chat can be linked and the back button moves between them.
 * A client's thread does not split -- it is one conversation about one
 * person -- so no `?c=` is read there. The conversation id keys the inner
 * component so switching remounts it: the history fetch and greeting run for
 * the conversation now open.
 */
function ChatWithConversation({
  client,
  marketplaceAgent,
}: {
  client: string | null
  marketplaceAgent: string | null
}) {
  const [params, setParams] = useSearchParams()
  const splits = !client
  const raw = params.get('c')
  const conversation = splits && isConversationId(raw) ? raw : null

  const openConversation = useCallback(
    (next: string | null) => {
      setParams(
        prev => {
          const p = new URLSearchParams(prev)
          if (next) p.set('c', next)
          else p.delete('c')
          return p
        },
        { replace: false }
      )
    },
    [setParams]
  )
  const startNew = useCallback(
    () => openConversation(newConversationId()),
    [openConversation]
  )

  const room = splits && !marketplaceAgent ? params.get('room') : null
  if (room) return <RoomPage key={room} id={room} />

  return (
    <ChatThread
      key={client ?? `${marketplaceAgent ?? 'self'}~${conversation ?? 'base'}`}
      client={client}
      marketplaceAgent={marketplaceAgent}
      conversation={conversation}
      splits={splits}
      onOpenConversation={openConversation}
      onNewConversation={startNew}
    />
  )
}

/** The query-string suffix that names one isolated thread, or nothing for self. */
const threadQuery = (
  client: string | null,
  marketplaceAgent: string | null,
  conversation: string | null,
  first: boolean
) => {
  const parts: string[] = []
  if (client) parts.push(`client=${encodeURIComponent(client)}`)
  else if (marketplaceAgent)
    parts.push(`agent=${encodeURIComponent(marketplaceAgent)}`)
  if (conversation)
    parts.push(`conversation=${encodeURIComponent(conversation)}`)
  return parts.length ? `${first ? '?' : '&'}${parts.join('&')}` : ''
}

function ChatThread({
  client,
  marketplaceAgent,
  conversation,
  splits,
  onOpenConversation,
  onNewConversation,
}: {
  client: string | null
  marketplaceAgent: string | null
  conversation: string | null
  splits: boolean
  onOpenConversation: (conversation: string | null) => void
  onNewConversation: () => void
}) {
  const { t, lang } = useLanguage()
  const [railOpen, setRailOpen] = useState(false)
  // The stream key of this exact conversation: Stop and "is this one busy"
  // read it, so one chat answering never speaks for another.
  const threadKey = threadKeyOf({
    client,
    agent: marketplaceAgent,
    conversation,
  })
  // Переписка и черновик — в атомах с хранилищем, а не в useState: страница
  // размонтируется при переключении вкладки, и разговор пропадал вместе с ней.
  const messagesAtom = useMemo(
    () => agentMessagesAtomFor(client, marketplaceAgent, conversation),
    [client, marketplaceAgent, conversation]
  )
  const [messages, setMessages] = useAtom(messagesAtom)
  const specialist = marketplaceAgent
    ? marketplaceAgentById(marketplaceAgent)
    : null
  /*
   * The specialist called into this client's conversation, if any. A link
   * from an agent's dashboard (`?helper=rtl`) arrives with it chosen; the
   * server's gate still decides whether this person may call it.
   */
  const [params] = useSearchParams()
  const [helper, setHelper] = useState<string | null>(() => {
    const h = params.get('helper')
    return client && h && marketplaceAgentById(h) ? h : null
  })
  /*
   * THE STUDIO (automation/chat-studio.t27): in the person's own chat a line
   * can become a presentation or a reel of star particles, and the picker says
   * whom the line is for. A client's or a specialist's thread has neither.
   */
  const makes = splits && !marketplaceAgent
  const sl = lang === 'ru' ? 'ru' : 'en'
  const copy = studioCopy(sl)
  const [chosen, setMode] = useState(() => modeOf(params.get('make')))
  const [crew, setCrew] = useState(() => crewOf(params.get('to')))
  const [model, setModel] = useState('auto')
  const [models, setModels] = useState<Record<string, boolean>>({})
  const [another, setAnother] = useState(false)
  const studio = useStudio(threadKey, sl, model)
  const { awake, owner } = useCrew(makes)
  const { rooms } = useRooms(makes)
  const go = useNavigate()
  // Builder and Telegram are this same chat with a trade of their own.
  const member = makes ? memberIn(conversation) : null
  // Hermes and DSH answer or carry a goal; the rest is made by TRI.
  const mode = crew === 'tri' || chosen === 'god' ? chosen : 'auto'
  const crewName =
    crew === 'dsh' ? 'DSH' : crew === 'scientist' ? 'Учёный' : 'Hermes'
  useEffect(() => {
    if (!makes) return
    let live = true
    void findDoor().then(d => {
      if (live) setModels(d.up)
    })
    return () => {
      live = false
    }
  }, [makes])
  const draftAtom = useMemo(() => agentDraftAtomFor(threadKey), [threadKey])
  const [input, setInput] = useAtom(draftAtom)
  // The greeting of a client thread is short and names the client: the long
  // self greeting sells the agent, which the owner has already bought.
  const welcome: Message = useMemo(
    () =>
      client
        ? {
            id: 'welcome',
            role: 'assistant',
            text: t('crm.client.chat.welcome', { id: client }),
          }
        : marketplaceAgent === 'blogger'
          ? BLOGGER_WELCOME
          : WELCOME,
    [client, marketplaceAgent, t]
  )
  // Busy lives in an atom, not the page. Read the busy state of THIS
  // conversation only: several chats answer at once, and one chat's typing
  // indicator must not light up in another.
  const busy = useAtomValue(agentBusyThreadsAtom).includes(threadKey)
  // Only this thread's queued lines: a queue item remembers its thread.
  const queued = useAtomValue(agentQueueAtom).filter(
    q =>
      (q.options.client ?? null) === client &&
      // A client's line belongs here whichever specialist it was sent to.
      (client !== null ||
        ((q.options.agent ?? null) === marketplaceAgent &&
          (q.options.conversation ?? null) === conversation))
  )
  const [topUp, setTopUp] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  // Narrow mode: the client's card as a sheet over the conversation.
  const [asideOpen, setAsideOpen] = useState(false)
  const [agentAsideOpen, setAgentAsideOpen] = useState(false)
  // The Queen's panel: a column on a wide screen, a sheet otherwise.
  const [queenOpen, setQueenOpen] = useState(false)
  // "To the client" steps back to the card it came from, or takes the
  // chat's place in history -- never pushes a card whose Back returns here.
  const backToClient = useBackTo(client ? `/crm/${client}` : '/crm')
  // The client's name, as the card beside the conversation reads it. Kept
  // with its id: a name must not outlive a switch to another client.
  const [named, setNamed] = useState<{ id: string; name: string } | null>(null)
  const onClientName = useCallback(
    (name: string) => {
      if (client) setNamed({ id: client, name })
    },
    [client]
  )
  // The card page hands the name over with the link (tick 7), so the row
  // names the client before the card beside it has read anything. The state
  // belongs to this entry, whose address holds this client.
  const handed = (useLocation().state as { name?: unknown } | null)?.name
  const clientName =
    named?.id === client
      ? named.name
      : typeof handed === 'string' && handed
        ? handed
        : null
  /*
   * The balance and the buy flow moved to useTokenTopUp so the PROFILE can use
   * the same one. A second copy is how one of the two quietly stops verifying.
   */
  const { tokens, note: topUpNote, buy } = useTokenTopUp()
  const [attachments, setAttachments] = useState<AgentAttachment[]>([])
  const [uploading, setUploading] = useState(false)
  const [attachmentError, setAttachmentError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  useGrow(fieldRef, input)
  useSlashFocus(fieldRef, makes)
  const [commandAt, setCommandAt] = useState(0)
  const [hushed, setHushed] = useState(false)

  /**
   * ОБЩИЙ РАЗГОВОР: история подтягивается С СЕРВЕРА, а не только из браузера.
   *
   * До этого переписка жила целиком в localStorage: почистил браузер, сменил
   * устройство или открыл мини-апп из другого клиента Telegram — разговора
   * нет. Теперь сервер хранит его сам (`agent_messages`), и обе поверхности —
   * бот и мини-апп — читают одно место.
   *
   * ПРАВИЛО СЛИЯНИЯ НАМЕРЕННО ПРОСТОЕ: сервер выигрывает, если ему есть что
   * сказать. Он записывает каждый виток с любой поверхности, значит он полнее
   * по построению. Пустой ответ сервера НЕ затирает местную историю — иначе
   * первый же заход после выкладки стёр бы разговор, которого сервер ещё не
   * видел.
   *
   * Локальное хранилище остаётся: оно рисует переписку мгновенно, до ответа
   * сети, и работает, когда сети нет.
   */
  useEffect(() => {
    let alive = true

    /*
     * REFRESHED ON EVERY RETURN TO THE TAB, NOT ONLY ON MOUNT.
     *
     * This used to run once, with an empty dependency list. A turn written in
     * the bot while this tab stayed open never appeared here -- and, worse,
     * never reached the model, because the next request carries THIS page's
     * transcript. The symptom reads as the agent being stupid: you tell the
     * bot something, switch to the app, ask a follow-up, and it has no idea.
     *
     * `isAgentBusy()` is read at call time rather than the `busy` value from
     * render: this effect never re-runs, so a captured `busy` would be stale
     * forever and the guard would be decorative.
     */
    const refresh = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return
      }
      // apiFetch renews a session that ran out; a bare fetch got a silent 401
      // ten minutes after sign-in and the talk looked lost.
      apiFetch(
        `${API_BASE}/api/agent/history?limit=100${threadQuery(client, marketplaceAgent, conversation, false)}`
      )
        .then(body => {
          if (!alive) return
          const server = turnsFromResponse(body)
          setMessages(local =>
            shouldAdoptHistory({ server, local, busy: isAgentBusy() })
              ? adoptHistory(server)
              : local
          )
        })
        .catch(() => {
          // Silent ON PURPOSE: an unreachable history must not stand between a
          // person and writing a new message. The local copy is already shown.
        })
    }

    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
    // Mount once; the listeners above carry every later refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Приветствие — ТОЛЬКО в пустой чат. Раньше эффект писал его безусловно на
  // каждом монтировании; теперь, когда история переживает уход со страницы,
  // это стирало бы разговор при каждом возврате.
  useEffect(() => {
    if (messages.length > 0) return
    setMessages([welcome])
    // Один раз на монтировании: messages читается ради проверки «пусто ли»,
    // в зависимостях ему делать нечего — иначе эффект пересчитается на каждое
    // новое сообщение.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * Прокрутка вниз — только когда есть за чем гнаться.
   *
   * Эффект срабатывал и на самом первом рендере, где сообщение всего одно:
   * приветствие агента. Оно длиннее экрана, и прокрутка вниз прятала его
   * НАЧАЛО. Замер на 375×812: scrollTop 48 при переполнении ровно в 48 —
   * человек, впервые открывший вкладку, читал текст с середины фразы.
   *
   * Приветствие — это единственное сообщение, у которого важно начало:
   * дальше в чате важен конец, потому что там свежий ответ. Поэтому условие
   * не «первый рендер», а «сообщений больше одного».
   */
  useEffect(() => {
    if (messages.length <= 1) return
    if (scrollRef.current)
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])
  /** What was just made is read from its top. */
  const madeCount =
    studio.items.length * 2 +
    (studio.items[studio.items.length - 1]?.deck ? 1 : 0)
  useEffect(() => {
    if (!makes || madeCount === 0) return
    const all = scrollRef.current?.querySelectorAll('.studio-turned')
    all?.[all.length - 1]?.scrollIntoView?.({ block: 'start' })
  }, [makes, madeCount])

  /**
   * Отправка ушла в модуль вне React — src/lib/agentStream.ts.
   *
   * Раньше поток жил здесь, внутри страницы: уход на другую вкладку
   * размонтирует её, и `fetch` умирал вместе с ней. Человек писал задание,
   * шёл посмотреть ленту и возвращался к оборванному ответу, даже когда
   * сервер честно досчитал. Теперь страница только зовёт и читает стор.
   */
  // Voice mode (below): declared first because the box hands it typed lines.
  const [voice, setVoice] = useState<VoiceSession | null>(null)
  const voiceRef = useRef<VoiceSession | null>(null)
  const [voiceSeparate, setVoiceSeparate] = useAtom(voiceSeparateAtom)

  /*
   * WHAT THE OWNER SEES ON THE CLIENT'S CARD, read at the moment of sending
   * (owner, 2026-10-03: "the agent must know the widgets' context, or it
   * does complete nonsense"). Read from the store, not subscribed: the reel
   * panel's every keystroke would otherwise re-render the whole chat. The
   * shown widgets are computed from the specialist chosen NOW, so nothing a
   * switch hid is ever reported (lib/clientWidgets.ts).
   */
  const store = useStore()
  const widgetsNow = useCallback(() => {
    if (!client) return undefined
    const seen = store.get(clientWidgetsAtom)[client]
    return widgetContext({
      chosen: helper,
      open: seen?.open ?? null,
      content: seen?.content ?? null,
      templates: (helper ? (AGENT_TEMPLATES[helper] ?? []) : []).map(tp =>
        t(tp.labelKey)
      ),
      templateAgents: Object.keys(AGENT_TEMPLATES),
    })
  }, [client, helper, store, t])

  const imageAttached = attachments.some(a => a.kind === 'image')
  const lastPic = useMemo(() => lastPicture(messages), [messages])

  const send = useCallback(
    (text: string) => {
      if ((!text.trim() && attachments.length === 0) || uploading) return
      // Voice mode on: a typed line is a question in the same conversation,
      // and its answer is spoken (VoiceDock). A file still goes the usual way.
      if (voiceRef.current && attachments.length === 0) {
        voiceRef.current.type(text)
        setInput('')
        return
      }
      // Busy is not a reason to refuse: the line waits in the queue and
      // leaves when the answer in progress has ended (lib/agentStream.ts).
      sendOrQueue(text, attachments, {
        client,
        // In a client's thread the agent is the specialist called in to
        // help (ClientHelperPicker); elsewhere it is the thread's own agent.
        agent: client ? helper : marketplaceAgent,
        // One of several conversations, when this thread splits into them.
        conversation,
        widgets: widgetsNow(),
      })
      setInput('')
      setAttachments([])
      setAttachmentError(null)
    },
    [
      attachments,
      client,
      conversation,
      helper,
      marketplaceAgent,
      setInput,
      uploading,
      widgetsNow,
    ]
  )

  const [paywall, setPaywall] = useState(false)
  /** A balance nobody could read is no reason to stop a person who signed in. */
  const paid = () => {
    if (owner || (tokens !== null && tokens > 0)) return true
    const h = authHeaders()
    return (
      tokens === null &&
      (h.has('Authorization') || h.has('X-Telegram-Init-Data'))
    )
  }

  /** The composer's own press: a card's answer or a retry never lands here. */
  const submit = (text: string) => {
    const asked = mode === 'auto' && wantsDeck(text) ? 'deck' : mode
    setPaywall(false)
    if (makes && needsPay(asked) && !paid()) return setPaywall(true)
    if (!makes || voiceRef.current || uploading) return send(text)
    // The agents of the server read a file by its address.
    const whole = [text.trim(), ...attachments.map(a => `${a.name}: ${a.url}`)]
      .filter(Boolean)
      .join('\n')
    if (isRunMode(mode)) {
      if (!whole) return
      studio.pursue(crew, whole, messages.length, mode)
      setInput('')
      setAttachments([])
      setAttachmentError(null)
      return
    }
    if (attachments.length > 0 && crew === 'tri') return send(text)
    if (crew !== 'tri') {
      // Paper crews (UCZENIY) answer in the chat itself, where the paper
      // tools live; sayTo (the crew bridge) is for the server agents.
      if (isPaperCrew(crew)) return send(text)
      if (!awake[crew]) return setAttachmentError(copy.sleeping(crewName))
      if (!whole || studio.busy) return
      studio.sayTo(crew, whole, messages.length)
      setInput('')
      setAttachments([])
      return
    }
    if (mode === 'face') {
      if (!text.trim()) return
      setMode('auto')
      return send(copy.faceAsk(text.trim()))
    }
    const kind = mode !== 'auto' ? mode : wantsDeck(text) ? 'deck' : null
    if (!kind) {
      // AUTO is TRI with its tools; a model chosen by hand only answers.
      if (model === 'auto') return send(text)
      if (!text.trim() || studio.busy) return
      studio.sayTo('tri', text, messages.length)
      setInput('')
      return
    }
    if (!text.trim() || studio.busy) return
    setMode(kind)
    studio.send(text, kind, messages.length, another)
    setAnother(false)
    setInput('')
  }
  const take = (x: Command, rest = '') => {
    if (x.to) setCrew(x.to)
    else {
      setMode(x.make)
      // Presentations and reels are the craft of TRI.
      if (x.make !== 'auto' && x.make !== 'god') setCrew('tri')
    }
    setAttachmentError(null)
    setInput(rest)
    setCommandAt(0)
    fieldRef.current?.focus()
  }
  const commands = makes && !hushed ? commandsFor(input, owner) : []
  const onField = (text: string) => {
    setHushed(false)
    setCommandAt(0)
    const whole = makes ? commandIn(text, owner) : null
    if (whole) take(whole.command, whole.rest)
    else setInput(text)
  }
  /** The last thing the person wrote here, to be put right and sent again. */
  const lastSaid = () => {
    const mine = studio.items[studio.items.length - 1]
    const said = [...messages].reverse().find(m => m.role === 'user')?.text
    return (mine && mine.after >= messages.length ? mine.said : said) ?? ''
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (composing(e)) return
    const n = commands.length
    if (n) {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
      if (step) {
        e.preventDefault()
        return setCommandAt(i => (i + step + n) % n)
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        return take(commands[commandAt] ?? commands[0])
      }
      if (e.key === 'Escape') return setHushed(true)
    }
    if (e.key === 'ArrowUp' && makes && !input) {
      const said = lastSaid()
      if (!said) return
      e.preventDefault()
      return setInput(said)
    }
    if (e.key === 'Enter' && !e.shiftKey && !(makes && byFinger())) {
      e.preventDefault()
      submit(input)
    }
  }
  const lastMade = studio.items[studio.items.length - 1]
  const card = (item: StudioItem) => (
    <div key={item.id} className="studio-turned">
      <div className="message user studio-said">
        <KitCard className="message-content">{item.said}</KitCard>
      </div>
      {item.kind === 'run' ? (
        <RunCard item={item} lang={sl} onAgain={() => studio.again(item)} />
      ) : (
        <StudioCard
          item={item}
          lang={sl}
          live={item === lastMade}
          onSize={size => studio.resize(item, size)}
          onAgain={() => studio.again(item)}
        />
      )}
    </div>
  )
  /** What was made stands where it was asked for. */
  const madeAt = (place: number) =>
    makes
      ? studio.items
          .filter(i => Math.min(i.after, messages.length) === place)
          .map(card)
      : null
  const place = !makes
    ? t('chat.messagePlaceholder')
    : member && crew === 'tri' && mode === 'auto'
      ? copy.placeTo(member.name)
      : crew === 'tri' || mode === 'god'
        ? copy.place[mode]
        : copy.placeTo(crewName)
  const empty = makes && messages.length <= 1 && studio.items.length === 0

  /*
   * VOICE MODE. The session is created and started inside the tap itself:
   * iOS opens the microphone and audio output only in direct response to a
   * gesture, and a session started from an effect would stay silent there.
   * It is bound to this conversation, so leaving the conversation ends it.
   * Stopped explicitly rather than from an effect cleanup on `voice`, which
   * StrictMode would run at once and cut the session it just opened.
   *
   * It is drawn INSIDE the chat (VoiceDock), the conversation in view; the
   * full screen is a choice the person makes and the app remembers.
   */
  const langRef = useRef(lang)
  langRef.current = lang
  const openVoice = () => {
    voiceRef.current?.stop()
    const session = createChatVoiceSession(
      messagesAtom,
      { client, agent: client ? helper : marketplaceAgent, conversation },
      () => langRef.current
    )
    void session.start()
    voiceRef.current = session
    setVoice(session)
  }
  const closeVoice = useCallback(() => {
    voiceRef.current?.stop()
    voiceRef.current = null
    setVoice(null)
  }, [])
  useEffect(() => closeVoice, [threadKey, closeVoice])

  /*
   * THE AGENT'S PROPOSALS AS CARDS (lib/agentCards.ts). Only the latest
   * answer's cards can be pressed, and not while the agent is still
   * answering; a press is sent as the person's own message.
   */
  const copyText = useCallback(async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      window.setTimeout(() => setCopied(c => (c === id ? null : c)), 1500)
    } catch {
      // No clipboard (an old WebView, denied permission): nothing to do but
      // leave the text selectable, which it already is.
    }
  }, [])

  /*
   * RETRY: send the question above this answer again. The last user message
   * before the answer is resent, which starts a fresh answer after it -- the
   * transcript keeps the first answer, so a retry never erases what came
   * before it.
   */
  const retryFrom = useCallback(
    (answerIdx: number) => {
      for (let i = answerIdx - 1; i >= 0; i -= 1)
        if (messages[i].role === 'user') {
          send(messages[i].text)
          return
        }
    },
    [messages, send]
  )

  let lastAnswer = -1
  messages.forEach((m, i) => {
    if (m.role === 'assistant') lastAnswer = i
  })
  const cardsOf = (text: string, idx: number) => {
    const { cards } = parseCards(text)
    if (cards.length === 0) return null
    const later = messages
      .slice(idx + 1)
      .filter(x => x.role === 'user')
      .map(x => x.text || '')
    return (
      <AgentCards
        cards={cards}
        states={cardStates(cards, later)}
        actionable={idx === lastAnswer && !busy}
        onAnswer={(chosen, approve) => send(answerFor(chosen, approve))}
      />
    )
  }

  const uploadAttachments = useCallback(
    async (files: FileList | null) => {
      const selected = Array.from(files ?? []).slice(
        0,
        Math.max(0, 4 - attachments.length)
      )
      if (selected.length === 0) return
      setUploading(true)
      setAttachmentError(null)
      const uploaded: AgentAttachment[] = []
      try {
        for (const file of selected) {
          if (file.size > 100 * 1024 * 1024) {
            throw new Error(`${file.name}: максимум 100 МБ`)
          }
          /*
           * Имя файла остаётся в сообщении, но теперь рядом с ПРИЧИНОЙ.
           * «photo_….jpeg: загрузка не удалась» одинаково звучало и при
           * отказе в доступе, и при лопнувшей сети — по такому тексту
           * чинить нечего.
           */
          const url = await uploadToS3(file, file.name).catch(e => {
            throw new Error(
              `${file.name}: ${e instanceof Error ? e.message : String(e)}`
            )
          })
          if (!url) throw new Error(`${file.name}: сервер не вернул адрес`)
          const kind: AgentAttachmentKind = file.type.startsWith('image/')
            ? 'image'
            : file.type.startsWith('video/')
              ? 'video'
              : file.type.startsWith('audio/')
                ? 'audio'
                : 'file'
          uploaded.push({
            id: `attachment-${Date.now()}-${uploaded.length}`,
            name: file.name,
            url: toAbsoluteUrl(url),
            mimeType: file.type || 'application/octet-stream',
            kind,
          })
        }
        setAttachments(current => [...current, ...uploaded].slice(0, 4))
      } catch (error) {
        setAttachmentError(
          error instanceof Error ? error.message : 'Файл не загрузился'
        )
      } finally {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    },
    [attachments.length]
  )
  const { over, drop } = useDrop(files => void uploadAttachments(files))

  return (
    <div
      {...drop}
      className={`chat-page kit-sky${client ? ' chat-page--client' : ''}${makes ? ' chat-page--studio' : ''}${empty ? ' is-empty' : ''}`}
    >
      <KitSnow />
      <Header />
      {/* THE FACES STAND WHERE THE WORK IN TELEGRAM IS: over the Telegram
          member's chat and over a client's own (chat-studio.t27, FACES_IN).
          Over every chat they pushed the talk down for nothing (owner,
          2026-12-27). */}
      {client || member?.faces ? <ChatThreads current={client} /> : null}
      {member?.faces ? <TeamRow current={conversation} /> : null}
      {/*
        THE CONVERSATION AND, FOR A CLIENT THREAD, THE CLIENT'S CARD BESIDE IT.

        A row, not a fixed overlay: the card used to be pinned at a guessed
        `top`, and the row of conversation circles above it is taller than
        the guess, so the card covered the last circles (owner's screenshot,
        2026-09-24). In a row it starts where the conversation starts.
      */}
      <div className="chat-body">
        {/*
          SEVERAL CHATS (owner, 2026-09-26). The own thread and a specialist's
          split into conversations; a client's thread does not, so the rail is
          shown only where `splits` is true. It is a column on a wide screen
          and a sheet on a phone (ConversationRail.css).
        */}
        {splits ? (
          <ConversationRail
            agent={marketplaceAgent}
            current={conversation}
            open={railOpen}
            onClose={() => setRailOpen(false)}
            onOpen={onOpenConversation}
            onNew={onNewConversation}
          />
        ) : null}
        <div className="chat-main">
          {/* Бренд (знак + Trinity S³AI) уже стоит в Header выше — здесь его
          не повторяем, иначе название дублируется на экране дважды. */}
          {/* The greeting lives in the list as the agent's first message and
          scrolls away with it; the toolbar keeps only the two controls. */}
          {/*
            ONE TOP ROW (owner, 2026-09-24: "too much empty space at the top").
            The way back, the title and the controls used to be two rows with
            their own paddings; they share one now.
          */}
          <div className="chat-topbar">
            {client ? (
              <nav
                className="chat-client"
                aria-label={t('crm.client.chat.title', { id: client })}
              >
                <Link
                  to={`/crm/${client}`}
                  className="chat-client__back"
                  aria-label={t('crm.client.chat.back')}
                  onClick={backToClient}
                >
                  ←{' '}
                  <span className="chat-client__back-text">
                    {t('crm.client.chat.back')}
                  </span>
                </Link>
                <span className="chat-client__title">
                  {clientName ?? t('crm.client.chat.title', { id: client })}
                </span>
                {/* Narrow screens: the card opens as a sheet. Hidden in wide mode,
              where it is always beside the conversation. */}
                <button
                  type="button"
                  className="chat-client__card"
                  aria-expanded={asideOpen}
                  onClick={() => setAsideOpen(v => !v)}
                >
                  {t('crm.aside.cardButton')}
                </button>
                <button
                  type="button"
                  className="chat-client__card chat-client__queen"
                  aria-expanded={queenOpen}
                  onClick={() => setQueenOpen(v => !v)}
                >
                  {t('queen.button')}
                </button>
              </nav>
            ) : null}
            {specialist ? (
              /*
               * WHOSE CHAT THIS IS. Until 2026-09-26 every agent's header said
               * "Блогер · работает" -- the RTL engineer's chat included.
               */
              <nav
                className="chat-specialist"
                aria-label={specialist.name[lang === 'ru' ? 'ru' : 'en']}
                data-testid="chat-specialist"
              >
                <Link to="/agents" className="chat-specialist__back">
                  ← {t('agents.dash.market')}
                </Link>
                <span>
                  <i /> {specialist.icon}{' '}
                  {specialist.name[lang === 'ru' ? 'ru' : 'en']} ·{' '}
                  {t(`agents.dash.status.${specialist.status}`)}
                </span>
                <button
                  type="button"
                  className="chat-specialist__panel"
                  aria-expanded={agentAsideOpen}
                  data-testid="chat-specialist-panel"
                  onClick={() => setAgentAsideOpen(v => !v)}
                >
                  {t('chat.agentAside.open')}
                </button>
                <Link
                  to={`/agents/${specialist.id}`}
                  className="chat-specialist__back"
                  data-testid="chat-specialist-dash"
                >
                  {t('chat.specialist.dashboard')} →
                </Link>
              </nav>
            ) : null}
            <div className="chat-toolbar">
              {/* SEVERAL CHATS: open the list, and start a new one. Shown only
              where the thread splits into conversations (not a client thread). */}
              {splits ? (
                <>
                  <KitButton
                    own
                    className="chat-conv-btn chat-conv-toggle"
                    aria-expanded={railOpen}
                    data-testid="conv-toggle"
                    onClick={() => setRailOpen(v => !v)}
                  >
                    {t('chat.conv.open')}
                  </KitButton>
                  <KitButton
                    own
                    className="chat-conv-btn"
                    data-testid="conv-new-top"
                    onClick={onNewConversation}
                  >
                    + {t('chat.conv.new')}
                  </KitButton>
                </>
              ) : null}
              {/* CLEARING IS FOR A CLIENT'S THREAD ONLY. Beside "+ New chat" the
                  same words deleted the history on the server (owner,
                  2026-12-27: "chats are not saved"). */}
              {!splits && messages.length > 1 && (
                <KitButton
                  own
                  className="chat-reset"
                  onClick={() => {
                    /*
                     * «Начать заново» ТЕПЕРЬ ЧИСТИТ И СЕРВЕР.
                     *
                     * Раньше кнопка стирала только память браузера, а общий
                     * разговор оставался на сервере — человек нажимал «новый», а
                     * агент продолжал помнить всё прошлое. Обещание, которого
                     * интерфейс не выполнял; с появлением общей памяти оно стало
                     * ещё заметнее: разговор возвращался при следующем открытии.
                     *
                     * Экран очищаем СРАЗУ, не дожидаясь сети: нажатие должно
                     * ощущаться мгновенно. Отказ сервера при этом не молчаливый —
                     * он виден в консоли, а следующий заход покажет, что история
                     * вернулась, и это честнее, чем ложное «очищено».
                     */
                    // In a client thread this clears THAT thread only: the
                    // `?client=` names it, and the server never touches the self
                    // thread on a scoped delete.
                    // The queued lines belonged to the conversation being ended.
                    queued.forEach(q => removeQueued(q.id))
                    setMessages([welcome])
                    setInput('')
                    setAttachments([])
                    fetch(
                      `${API_BASE}/api/agent/history${threadQuery(client, marketplaceAgent, conversation, true)}`,
                      {
                        method: 'DELETE',
                        headers: authHeaders(),
                      }
                    ).catch(e => console.error('[chat] очистка на сервере:', e))
                  }}
                >
                  Новый разговор
                </KitButton>
              )}
              {/* AUTO, beside the conversation that prepares the cards: the agent
                may not flip it, so the owner's button is here, not a screen away. */}
              <AutoChip />
              {tokens !== null && (
                <KitButton
                  own
                  className="chat-tokens"
                  onClick={() => setTopUp(v => !v)}
                >
                  {tokens} токенов · пополнить
                </KitButton>
              )}
              {topUp && (
                <div className="chat-topup">
                  {/* Якорная психология (2026): большой пакет первым — средний
              на его фоне выглядит выгодным. 150: 1.17⭐/ток против 1.5
              у десятки — честный «выгоднее всех», не маркетинговый. */}
                  {[150, 50, 10].map(p => (
                    <KitButton
                      own
                      key={p}
                      className="chat-topup__pack"
                      onClick={() => buy(String(p))}
                    >
                      {p} токенов{p === 150 ? ' · выгоднее всех' : ''}
                      <span>
                        {p === 10 ? '15 ★' : p === 50 ? '65 ★' : '175 ★'}
                      </span>
                    </KitButton>
                  ))}
                  {topUpNote && <p className="chat-topup__note">{topUpNote}</p>}
                </div>
              )}
            </div>
          </div>
          <div className="chat-container" ref={scrollRef}>
            <div className="chat-messages">
              {makes ? <RoomCalls lang={sl} /> : null}
              {member?.faces ? <RepliesPanel lang={sl} /> : null}
              {member?.faces ? <PromoPanel lang={sl} /> : null}
              {empty && !member?.faces ? (
                <StudioHero
                  lang={sl}
                  mode={mode}
                  snowing={snowsOn(new Date())}
                  onStart={(kind, said) => {
                    setMode(kind)
                    studio.send(said, kind, messages.length, true)
                  }}
                  onPick={pick => {
                    setMode(pick.kind)
                    studio.place(
                      pick.said,
                      readyDeck(sl, pick.slides),
                      pick.kind,
                      messages.length
                    )
                  }}
                />
              ) : null}
              {madeAt(0)}
              {messages.map((m, idx) => (
                <Fragment key={m.id}>
                  {makes && m.id === 'welcome' ? null : (
                    <div
                      className={`message ${m.role === 'user' ? 'user' : 'agent'}`}
                    >
                      {/*
                       * WHERE THIS TURN CAME FROM, when it was not here.
                       *
                       * One conversation spans the bot, this app and the phone, so a
                       * reply can answer a question that was never typed on this
                       * screen. Without the caption the transcript looks like the
                       * agent answering itself.
                       *
                       * Only OTHER surfaces are named: labelling every local bubble
                       * "from the mini app" is noise, and noise is what stops people
                       * reading the captions that matter.
                       */}
                      {surfaceLabel(m.surface) ? (
                        <span className="message-surface">
                          {surfaceLabel(m.surface)}
                        </span>
                      ) : null}
                      {m.thinking ? (
                        <AgToolCallRow
                          phase={
                            busy && !m.text && idx === messages.length - 1
                              ? 'start'
                              : 'result'
                          }
                          tool={copy.thought}
                          summary=""
                        >
                          {m.thinking}
                        </AgToolCallRow>
                      ) : null}
                      {m.tools && m.tools.length > 0 ? (
                        <div className="agent-steps">
                          {m.tools.map((tc, i) => (
                            <AgToolCallRow
                              key={i}
                              phase={
                                tc.ms != null || !busy ? 'result' : 'start'
                              }
                              tool={tc.name}
                              summary=""
                              meta={
                                tc.ms != null
                                  ? `${(tc.ms / 1000).toFixed(1)} s`
                                  : undefined
                              }
                            />
                          ))}
                        </div>
                      ) : null}
                      {/* Ассеты — живыми превью: картинка показывается картинкой,
                  видео плеером, аудио плеером. Голые ссылки не смотрятся. */}
                      {m.text || (m.attachments?.length ?? 0) > 0 ? (
                        <KitCard className="message-content">
                          {m.text ? (
                            <ChatAssets
                              text={
                                m.role === 'assistant'
                                  ? parseCards(m.text).text
                                  : m.text
                              }
                            />
                          ) : null}
                          {m.attachments && m.attachments.length > 0 ? (
                            <div className="message-attachments">
                              {m.attachments.map(attachment => (
                                <div
                                  className="message-attachment"
                                  key={attachment.id}
                                >
                                  <ChatAssets text={attachment.url} />
                                  <span>{attachment.name}</span>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </KitCard>
                      ) : null}
                      {m.role === 'assistant'
                        ? cardsOf(m.text || '', idx)
                        : null}
                      {m.role === 'assistant' && m.sendCard ? (
                        <SendCardView
                          card={m.sendCard}
                          onChange={next =>
                            setMessages(prev =>
                              prev.map(x =>
                                x.id === m.id ? { ...x, sendCard: next } : x
                              )
                            )
                          }
                        />
                      ) : null}
                      {!m.text && m.role === 'assistant' && busy ? (
                        <AgStatusLine compact action={copy.thinks} />
                      ) : null}
                      {/* COPY, and RETRY on the last answer -- the two actions a
                  chat is expected to have. Retry resends the question above
                  this answer; shown only when nothing is being written. */}
                      {m.text && !(m.role === 'assistant' && !m.text) ? (
                        <div className="message-actions">
                          <KitButton
                            own
                            className="message-action"
                            onClick={() => void copyText(m.text, m.id)}
                          >
                            {copied === m.id
                              ? t('chat.copied')
                              : t('chat.copy')}
                          </KitButton>
                          {m.role === 'assistant' &&
                          idx === lastAnswer &&
                          !busy ? (
                            <KitButton
                              own
                              className="message-action"
                              onClick={() => retryFrom(idx)}
                            >
                              ↻ {t('chat.retry')}
                            </KitButton>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )}
                  {madeAt(idx + 1)}
                </Fragment>
              ))}

              {messages.length <= 1 && marketplaceAgent ? (
                /*
                  WHAT THIS AGENT CARRIES (owner, 2026-09-24): what it knows
                  how to do, the person's rules its prompt gets, and a field
                  to add one for this agent right here.
                */
                <AgentSkillsPanel agentId={marketplaceAgent} />
              ) : null}
              {/*
                HER REELS, HERE (owner, 2026-10-02): the same widget as her
                /story page, so a person talking to the agent sees it without
                hunting for the door. Nothing is drawn unless her seller's
                template is ready for her; open at the start, folded once the
                conversation is under way.
              */}
              <MyStoryWidget onlyReady foldedIn={messages.length > 1} />
              {/*
                THE AGENT'S OWN REPEAT BUTTONS (owner, 2026-09-29): the
                configured reel, the neuro-photo, the client gift -- here the
                moment the agent is chosen, and in the agent panel for the
                rest of the conversation. A press sends a READING prompt; the
                agent proposes the run as a card (agentSuggestions' rule).
              */}
              {messages.length <= 1 && marketplaceAgent ? (
                <AgentTemplates
                  agentId={marketplaceAgent}
                  onSend={send}
                  disabled={busy || uploading}
                />
              ) : null}
              {messages.length <= 1 && !makes ? (
                <div className="suggestions">
                  {(client
                    ? CLIENT_SUGGESTIONS
                    : marketplaceAgent && AGENT_SUGGESTIONS[marketplaceAgent]
                      ? AGENT_SUGGESTIONS[marketplaceAgent]
                      : SUGGESTIONS
                  ).map((s, i) => (
                    <KitButton
                      own
                      key={i}
                      className="suggestion-btn"
                      onClick={() => send(s)}
                    >
                      {s}
                    </KitButton>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="chat-input-area">
            {client ? (
              /*
               * SPECIALISTS FOR THIS CLIENT (owner, 2026-09-26): call an
               * agent into the conversation; the memory stays the client's.
               */
              <ClientHelperPicker value={helper} onChange={setHelper} />
            ) : null}
            {attachments.length > 0 || attachmentError || uploading ? (
              <div className="chat-attachment-tray">
                {attachments.map(attachment => (
                  <span className="chat-attachment-chip" key={attachment.id}>
                    {attachment.kind === 'image' ? (
                      <img
                        src={attachment.url}
                        alt=""
                        onError={e => {
                          e.currentTarget.style.display = 'none'
                        }}
                      />
                    ) : null}
                    <span className="chat-attachment-name">
                      {attachment.name}
                    </span>
                    <button
                      type="button"
                      aria-label={`Убрать ${attachment.name}`}
                      onClick={() =>
                        setAttachments(current =>
                          current.filter(item => item.id !== attachment.id)
                        )
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
                {uploading ? (
                  <span className="chat-attachment-chip" role="status">
                    {copy.uploading}
                  </span>
                ) : null}
                {attachmentError ? (
                  <span className="chat-attachment-error">
                    {attachmentError}
                  </span>
                ) : null}
              </div>
            ) : null}
            {paywall ? (
              <KitCard className="studio-card" role="status">
                <p className="studio-note">{copy.paywall}</p>
                <div className="studio-row">
                  <KitLink role="primary" to="/welcome">
                    {copy.unlock}
                  </KitLink>
                  <KitButton
                    onClick={() => {
                      setPaywall(false)
                      setCrew('tri')
                      setMode('deck')
                    }}
                  >
                    {copy.modes.deck}
                  </KitButton>
                </div>
              </KitCard>
            ) : null}
            {queued.length > 0 ? (
              <ol className="chat-queue" aria-label={t('chat.queue.title')}>
                {queued.map((q, i) => (
                  <li key={q.id} className="chat-queue__item">
                    <span className="chat-queue__n">{i + 1}</span>
                    <span className="chat-queue__text">
                      {q.text || q.attachments.map(a => a.name).join(', ')}
                    </span>
                    <button
                      type="button"
                      className="chat-queue__drop"
                      aria-label={t('chat.queue.remove')}
                      onClick={() => removeQueued(q.id)}
                    >
                      ×
                    </button>
                  </li>
                ))}
                <li className="chat-queue__hint">{t('chat.queue.hint')}</li>
              </ol>
            ) : null}
            {voice && !voiceSeparate ? (
              <VoiceDock
                session={voice}
                onClose={closeVoice}
                onExpand={() => setVoiceSeparate(true)}
              />
            ) : null}
            {photoRowShown(
              client ? helper : marketplaceAgent,
              imageAttached,
              lastPic
            ) ? (
              /*
               * ONE-TAP PHOTO ACTIONS FOR THE BLOGGER (photo-actions.t27):
               * a poster without people, a studio frame, a video -- the whole
               * ask and its photo in one press, right above the input.
               */
              <PhotoActionChips
                imageAttached={imageAttached}
                last={lastPic}
                onSend={send}
                disabled={uploading}
              />
            ) : null}
            <div
              className={`chat-input-container${isRunMode(mode) ? ' is-god' : ''}${over ? ' is-over' : ''}`}
            >
              {over ? <p className="chat-drop">{copy.drop}</p> : null}
              {commands.length ? (
                <CommandMenu
                  lang={sl}
                  list={commands}
                  at={Math.min(commandAt, commands.length - 1)}
                  onPick={take}
                />
              ) : null}
              {/*
               * ANY FILE, NOT ONLY MEDIA (2026-09-22). The picker used to accept
               * image/*, video/* and audio/* alone, so a PDF, a spreadsheet or a
               * .txt could not even be chosen here while the bot read them. The
               * server reads what it can and names what it cannot
               * (render media-inline.ts), so the picker no longer decides.
               */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="chat-file-input"
                aria-hidden="true"
                tabIndex={-1}
                onChange={event => void uploadAttachments(event.target.files)}
              />
              <KitButton
                role="round"
                own
                className="attach-btn"
                aria-label={t('chat.attachAny')}
                title={t('chat.attachAny')}
                disabled={uploading || attachments.length >= 4}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? '…' : '+'}
              </KitButton>
              {/*
               * A TEXTAREA, NOT A ONE-LINE INPUT. A task to the agent is a
               * paragraph, and a single line hid all but its end. Enter sends,
               * Shift+Enter is a new line -- the convention people already
               * know from every chat; the hint under the field says so.
               */}
              <KitArea
                ref={fieldRef}
                className="chat-input chat-input--area"
                data-ai="off"
                rows={1}
                placeholder={place}
                value={input}
                aria-label={place}
                aria-controls={commands.length ? 'kit-commands' : undefined}
                aria-activedescendant={
                  commands.length
                    ? `kit-command-${(commands[commandAt] ?? commands[0]).id}`
                    : undefined
                }
                enterKeyHint={makes && byFinger() ? 'enter' : 'send'}
                onChange={e => onField(e.target.value)}
                onKeyDown={onKey}
                onPaste={e => {
                  const { files } = e.clipboardData
                  if (!files.length) return
                  e.preventDefault()
                  void uploadAttachments(files)
                }}
                onFocus={() => {
                  // The keyboard shrinks the list; keep the latest message in view.
                  window.setTimeout(() => {
                    if (scrollRef.current)
                      scrollRef.current.scrollTop =
                        scrollRef.current.scrollHeight
                  }, 350)
                }}
              />
              {makes ? (
                <StudioBar
                  lang={sl}
                  crew={crew}
                  awake={awake}
                  owner={owner}
                  member={member?.id ?? null}
                  rooms={(rooms?.rooms ?? []).filter(r => r.place === 'member')}
                  onRoom={id => go(`/chat?room=${encodeURIComponent(id)}`)}
                  onCrew={id => {
                    setAttachmentError(null)
                    const whose = MEMBER_LIST.find(m => m.id === id)
                    if (whose) return onOpenConversation(whose.chat)
                    // TRI has a chat of its own; a member's stays the member's.
                    if (id === 'tri' && member && crew === 'tri')
                      return onOpenConversation(null)
                    setCrew(id as CrewId)
                  }}
                  mode={mode}
                  onMode={setMode}
                  model={model}
                  models={models}
                  onModel={setModel}
                  onAnother={
                    lastMade?.deck ? () => setAnother(v => !v) : undefined
                  }
                  another={another}
                />
              ) : null}
              <KitButton
                role="round"
                own
                className="voice-btn"
                data-testid="chat-voice"
                aria-label={t('voice.open')}
                title={t('voice.open')}
                onClick={openVoice}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z"
                  />
                </svg>
              </KitButton>
              {/* While THIS conversation is answering, the send button becomes
              Stop: it cuts this stream only (agentStream.stopAgent). */}
              {busy || (makes && studio.busy) ? (
                <KitButton
                  role="primary"
                  own
                  className="send-btn send-btn--stop"
                  data-testid="chat-stop"
                  aria-label={t('chat.stop')}
                  onClick={() => (busy ? stopAgent(threadKey) : studio.stop())}
                >
                  ⏹ {t('chat.stop')}
                </KitButton>
              ) : (
                <KitButton
                  role="primary"
                  own
                  className="send-btn"
                  aria-label={t('chat.send')}
                  onClick={() => submit(input)}
                  disabled={
                    uploading || (!input.trim() && attachments.length === 0)
                  }
                >
                  {makes ? <KitMark size={24} /> : t('chat.send')}
                </KitButton>
              )}
            </div>
            <p className="chat-composer-hint">{t('chat.composer.hint')}</p>
            {voice && voiceSeparate ? (
              <VoiceOverlay
                session={voice}
                onClose={closeVoice}
                onDock={() => setVoiceSeparate(false)}
              />
            ) : null}
          </div>
          {/*
            The paper panel of the UCZENIY's chat (chat-studio.t27 v5,
            PAPER_IN): the LaTeX source of THIS conversation and its live
            PDF, editable by hand and by the agent.
          */}
          {makes && isPaperCrew(crew) && conversation ? (
            <PaperPanel agent="scientist" conversation={conversation} />
          ) : null}
        </div>
        {/*
        Rendered whenever the thread is about a client; the stylesheet decides
        column (wide) or sheet (narrow). Deciding that here, from a measured
        width, would break in the embedded Mini App, whose frame is resized
        under the page. A move pressed on the card becomes a question in THIS
        conversation: the agent proposes, the owner confirms.
      */}
        {!client && specialist ? (
          <>
            {agentAsideOpen ? (
              <div
                className="chat-aside-backdrop"
                aria-hidden="true"
                onClick={() => setAgentAsideOpen(false)}
              />
            ) : null}
            {/*
              THE AGENT'S OWN PANEL (owner, 2026-09-29): its repeat buttons,
              its clients, the door to its dashboard -- the client card's
              counterpart for the agent's thread. A template pressed becomes
              a message in THIS conversation.
            */}
            <AgentAside
              agentId={specialist.id}
              onAsk={prompt => {
                setAgentAsideOpen(false)
                send(prompt)
              }}
              askDisabled={busy || uploading}
              open={agentAsideOpen}
              onClose={() => setAgentAsideOpen(false)}
            />
          </>
        ) : null}
        {client ? (
          <>
            {asideOpen ? (
              <div
                className="chat-aside-backdrop"
                aria-hidden="true"
                onClick={() => setAsideOpen(false)}
              />
            ) : null}
            <ClientAside
              client={client}
              onAsk={text => {
                setAsideOpen(false)
                send(text)
              }}
              askDisabled={busy || uploading}
              open={asideOpen}
              onClose={() => setAsideOpen(false)}
              onName={onClientName}
              agent={helper}
            />
            {queenOpen ? (
              <div
                className="chat-aside-backdrop chat-queen-backdrop"
                aria-hidden="true"
                onClick={() => setQueenOpen(false)}
              />
            ) : null}
            {/* The Queen supervises this client beside the agent
                (QueenPanel.tsx); her tasks land in the queue of the
                specialist chosen here, not the plain assistant's. */}
            <QueenPanel
              key={`queen-${client}`}
              client={client}
              agent={helper}
              open={queenOpen}
              onClose={() => setQueenOpen(false)}
            />
          </>
        ) : null}
      </div>
    </div>
  )
}

export default ChatPage
