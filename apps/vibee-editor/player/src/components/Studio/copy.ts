import type {
  CrewId,
  MemberId,
  StudioKind,
  StudioMode,
} from '../../../../packages/vibee-atoms/src/chat-studio'
import type { RunState } from '../../../../packages/vibee-atoms/src/agent-run'
import {
  RUN_MIN,
  STEPS_MAX,
} from '../../../../packages/vibee-atoms/src/spec/agent-run.gen'
import type { Lang } from '@/lib/studio'

export interface HolidayPick {
  id: string
  kind: StudioKind
  name: string
  /** What the chat says the person asked for. */
  said: string
  /** Heading, thought, drawing; the first row is the cover. */
  slides: readonly (readonly [string, string, string])[]
}

/** GODMODE and the field itself. */
export interface WorkCopy {
  title: string
  kinds: Record<'command' | 'read' | 'write' | 'other', string>
  steps: (n: number) => string
  exit: (code: number) => string
  unknown: string
  earlier: (n: number) => string
  clipped: string
  files: (n: number) => string
  notWhole: (n: number) => string
  blocked: Record<string, string>
  pr: string
  prOpen: string
  prOff: string
  prFailed: string
}
export interface RunCopy {
  work: WorkCopy
  states: Record<RunState, string>
  doing: (name: string) => string
  steps: (n: number) => string
  law: string
  stop: string
  answer: string
  send: string
  you: string
  begins: string
  keep: string
  kept: string
  lost: string
  notes: Record<string, string>
  /** The supervisor's line: who fell and who took the step. */
  mended: (from: string, to: string) => string
  watch: string
}

export interface StudioCopy {
  run: RunCopy
  autoHint: string
  toolsHint: string
  onlyHint: string
  drop: string
  uploading: string
  stopIt: string
  /** A deck that came out shorter than was asked for. */
  fewer: (got: number, asked: number) => string
  commands: string
  title: string
  lead: string
  modes: Record<StudioMode, string>
  modeHints: Record<StudioMode, string>
  place: Record<StudioMode, string>
  /** What the agent went over before it answered; and that it does so now. */
  thought: string
  paywall: string
  unlock: string
  thinks: string
  what: string
  to: string
  crew: Record<CrewId, string>
  members: Record<MemberId, string>
  asleep: string
  silent: string
  placeTo: (name: string) => string
  sleeping: (name: string) => string
  faceAsk: (topic: string) => string
  plan: string
  build: string
  drawing: string
  open: string
  save: string
  pictures: string
  share: string
  shared: string
  download: (mb: string) => string
  handing: string
  notSaved: string
  more: string
  another: string
  anotherHint: string
  remove: string
  retry: string
  edits: string
  /** Subjects to begin with: made by the agent from the facts of t27.ai. */
  starts: readonly { name: string; kind: StudioKind; said: string }[]
  holidays: string
  holidaysLead: string
  picks: readonly HolidayPick[]
}

