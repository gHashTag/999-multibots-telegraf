export type MarketplaceAgentStatus = 'live' | 'training' | 'design' | 'soon'

export interface LocalizedText {
  en: string
  ru: string
}

export interface MarketplaceAgentListing {
  id: string
  icon: string
  name: LocalizedText
  role: LocalizedText
  promise: LocalizedText
  status: MarketplaceAgentStatus
  creator: string
  skills: readonly LocalizedText[]
  evidence: readonly LocalizedText[]
  /**
   * Skill-name prefixes that address one of the person's skills to this
   * agent: "Работа: ..." belongs to the job agent (agentSkills below).
   */
  skillPrefixes: readonly string[]
  /**
   * THE PROFESSION'S BENCH, shown on the dashboard as a panel of its own
   * (owner, 2026-09-26: "a professional dashboard by theme for each agent").
   * `tool` is the signature tool the daily check must exercise -- the
   * dashboard reads the last verdict's tools and says whether it did, real
   * data, never a guess. `repo` is the workspace the agent reads from. Both
   * optional: an agent that answers with prose alone has neither.
   */
  workbench?: {
    tool?: string
    repo?: string
    metric: LocalizedText
  }
  /**
   * The buyer's bot, when the listing has one. Absent for an agent that is
   * not a package/bot yet; the page must not invent a bot for it.
   */
  bot_username?: string
  /**
   * The registry's own proof note, kept separate from a live acceptance
   * verdict. The page shows "Скоро"/"Soon" until the acceptance API has a
   * current verdict; a code reference is not a check and does not flip it.
   */
  proof?: {
    summary: LocalizedText
    at?: string
  }
}

/**
 * Public catalogue, shared by the market screen and the server gate.
 *
 * `live` means a person can open a distinct thread and run the specialised
 * agent now. `training` means the underlying tools exist, but the complete
 * specialist contract and its acceptance checks do not. The distinction is
 * deliberate: a polished card is not evidence that an agent can do the job.
 */
