import type {
  CrewId,
  StudioKind,
  StudioMode,
} from '../../../../packages/vibee-atoms/src/chat-studio'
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

export interface StudioCopy {
  title: string
  lead: string
  modes: Record<StudioMode, string>
  modeHints: Record<StudioMode, string>
  place: Record<StudioMode, string>
  what: string
  to: string
  crew: Record<CrewId, string>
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
  title: 'Что соберём?', // cyrillic-ok
  lead: 'T27 — язык для программ и чипов. Напиши тему: соберу презентацию или рилс для разработчиков.', // cyrillic-ok
  modes: {
    auto: 'Задание', // cyrillic-ok
    deck: 'Презентация', // cyrillic-ok
    reel: 'Рилс', // cyrillic-ok
    face: 'Рилс со мной', // cyrillic-ok
  },
  modeHints: {
    auto: 'TRI сделает сам', // cyrillic-ok
    deck: 'из звёздных частиц', // cyrillic-ok
    reel: '9:16, из частиц', // cyrillic-ok
    face: 'твоё лицо и голос', // cyrillic-ok
  },
  what: 'Что сделать', // cyrillic-ok
  place: {
    auto: 'Что нужно сделать?', // cyrillic-ok
    deck: 'Тема презентации', // cyrillic-ok
    reel: 'Тема рилса', // cyrillic-ok
    face: 'О чём рассказать?', // cyrillic-ok
  },
  to: 'Кому', // cyrillic-ok
  crew: {
    tri: 'презентации, рилсы, всё приложение', // cyrillic-ok
    hermes: 'поиск, память, поручения', // cyrillic-ok
    dsh: 'код и сервер', // cyrillic-ok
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
  title: 'What shall we build?',
  lead: 'T27 is a language for programs and chips. Write a subject and get a presentation or a reel for developers.',
  modes: {
    auto: 'Task',
    deck: 'Presentation',
    reel: 'Reel',
    face: 'Reel with me',
  },
  modeHints: {
    auto: 'TRI does it',
    deck: 'of star particles',
    reel: '9:16, of particles',
    face: 'your face and voice',
  },
  what: 'What to make',
  place: {
    auto: 'What needs doing?',
    deck: 'What is the presentation about?',
    reel: 'What is the reel about?',
    face: 'What to talk about?',
  },
  to: 'To',
  crew: {
    tri: 'presentations, reels, the whole app',
    hermes: 'search, memory, errands',
    dsh: 'code and the server',
  },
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