const RU: StudioCopy = {
  fewer: (got, asked) =>
    `Готово слайдов: ${got} из ${asked}. Напишите число ещё раз, и я допишу.`,
  title: 'Что соберём?', // cyrillic-ok
  lead: 'T27 — язык для программ и чипов. Напиши тему: соберу презентацию или рилс для разработчиков.', // cyrillic-ok
  run: {
    states: {
      acting: 'Работает', // cyrillic-ok
      checking: 'Проверяет результат', // cyrillic-ok
      waiting: 'Ждёт твоего ответа', // cyrillic-ok
      done: 'Готово', // cyrillic-ok
      spent: 'Шаги закончились, цель не достигнута', // cyrillic-ok
      failed: 'Не получилось', // cyrillic-ok
      stopped: 'Остановлено', // cyrillic-ok
    },
    doing: name => `${name} делает шаг`, // cyrillic-ok
    steps: n => `Шаг ${n} из ${STEPS_MAX}`, // cyrillic-ok
    law: `До ${STEPS_MAX} шагов и ${RUN_MIN} минут, приложение можно закрыть. Публикации, сообщения людям и траты идут через твоё «да».`, // cyrillic-ok
    stop: 'Остановить', // cyrillic-ok
    answer: 'Ответь, и работа пойдёт дальше', // cyrillic-ok
    send: 'Ответить', // cyrillic-ok
    you: 'Ты', // cyrillic-ok
    begins: 'Запускаю', // cyrillic-ok
    keep: 'Запомнить правило', // cyrillic-ok
    kept: 'Правило запомнено', // cyrillic-ok
    lost: 'Нет связи с сервером, пробую снова.', // cyrillic-ok
    work: {
      title: 'Что сделано', // cyrillic-ok
      kinds: {
        command: 'Команда', // cyrillic-ok
        read: 'Читает', // cyrillic-ok
        write: 'Пишет', // cyrillic-ok
        other: 'Инструмент', // cyrillic-ok
      },
      steps: n => `Шагов: ${n}`, // cyrillic-ok
      exit: code => `код ${code}`, // cyrillic-ok
      unknown: 'код неизвестен', // cyrillic-ok
      earlier: n => `Ещё ${n} строк выше не показаны`, // cyrillic-ok
      clipped: 'Вывод обрезан', // cyrillic-ok
      files: n => `Файлов: ${n}`, // cyrillic-ok
      notWhole: n => `Не целиком показаны файлы: ${n}`, // cyrillic-ok
      blocked: {
        path: 'Нельзя отправить: в изменении есть необычное имя файла или файлы git и GitHub.', // cyrillic-ok
        mode: 'Нельзя отправить: в изменении есть ссылка или подмодуль.', // cyrillic-ok
        secret:
          'Нельзя отправить: в добавленной строке секрет. Убери значение (пусть берётся из окружения) и попроси агента сдать работу ещё раз.', // cyrillic-ok
        'too large': 'Нельзя отправить: изменение слишком большое.', // cyrillic-ok
        'not shown': 'Нельзя отправить: часть изменения здесь не показана.', // cyrillic-ok
        'hidden characters':
          'Нельзя отправить: в изменении есть невидимые символы.', // cyrillic-ok
        'changed since it was shown':
          'Изменение уже другое: смотри новую карточку.', // cyrillic-ok
      },
      pr: 'Открыть черновик PR', // cyrillic-ok
      prOpen: 'Черновик PR открыт', // cyrillic-ok
      prOff: 'GitHub не подключён: нужен ключ владельца на сервере.', // cyrillic-ok
      prFailed: 'PR не открылся', // cyrillic-ok
    },
    notes: {
      running: 'Одна цель уже в работе. Дождись её или останови.', // cyrillic-ok
      admins_only: 'GODMODE открыт владельцу: агенты работают на сервере.', // cyrillic-ok
      unauthorized: 'Войди через Telegram, чтобы запустить GODMODE.', // cyrillic-ok
      judge:
        'Проверяющая модель не ответила. Если карточка ждёт, напиши «дальше».', // cyrillic-ok
      restart: 'Сервер перезапустился посреди шага, продолжаю с этого места.', // cyrillic-ok
      network: 'Нет связи с сервером.', // cyrillic-ok
    },
    mended: (from, to) =>
      from === to
        ? `${from} сбился. Перезапустил, шаг идёт заново.`
        : `${from} не ответил. Шаг взял ${to}.`,
    watch: 'Смотреть браузер',
  },
  autoHint: 'лестница выбирает сама', // cyrillic-ok
  toolsHint: 'TRI с инструментами', // cyrillic-ok
  onlyHint: 'только ответ', // cyrillic-ok
  drop: 'Отпусти файлы здесь', // cyrillic-ok
  uploading: 'Загружаю…', // cyrillic-ok
  stopIt: 'Остановить', // cyrillic-ok
  commands: 'Команды', // cyrillic-ok
  modes: {
    god: 'GODMODE',
    web: 'Браузер', // cyrillic-ok
    auto: 'Задание', // cyrillic-ok
    deck: 'Презентация', // cyrillic-ok
    reel: 'Рилс', // cyrillic-ok
    face: 'Рилс со мной', // cyrillic-ok
  },
  modeHints: {
    auto: 'одна просьба, один ответ', // cyrillic-ok
    god: 'оркестр агентов, до конца', // cyrillic-ok
    web: 'агент работает на сайтах', // cyrillic-ok
    deck: 'из звёздных частиц', // cyrillic-ok
    reel: '9:16, из частиц', // cyrillic-ok
    face: 'твоё лицо и голос', // cyrillic-ok
  },
  thought: 'размышление', // cyrillic-ok
  paywall:
    'Бесплатно здесь презентация из звёздной пыли. Агенты, рилсы и ответы моделей открываются после оплаты.', // cyrillic-ok
  unlock: 'Открыть всё', // cyrillic-ok
  thinks: 'Думаю', // cyrillic-ok
  what: 'Что сделать', // cyrillic-ok
  place: {
    auto: 'Что нужно сделать?', // cyrillic-ok
    god: 'Цель: что должно быть готово?', // cyrillic-ok
    web: 'Что сделать в браузере?', // cyrillic-ok
    deck: 'Тема презентации', // cyrillic-ok
    reel: 'Тема рилса', // cyrillic-ok
    face: 'О чём рассказать?', // cyrillic-ok
  },
  to: 'Кому', // cyrillic-ok
  crew: {
    tri: 'презентации, рилсы, всё приложение', // cyrillic-ok
    hermes: 'поиск, память, поручения', // cyrillic-ok
    dsh: 'код и сервер', // cyrillic-ok
    scientist: 'статьи, доказательства, научный PDF', // cyrillic-ok
  },
  members: {
    builder: 'приложения и боты', // cyrillic-ok
    telegram: 'клиенты, переписка, посты', // cyrillic-ok
  },
  asleep: 'спит', // cyrillic-ok
  silent: 'Ответа нет. Агент на сервере занят или не запущен.', // cyrillic-ok
  placeTo: name => `Написать ${name}`, // cyrillic-ok
  sleeping: name =>
    `${name} сейчас не отвечает из приложения. Напиши TRI, он на месте.`, // cyrillic-ok
  faceAsk: topic =>
    `Сделай рилс с моим аватаром и голосом на тему: ${topic}. Сначала покажи сценарий и цену, запускай только после моего «да».`, // cyrillic-ok
  plan: 'Пишу слайды', // cyrillic-ok
  build: 'Собираю частицы', // cyrillic-ok
  drawing: 'Рисую картинки', // cyrillic-ok
  open: 'Открыть', // cyrillic-ok
  save: 'Сохранить видео', // cyrillic-ok
  pictures: 'Картинки', // cyrillic-ok
  share: 'Поделиться', // cyrillic-ok
  shared: 'Ссылка скопирована', // cyrillic-ok
  download: mb => `Скачать файл, ${mb} МБ`, // cyrillic-ok
  handing: 'Передаю файл', // cyrillic-ok
  notSaved: 'Файл не сохранился. Нажми «Скачать файл» ещё раз.', // cyrillic-ok
  more: 'Формат', // cyrillic-ok
  another: 'Новая с нуля', // cyrillic-ok
  anotherHint: 'следующая строка не правит прошлую', // cyrillic-ok
  remove: 'Убрать', // cyrillic-ok
  retry: 'Повторить', // cyrillic-ok
  edits:
    'Правь словами: «короче», «слайд 2: новый текст», «сделай теплее», «для TikTok».', // cyrillic-ok
  starts: [
    {
      name: 'Что такое T27',
      kind: 'deck',
      said: 'Что такое язык t27 и зачем он разработчику',
    }, // cyrillic-ok
    {
      name: 'Одна спека, много языков',
      kind: 'reel',
      said: 'Одна спека t27, много языков',
    }, // cyrillic-ok
    {
      name: 'Умножитель на FPGA',
      kind: 'deck',
      said: 'Умножитель GF16 на FPGA без DSP-блоков',
    }, // cyrillic-ok
  ],
  holidays: 'К праздникам', // cyrillic-ok
  holidaysLead: 'Готово сразу. Поменяй слова под свой проект.', // cyrillic-ok
  picks: [
    {
      id: 'greeting',
      kind: 'reel',
      name: 'С праздником, разработчики', // cyrillic-ok
      said: 'Праздничный рилс: поздравить разработчиков', // cyrillic-ok
      slides: [
        ['', 'С Новым годом, разработчики!', 'snowflake'], // cyrillic-ok
        [
          'Спасибо',
          'Всем, кто открывал issue, слал патчи и спорил в ревью.',
          'star',
        ], // cyrillic-ok
        [
          'Подарок',
          'Двенадцать курсов и 324 урока: от первой строки до чипа.',
          'gift',
        ], // cyrillic-ok
        [
          'Где',
          'Всё открыто на t27.ai. Первый урок объясняет язык с нуля.',
          'bell',
        ], // cyrillic-ok
        ['Пусть', 'Сборка будет зелёной, а праздники без релизов.', 'tree'], // cyrillic-ok
      ],
    },
    {
      id: 'magnet',
      kind: 'reel',
      name: 'Подарок разработчику', // cyrillic-ok
      said: 'Праздничный рилс: подарок разработчику', // cyrillic-ok
      slides: [
        ['', 'Одна спека. Много языков.', 'star'], // cyrillic-ok
        [
          'Боль',
          'Одна и та же логика живёт в пяти местах и расходится.',
          'bell',
        ], // cyrillic-ok
        [
          'Решение',
          'Правила и проверки пишешь один раз, в коротком файле .t27.',
          'snowflake',
        ], // cyrillic-ok
        [
          'Подарок',
          'Пришлю первый урок и пример спеки, которую можно запустить.',
          'gift',
        ], // cyrillic-ok
        ['Как забрать', 'Напиши в личные сообщения «СПЕКА».', 'glasses'], // cyrillic-ok
      ],
    },
    {
      id: 'year',
      kind: 'deck',
      name: 'Итоги года проекта', // cyrillic-ok
      said: 'Праздничная презентация: итоги года проекта', // cyrillic-ok
      slides: [
        ['', 'Наш год в коде', 'glasses'], // cyrillic-ok
        [
          'Главный релиз',
          'Одна вещь, которую мы выпустили и которой гордимся. Впиши свою.',
          'star',
        ], // cyrillic-ok
        [
          'Сообщество',
          'Кто присылал патчи и какие issue изменили проект.',
          'tree',
        ], // cyrillic-ok
        [
          'Чему научились',
          'Один баг, который научил нас больше всего.',
          'bell',
        ], // cyrillic-ok
        [
          'Дальше',
          'Одна цель на год и первый шаг, к которому можно присоединиться.',
          'snowflake',
        ], // cyrillic-ok
        ['Спасибо', 'Возьми задачу с пометкой good first issue.', 'gift'], // cyrillic-ok
      ],
    },
  ],
}