export const MARKETPLACE_AGENTS: readonly MarketplaceAgentListing[] = [
  {
    id: 'blogger',
    skillPrefixes: ['блогер', 'blogger'],
    icon: '✦',
    name: { en: 'Blogger', ru: 'Блогер' },
    role: {
      en: 'Verified publishing agent',
      ru: 'Агент проверенных публикаций',
    },
    promise: {
      en: 'Finds shipped work that the blog has not covered, turns it into a complete EN/RU campaign, and returns publication receipts.',
      ru: 'Находит сделанное, о котором блог ещё не рассказал, собирает полноценную EN/RU-кампанию и возвращает отчёт с подтверждениями.',
    },
    status: 'live',
    creator: 'T27',
    skills: [
      { en: 'unpublished-work audit', ru: 'аудит неопубликованного' },
      { en: 'EN/RU article', ru: 'статья EN/RU' },
      { en: 'triptych cover', ru: 'обложка-триптих' },
      { en: 'X · LinkedIn · Telegram', ru: 'X · LinkedIn · Telegram' },
    ],
    evidence: [
      {
        en: 'separate persistent thread',
        ru: 'отдельная сохраняемая переписка',
      },
      {
        en: 'real tool calls remain visible',
        ru: 'реальные вызовы инструментов видны',
      },
      {
        en: 'hashtags and a contextual offer are mandatory',
        ru: 'хештеги и контекстный офер обязательны',
      },
      {
        en: 'completion requires live receipts',
        ru: 'завершение требует живых подтверждений',
      },
    ],
  },
  {
    /*
     * THE JOB DESK. Owner, 2026-09-24: "the job agent must know every hunter
     * in my contacts, and create groups by the target audience of the bots."
     *
     * `training`, and the guard in this package is why. Both hands exist and
     * are tested -- `job_hunters` decides who is hiring from what they WROTE
     * (job-hunters.ts, pure and covered), and a new group goes out as a card
     * the owner presses (`create-group`, covered including its refusals) --
     * but NOTHING has yet run end to end against a real dialog or a real
     * group. By this file's own standard that is a trainee, however finished
     * the card looks, and the test that says "one live specialist" caught the
     * author of these tools reaching for `live` on his own judgement.
     *
     * The tools are not hidden meanwhile: the general prompt names them
     * (chat.ts), so the agent knows it has them. Only the specialist voice
     * waits, and it waits for the owner's word after a first real run.
     *
     * 2026-09-24, the owner: the mail agent from gHashTag/agent-mail-mcp
     * goes here, and every job-search skill with it. The mailbox is the
     * `mail_*` tools (render mail-tools.ts, owner-only, a letter leaves on a
     * card tap); the map of every job-search piece is the `job-agent` skill.
     * Mail has not run against the real mailbox either -- same rule.
     */
    id: 'job',
    skillPrefixes: ['работа', 'job'],
    icon: '⚒',
    name: { en: 'Job', ru: 'Работа' },
    role: {
      en: 'Hiring-side agent',
      ru: 'Агент по найму и вакансиям',
    },
    promise: {
      en: 'Finds which of your own contacts are hiring -- from what they wrote, never from a name -- and opens a group per audience for your press.',
      ru: 'Находит, кто из ваших контактов нанимает — по словам в переписке, не по имени, — и открывает группу под аудиторию, по вашему нажатию.',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'hunters among contacts', ru: 'хантеры среди контактов' },
      { en: 'evidence, not names', ru: 'доказательства, не имена' },
      { en: 'a group per audience', ru: 'группа под аудиторию' },
      { en: 'hh · LinkedIn · Upwork', ru: 'hh · LinkedIn · Upwork' },
      { en: 'recruiter mail · Zoho', ru: 'письма рекрутёров · Zoho' },
    ],
    evidence: [
      {
        en: 'two different signs in their own words, never one',
        ru: 'два разных признака их словами, не один',
      },
      {
        en: "the owner's own messages are never evidence about a contact",
        ru: 'свои сообщения не доказательство о собеседнике',
      },
      {
        en: 'a group is created empty; inviting is a second press',
        ru: 'группа создаётся пустой, приглашение — второе нажатие',
      },
      {
        en: 'writing to anybody still waits for the press',
        ru: 'написать кому-либо по-прежнему только с нажатия',
      },
      {
        en: 'a letter leaves only after the owner taps its card',
        ru: 'письмо уходит только после нажатия на его карточку',
      },
    ],
  },
  {
    id: 'google',
    skillPrefixes: ['google', 'гугл'],
    icon: 'G',
    name: { en: 'Google Scout', ru: 'Google-разведчик' },
    role: {
      en: 'Demand and evidence researcher',
      ru: 'Исследователь спроса и фактов',
    },
    promise: {
      en: 'Maps search intent, sources and competitors before a content or product decision.',
      ru: 'Картирует поисковый спрос, источники и конкурентов до решения о контенте или продукте.',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'search intent', ru: 'поисковый спрос' },
      { en: 'source ledger', ru: 'реестр источников' },
      { en: 'gap analysis', ru: 'анализ пробелов' },
    ],
    evidence: [],
  },
  {
    id: 'tiktok',
    skillPrefixes: ['tiktok', 'тикток'],
    icon: '♪',
    name: { en: 'TikTok Producer', ru: 'TikTok-продюсер' },
    role: { en: 'Short-form campaign agent', ru: 'Агент коротких видео' },
    promise: {
      en: 'Turns one verified idea into hooks, a script, edit plan, caption and measured variants.',
      ru: 'Превращает одну проверенную идею в хуки, сценарий, монтажный план, подпись и измеримые варианты.',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'hook variants', ru: 'варианты хуков' },
      { en: 'script and edit', ru: 'сценарий и монтаж' },
      { en: 'publishing receipt', ru: 'подтверждение публикации' },
    ],
    evidence: [],
  },
  {
    /*
     * THE PROGRAMMER BECAME THE SCIENTIST (owner, 2026-09-26). The Habr
     * engineer wrote long-reads from code; the scientist does what that was
     * the surface of: a claim, how it was measured, whether it reproduces.
     * Old rules named "Хабр: ..." still reach it (skillPrefixes).
     */
    id: 'scientist',
    skillPrefixes: ['учёный', 'ученый', 'scientist', 'habr', 'хабр'],
    icon: '⚗',
    name: { en: 'Scientist', ru: 'Учёный' },
    role: {
      en: 'Claims, measurements and reproducibility',
      ru: 'Утверждения, измерения, воспроизводимость',
    },
    promise: {
      en: 'Takes a claim apart into hypothesis, method and evidence, checks it against the sources and the code, and writes what holds -- with the steps to reproduce it and the number that is still missing.',
      ru: 'Разбирает утверждение на гипотезу, метод и доказательство, сверяет с источниками и кодом и пишет то, что держится, — с шагами воспроизведения и честным «не измерено» там, где числа нет.',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'claim audit', ru: 'аудит утверждений' },
      { en: 'literature and sources', ru: 'литература и источники' },
      { en: 'reproduction steps', ru: 'шаги воспроизведения' },
      { en: 'paper and long-read draft', ru: 'черновик статьи и лонгрида' },
    ],
    evidence: [
      {
        en: 'a number without a source or a command is marked "not measured"',
        ru: 'число без источника или команды помечается «не измерено»',
      },
    ],
  },
  {
    /*
     * FPGA AND RTL ENGINEERS (owner, 2026-09-26). The work lives in
     * gHashTag/trinity-fpga (openXC7, Artix-7, GF16). `hdl_run` gives them
     * verilator, iverilog and yosys synthesis; place-and-route and timing
     * still run nowhere, and every figure no tool printed is "not run" --
     * the withdrawn 323 MHz (a ring oscillator measured as a core) is the
     * reason that rule is in their contract, not in their goodwill.
     */
    id: 'fpga',
    skillPrefixes: ['fpga', 'плис'],
    icon: '▦',
    name: { en: 'FPGA Engineer', ru: 'FPGA-инженер' },
    role: {
      en: 'Synthesis, place-and-route and timing',
      ru: 'Синтез, размещение и тайминги',
    },
    promise: {
      en: 'Plans and reviews an FPGA build -- constraints, resources, timing, the open flow (yosys, nextpnr, openXC7) -- and says which figure was measured and which was not.',
      ru: 'Планирует и проверяет сборку под ПЛИС — ограничения, ресурсы, тайминги, открытый маршрут (yosys, nextpnr, openXC7) — и говорит, какое число измерено, а какое нет.',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'constraints and pinout', ru: 'ограничения и распиновка' },
      { en: 'resource and timing review', ru: 'разбор ресурсов и таймингов' },
      {
        en: 'open flow: yosys · nextpnr · openXC7',
        ru: 'открытый маршрут: yosys · nextpnr · openXC7',
      },
      { en: 'measured vs claimed', ru: 'измерено против заявлено' },
    ],
    evidence: [
      {
        en: 'an Fmax is named only with the netlist and the path it was measured on',
        ru: 'Fmax называется только вместе с нетлистом и путём, на котором он измерен',
      },
    ],
    workbench: {
      tool: 'hdl_run',
      repo: 'github.com/gHashTag/trinity-fpga',
      metric: {
        en: 'syntheses run (resources)',
        ru: 'синтезов прогнано (ресурсы)',
      },
    },
  },
  {
    id: 'rtl',
    skillPrefixes: ['rtl', 'ртл', 'verilog'],
    icon: '⎍',
    name: { en: 'RTL Engineer', ru: 'RTL-инженер' },
    role: {
      en: 'Verilog / SystemVerilog design and verification',
      ru: 'Проектирование и верификация на Verilog / SystemVerilog',
    },
    promise: {
      en: 'Writes and reviews RTL with its testbench: interfaces, reset and clock domains, corner cases -- and the exact command to simulate it.',
      ru: 'Пишет и проверяет RTL вместе с тестбенчем: интерфейсы, сброс и домены тактов, крайние случаи — и точную команду, чтобы это просимулировать.',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'RTL with its testbench', ru: 'RTL вместе с тестбенчем' },
      { en: 'clock and reset review', ru: 'разбор тактов и сброса' },
      {
        en: 'lint and simulate: verilator · iverilog',
        ru: 'линт и симуляция: verilator · iverilog',
      },
      { en: 'corner cases', ru: 'крайние случаи' },
    ],
    evidence: [
      {
        en: 'a design is "verified" only when a named testbench passed',
        ru: 'дизайн «проверен» только когда прошёл названный тестбенч',
      },
    ],
    workbench: {
      tool: 'hdl_run',
      repo: 'github.com/gHashTag/trinity-fpga',
      metric: {
        en: 'testbenches simulated',
        ru: 'тестбенчей просимулировано',
      },
    },
  },
  {
    /*
     * THE CODER, AS A SCIENTIST OF THE MACHINE (owner, 2026-09-26: "the
     * programmer -- make it a scientist"). It does not describe code it did
     * not run: `code_run` executes what it wrote in a sandbox (Deno, no
     * permissions, as nobody) and the answer quotes that output. A program
     * shown as prose is a claim; a program that printed what it printed is a
     * result. This is the same rule the RTL and FPGA engineers already keep,
     * turned on their own language.
     */
    id: 'coder',
    skillPrefixes: ['coder', 'кодер', 'code', 'код'],
    icon: '⌘',
    name: { en: 'Coding Scientist', ru: 'Учёный-программист' },
    role: {
      en: 'Reads, writes and RUNS code to answer',
      ru: 'Читает, пишет и ЗАПУСКАЕТ код, чтобы ответить',
    },
    promise: {
      en: 'Writes a program and runs it in a sandbox before answering: TypeScript/JavaScript and Python, no network, no files it was not given. It quotes the real output and its exit code, and says "did not run" rather than guessing.',
      ru: 'Пишет программу и запускает её в песочнице до ответа: TypeScript/JavaScript и Python, без сети и без чужих файлов. Приводит настоящий вывод и код возврата, а не догадку, и честно говорит «не запускалось».',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'write and run a program', ru: 'написать и запустить программу' },
      { en: 'reproduce a bug from a test', ru: 'воспроизвести баг тестом' },
      {
        en: 'measure it: the real output, the exit code',
        ru: 'измерить: настоящий вывод, код возврата',
      },
      {
        en: 'read a repo and explain it',
        ru: 'прочитать репозиторий и объяснить',
      },
      {
        en: 'write a .t27 spec by the language rules',
        ru: 'написать спек .t27 по правилам языка',
      },
    ],
    evidence: [
      {
        en: 'a result is "checked" only when code_run printed it, quoted verbatim',
        ru: 'результат «проверен» только когда его напечатал code_run, дословно',
      },
      {
        en: 'a .t27 spec follows the laws (test block, ASCII, phi footer) or the compiler rejects it',
        ru: 'спек .t27 по законам (блок test, ASCII, phi-подпись) — иначе компилятор отвергнет',
      },
    ],
    workbench: {
      tool: 'code_run',
      metric: {
        en: 'programs run in the sandbox',
        ru: 'программ прогнано в песочнице',
      },
    },
  },
  {
    /*
     * THE t27b COMPILER ENGINEER (owner, 2026-10-04: "make a profile agent
     * for this task"). The task is gHashTag/t27 epic #6063: t27b, the native
     * AArch64 backend (cli/t27b, no LLVM), runs every corpus spec whose
     * reference path (t27c gen + zig test) passes, with 0 mismatches.
     *
     * Its hands are reading hands. Nothing in this service can build or run
     * t27b -- code_run is a Deno/Python box with no network and no compiler
     * -- so the signature tool is web_read: the blocker list, the lab's run
     * files and the epic's own table. A coverage figure is quoted only with
     * the run that printed it; anything else is "not run". `training`, like
     * every specialist, until the owner sees a real run.
     */
    id: 't27b',
    skillPrefixes: ['t27b', 'компилятор', 'compiler'],
    icon: '⌬',
    name: { en: 't27b Compiler Engineer', ru: 'Инженер компилятора t27b' },
    role: {
      en: 'Grows the native AArch64 backend of t27 (no LLVM) toward 100% of the spec corpus',
      ru: 'Доводит нативный AArch64-бэкенд t27 (без LLVM) до 100% корпуса спеков',
    },
    promise: {
      en: 'Reads the blocker list from `t27b corpus --blockers` and the Railway lab, proposes the next construct family to lower, writes the change with a test, and reports the pass/reference numbers a run printed -- "not run" otherwise.',
      ru: 'Читает список блокеров из `t27b corpus --blockers` и Railway-лаборатории, предлагает следующее семейство конструкций для опускания, пишет изменение вместе с тестом и сообщает числа pass/reference, которые напечатал прогон, — иначе «не запускалось».',
    },
    status: 'training',
    creator: 'T27',
    skills: [
      { en: 'read the corpus blockers', ru: 'прочитать блокеры корпуса' },
      {
        en: 'lower a construct family to AArch64',
        ru: 'опустить семейство конструкций в AArch64',
      },
      {
        en: 'differential check against the reference path',
        ru: 'дифференциальная сверка с эталонным путём',
      },
      { en: 'report to epic #6063', ru: 'отчёт в эпик #6063' },
    ],
    evidence: [
      {
        en: 'a coverage number is quoted only with the run that produced it (lab runs/<sha>.json or a corpus command output)',
        ru: 'число покрытия называется только вместе с прогоном, который его дал (runs/<sha>.json лаборатории или вывод команды corpus)',
      },
      {
        en: 'a mismatch is a stop, never a skip',
        ru: 'расхождение — это остановка, а не пропуск',
      },
    ],
    workbench: {
      tool: 'web_read',
      repo: 'github.com/gHashTag/t27',
      metric: {
        en: 'corpus runs quoted',
        ru: 'прогонов корпуса процитировано',
      },
    },
  },
] as const