const EN: StudioCopy = {
  fewer: (got, asked) =>
    `Slides ready: ${got} of ${asked}. Name the number again and I will write the rest.`,
  title: 'What shall we build?',
  lead: 'T27 is a language for programs and chips. Write a subject and get a presentation or a reel for developers.',
  run: {
    states: {
      acting: 'Working',
      checking: 'Checking the result',
      waiting: 'Waiting for you',
      done: 'Done',
      spent: 'Out of steps, the goal is not reached',
      failed: 'It did not work',
      stopped: 'Stopped',
    },
    doing: name => `${name} takes a step`,
    steps: n => `Step ${n} of ${STEPS_MAX}`,
    law: `Up to ${STEPS_MAX} steps and ${RUN_MIN} minutes; the app may be closed. Posts, messages to people and spending wait for your yes.`,
    stop: 'Stop',
    answer: 'Answer, and the work goes on',
    send: 'Answer',
    you: 'You',
    begins: 'Starting',
    keep: 'Remember this rule',
    kept: 'The rule is remembered',
    lost: 'No connection to the server, trying again.',
    work: {
      title: 'What was done',
      kinds: {
        command: 'Command',
        read: 'Reads',
        write: 'Writes',
        other: 'Tool',
      },
      steps: n => `${n} steps`,
      exit: code => `exit ${code}`,
      unknown: 'exit unknown',
      earlier: n => `${n} earlier lines not shown`,
      clipped: 'Output was cut',
      files: n => `${n} files`,
      notWhole: n => `${n} files are not shown whole`,
      blocked: {
        path: 'Cannot be sent: the change holds an unusual file name, or files of git or GitHub.',
        mode: 'Cannot be sent: the change holds a link or a submodule.',
        secret:
          'Cannot be sent: an added line holds a secret. Take the value out (read it from the environment) and ask the agent to report again.',
        'too large': 'Cannot be sent: the change is too large.',
        'not shown': 'Cannot be sent: part of the change is not shown here.',
        'hidden characters':
          'Cannot be sent: the change holds characters a screen does not show.',
        'changed since it was shown':
          'The change is a different one now: see the new card.',
      },
      pr: 'Open a draft pull request',
      prOpen: 'The draft pull request is open',
      prOff: "GitHub is not connected: the server needs the owner's key.",
      prFailed: 'The pull request did not open',
    },
    notes: {
      running: 'One goal is already in work. Wait for it or stop it.',
      admins_only:
        'GODMODE is open to the owner: the agents work on the server.',
      unauthorized: 'Sign in with Telegram to start GODMODE.',
      judge:
        'The checking model gave no answer. If the card waits, write "go on".',
      restart:
        'The server restarted in the middle of a step; going on from there.',
      network: 'No connection to the server.',
    },
    mended: (from, to) =>
      from === to
        ? `${from} broke off. It was started again and the step goes on.`
        : `${from} gave no answer. ${to} took the step.`,
    watch: 'Watch the browser',
  },
  autoHint: 'the ladder chooses',
  toolsHint: 'TRI with its tools',
  onlyHint: 'an answer only',
  drop: 'Drop the files here',
  uploading: 'Uploading…',
  stopIt: 'Stop',
  commands: 'Commands',
  modes: {
    god: 'GODMODE',
    web: 'Browser',
    auto: 'Task',
    deck: 'Presentation',
    reel: 'Reel',
    face: 'Reel with me',
  },
  modeHints: {
    auto: 'one request, one answer',
    god: 'an orchestra of agents, to the end',
    web: 'an agent works on the sites',
    deck: 'of star particles',
    reel: '9:16, of particles',
    face: 'your face and voice',
  },
  thought: 'thoughts',
  paywall:
    'The presentation from star dust is free. Agents, reels and answers of the models open after payment.',
  unlock: 'Open everything',
  thinks: 'Thinking',
  what: 'What to make',
  place: {
    auto: 'What needs doing?',
    god: 'The goal: what should be ready?',
    web: 'What to do in the browser?',
    deck: 'What is the presentation about?',
    reel: 'What is the reel about?',
    face: 'What to talk about?',
  },
  to: 'To',
  crew: {
    tri: 'presentations, reels, the whole app',
    hermes: 'search, memory, errands',
    dsh: 'code and the server',
    scientist: 'papers, proofs, the scientific PDF',
  },
  members: { builder: 'apps and bots', telegram: 'clients, chats, posts' },
  asleep: 'asleep',
  silent: 'No answer. The agent on the server is busy or down.',
  placeTo: name => `Write to ${name}`,
  sleeping: name =>
    `${name} does not answer from the app right now. Write to TRI, it is here.`,
  faceAsk: topic =>
    `Make a reel with my avatar and voice about: ${topic}. First show the script and the price, start only after my yes.`,
  plan: 'Writing the slides',
  build: 'Gathering the particles',
  drawing: 'Drawing the pictures',
  open: 'Open',
  save: 'Save video',
  pictures: 'Pictures',
  share: 'Share',
  shared: 'Link copied',
  download: mb => `Download the file, ${mb} MB`,
  handing: 'Handing the file over',
  notSaved: 'The file was not saved. Press Download once more.',
  more: 'Format',
  another: 'A new one',
  anotherHint: 'the next line does not edit the last',
  remove: 'Remove',
  retry: 'Try again',
  edits:
    'Change it in words: "shorter", "slide 2: new text", "make it warmer", "for TikTok".',
  starts: [
    {
      name: 'What is T27',
      kind: 'deck',
      said: 'What the t27 language is and why a developer needs it',
    },
    {
      name: 'One spec, many languages',
      kind: 'reel',
      said: 'One t27 spec, many languages',
    },
    {
      name: 'A multiplier on an FPGA',
      kind: 'deck',
      said: 'The GF16 multiplier on an FPGA without DSP blocks',
    },
  ],
  holidays: 'For the holidays',
  holidaysLead: 'Ready at once. Put the words of your project in.',
  picks: [
    {
      id: 'greeting',
      kind: 'reel',
      name: 'Greet developers',
      said: 'A holiday reel: greet developers',
      slides: [
        ['', 'Happy New Year, developers!', 'snowflake'],
        [
          'Thank you',
          'Everyone who opened issues, sent patches and argued in reviews.',
          'star',
        ],
        [
          'A gift',
          'Twelve courses and 324 lessons: from the first line to a chip.',
          'gift',
        ],
        [
          'Where',
          'All open on t27.ai. The first lesson starts from zero.',
          'bell',
        ],
        [
          'May',
          'Your build be green and your holidays free of releases.',
          'tree',
        ],
      ],
    },
    {
      id: 'magnet',
      kind: 'reel',
      name: 'A gift for a developer',
      said: 'A holiday reel: a gift for a developer',
      slides: [
        ['', 'One spec. Many languages.', 'star'],
        [
          'The pain',
          'The same logic lives in five places and drifts apart.',
          'bell',
        ],
        [
          'The way',
          'Write rules and checks once, in a short .t27 file.',
          'snowflake',
        ],
        [
          'A gift',
          'I will send the first lesson and a spec you can run.',
          'gift',
        ],
        ['How to get it', 'Send me the word SPEC in a message.', 'glasses'],
      ],
    },
    {
      id: 'year',
      kind: 'deck',
      name: 'The year of the project',
      said: 'A holiday presentation: the year of the project',
      slides: [
        ['', 'Our year in code', 'glasses'],
        [
          'The release',
          'One thing we shipped and are proud of. Write yours in.',
          'star',
        ],
        [
          'Community',
          'Who sent patches and which issues changed the project.',
          'tree',
        ],
        ['What we learned', 'One bug that taught us the most.', 'bell'],
        [
          'Next',
          'One goal for the year and a first step to join.',
          'snowflake',
        ],
        ['Thank you', 'Take a task marked good first issue.', 'gift'],
      ],
    },
  ],
}

export const studioCopy = (lang: Lang): StudioCopy => (lang === 'ru' ? RU : EN)