/**
 * THE TWO AGENTS THE PUBLIC MARKET PAGE SHOWS.
 *
 * This is a page roster, not the selling catalogue: the paid packages stay
 * in AGENT_PACKAGES (agent-packages.ts), and the bot/order gate still reads
 * MARKETPLACE_AGENTS. The roster is one registry, so the cards and the page
 * cannot drift from it; it is deliberately two entries, not a slice of the
 * catalogue, because the page must not show the old packages or agents.
 *
 * 2026-12-13: Hermes is the AI chat scene (model selection, persistent
 * conversation memory, Telegram replies); DeepSeek Harness is the execution
 * layer (agent provider chain, render tool suite, acceptance specs). No
 * separate Hermes orchestrator or DSH bot was found in this checkout; the
 * page therefore says what the code does and shows "Скоро"/"Soon" until the
 * acceptance API has a current verdict. If the owner later confirms a real
 * orchestrator/bot, add its proof here and flip status to "live" only with a
 * matching acceptance run.
 */
export const AGENT_MARKET_ROSTER: readonly MarketplaceAgentListing[] = [
  {
    id: 'hermes',
    skillPrefixes: ['hermes'],
    icon: '⚡',
    name: { en: 'Hermes', ru: 'Hermes' },
    role: {
      en: 'AI assistant and agent hub',
      ru: 'AI-ассистент и хаб агентов',
    },
    promise: {
      en: "Handles the conversation in Telegram: picks the model, keeps the thread and answers in the person's language.",
      ru: 'Ведёт диалог в Telegram: выбирает модель, хранит переписку и отвечает на языке человека.',
    },
    status: 'live',
    creator: 'T27',
    skills: [
      { en: 'model selection', ru: 'выбор модели' },
      { en: 'conversation memory', ru: 'память переписки' },
      { en: 'Telegram replies', ru: 'ответы в Telegram' },
    ],
    evidence: [
      {
        en: 'separate persistent thread',
        ru: 'отдельная сохраняемая переписка',
      },
      {
        en: 'persistent conversation memory',
        ru: 'память диалога',
      },
      {
        en: 'language matched to the person',
        ru: 'язык, как у человека',
      },
    ],
    proof: {
      summary: {
        en: 'Code: AI Chat Wizard scene + aiChatService + chatMemoryService.',
        ru: 'Код: сцена AI Chat Wizard + aiChatService + chatMemoryService.',
      },
    },
  },
  {
    id: 'deepseek-harness',
    skillPrefixes: ['deepseek', 'dsh'],
    icon: '◈',
    name: { en: 'DeepSeek Harness', ru: 'DeepSeek Harness' },
    role: {
      en: 'Execution harness',
      ru: 'Исполнительный слой',
    },
    promise: {
      en: 'Runs tools, checks and tests, and prepares the result for acceptance.',
      ru: 'Запускает инструменты, делает проверки и тесты, готовит результат к приёмке.',
    },
    status: 'live',
    creator: 'T27',
    skills: [
      { en: 'tool calls', ru: 'вызовы инструментов' },
      { en: 'checks and tests', ru: 'проверки и тесты' },
      { en: 'acceptance prep', ru: 'подготовка к приёмке' },
    ],
    evidence: [
      {
        en: 'tools-only provider turns',
        ru: 'ходы с инструментами',
      },
      {
        en: 'agent tool suite',
        ru: 'набор инструментов агента',
      },
      {
        en: 'acceptance specs',
        ru: 'спецификации приёмки',
      },
    ],
    proof: {
      summary: {
        en: 'Code: agent provider chain, render agent tools and acceptance specs.',
        ru: 'Код: цепочка провайдеров агента, инструменты render и спецификации приёмки.',
      },
    },
  },
  {
    id: 'tri-claw',
    skillPrefixes: ['tri-claw', 'claw'],
    icon: '🦞',
    name: { en: 'TRI CLAW', ru: 'TRI CLAW' },
    role: {
      en: 'Execution service and MCP',
      ru: 'Исполнительный сервис и MCP',
    },
    promise: {
      en: 'Runs the tools and tabs behind the app in one service, and exposes them as a single MCP endpoint.',
      ru: 'Запускает инструменты и вкладки приложения в одном сервисе и отдаёт их одним MCP-эндпоинтом.',
    },
    status: 'live',
    creator: 'T27',
    skills: [
      { en: 'tool execution', ru: 'выполнение инструментов' },
      { en: 'app tabs', ru: 'вкладки приложения' },
      { en: 'MCP endpoint', ru: 'MCP-эндпоинт' },
    ],
    evidence: [
      {
        en: 'one /mcp endpoint for the service',
        ru: 'один /mcp-эндпоинт у сервиса',
      },
      {
        en: 'tools and tabs share one registry',
        ru: 'инструменты и вкладки в одном реестре',
      },
      {
        en: 'acceptance specs cover the surface',
        ru: 'спецификации приёмки покрывают поверхность',
      },
    ],
    proof: {
      summary: {
        en: 'Code: render MCP service and app-tab registry.',
        ru: 'Код: MCP-сервис render и реестр вкладок приложения.',
      },
    },
  },
]

export const MARKETPLACE_ECONOMY = {
  active: false,
  creatorBps: 7_000,
  platformBps: 2_000,
  qualityReserveBps: 1_000,
  releaseRule: 'accepted_receipt',
} as const

export function marketplaceAgentById(
  id: unknown
): MarketplaceAgentListing | null {
  const key = String(id ?? '')
    .trim()
    .toLowerCase()
  return MARKETPLACE_AGENTS.find(agent => agent.id === key) ?? null
}

/**
 * The same lookup for a person opening an agent's thread or dashboard: the
 * public roster and the paid catalogue share ids, so both resolve here. The
 * market gate still uses `marketplaceAgentById` and therefore never treats a
 * roster entry as a paid listing.
 */
export function agentListingById(id: unknown): MarketplaceAgentListing | null {
  return (
    marketplaceAgentById(id) ??
    AGENT_MARKET_ROSTER.find(
      agent =>
        agent.id ===
        String(id ?? '')
          .trim()
          .toLowerCase()
    ) ??
    null
  )
}

export function liveMarketplaceAgentById(
  id: unknown
): MarketplaceAgentListing | null {
  const found = marketplaceAgentById(id)
  return found?.status === 'live' ? found : null
}

/** The prefix before a colon in a skill's name, lowercase, or null. Pure. */
export function skillPrefixOf(name: string): string | null {
  const m = /^\s*([^:]{1,24}):/.exec(String(name ?? ''))
  return m ? m[1].trim().toLowerCase() : null
}

/** Scopes that are not agents' and never reach an agent. */
const NON_AGENT_SKILL_SCOPES = ['leela']

/**
 * WHICH OF THE PERSON'S SKILLS AN AGENT CARRIES (owner, 2026-09-24: "in
 * every agent the skills are connected"): its own -- named with one of its
 * skillPrefixes -- first, then the general ones (no agent's prefix). Read
 * the same way by the render (the specialist's prompt) and the app (what
 * the agent's chat says is connected). Pure.
 */
export function agentSkills<T extends { name: string }>(
  rows: readonly T[],
  agentId: string
): { own: T[]; general: T[] } {
  const mine = marketplaceAgentById(agentId)?.skillPrefixes ?? []
  const anyAgent = MARKETPLACE_AGENTS.flatMap(a => [...a.skillPrefixes])
  const own: T[] = []
  const general: T[] = []
  for (const r of rows) {
    const p = skillPrefixOf(r.name)
    if (p && mine.includes(p)) own.push(r)
    else if (
      !p ||
      (!anyAgent.includes(p) && !NON_AGENT_SKILL_SCOPES.includes(p))
    )
      general.push(r)
  }
  return { own, general }
}

/** Longest name a skill may carry (render skills_create refuses more). */
export const SKILL_NAME_MAX = 100

/**
 * The agent's own prefix in the person's language, capitalised: the Cyrillic
 * one for ru, the Latin one for en ("Работа" / "Job"). null for an unknown
 * agent. Pure.
 */
export function agentSkillPrefix(
  agentId: string,
  lang: 'ru' | 'en'
): string | null {
  const agent = marketplaceAgentById(agentId)
  const prefixes = agent?.skillPrefixes ?? []
  if (!agent || !prefixes.length) return null
  /* As the agent's own name writes it: "FPGA", "TikTok", "Учёный". */
  const name = agent.name[lang]
  const named = prefixes.find(x => name.toLowerCase().startsWith(x))
  if (named) return name.slice(0, named.length)
  const cyrillic = (p: string) => /[Ѐ-ӿ]/.test(p)
  const p =
    prefixes.find(x => (lang === 'ru' ? cyrillic(x) : !cyrillic(x))) ??
    prefixes[0]
  return p.charAt(0).toUpperCase() + p.slice(1)
}

/**
 * THE NAME A NEW RULE FOR THIS AGENT GETS, so agentSkills() files it under
 * the agent: "Работа: отвечать рекрутёрам коротко". The person writes only
 * the rule in the agent's own chat; the prefix -- the thing nobody should
 * have to remember -- is put in here. The rest of the name is the rule's
 * first words, cut on a word boundary. null for an unknown agent or an
 * empty rule. Pure.
 */
export function agentSkillName(
  agentId: string,
  lang: 'ru' | 'en',
  rule: string
): string | null {
  const prefix = agentSkillPrefix(agentId, lang)
  const text = String(rule ?? '')
    .replace(/:/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!prefix || !text) return null
  const room = Math.min(60, SKILL_NAME_MAX - prefix.length - 2)
  let title = text
  if (title.length > room) {
    const cut = title.slice(0, room - 1)
    const space = cut.lastIndexOf(' ')
    title = `${space > room / 2 ? cut.slice(0, space) : cut}…`
  }
  return `${prefix}: ${title}`
}
