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
  holidays: string
  holidaysLead: string
  picks: readonly HolidayPick[]
}

const RU: StudioCopy = {
  title: 'Что сделаем?', // cyrillic-ok
  lead: 'Напиши тему: соберу презентацию или рилс из звёздных частиц. Или просто дай задание.', // cyrillic-ok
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
  holidays: 'К праздникам', // cyrillic-ok
  holidaysLead: 'Готово сразу. Поменяй слова под себя и отправь клиентам.', // cyrillic-ok
  picks: [
    {
      id: 'greeting',
      kind: 'reel',
      name: 'Поздравить клиентов', // cyrillic-ok
      said: 'Праздничный рилс: поздравить клиентов', // cyrillic-ok
      slides: [
        ['', 'С Новым годом и Рождеством!', 'snowflake'], // cyrillic-ok
        [
          'Спасибо',
          'Этот год мы прошли вместе. Спасибо, что выбрали нас.',
          'star',
        ], // cyrillic-ok
        ['Подарок', 'Мы приготовили подарок для тех, кто был рядом.', 'gift'], // cyrillic-ok
        ['Как забрать', 'Напиши мне слово «ПОДАРОК», пришлю сегодня.', 'bell'], // cyrillic-ok
        ['До встречи', 'Тепла дома и смелых планов на новый год.', 'tree'], // cyrillic-ok
      ],
    },
    {
      id: 'magnet',
      kind: 'reel',
      name: 'Подарок за сообщение', // cyrillic-ok
      said: 'Праздничный рилс: подарок за сообщение', // cyrillic-ok
      slides: [
        ['', 'Подарок до 14 января', 'gift'], // cyrillic-ok
        [
          'Что внутри',
          'Короткий чек-лист: семь шагов, чтобы начать год с порядка.',
          'star',
        ], // cyrillic-ok
        [
          'Сколько читать',
          'Три минуты. Первый шаг можно сделать сегодня.',
          'snowflake',
        ], // cyrillic-ok
        ['Как получить', 'Напиши слово «ГОД» в личные сообщения.', 'bell'], // cyrillic-ok
        ['Для друга', 'Перешли тому, кто тоже строит планы.', 'glasses'], // cyrillic-ok
      ],
    },
    {
      id: 'year',
      kind: 'deck',
      name: 'Итоги года', // cyrillic-ok
      said: 'Праздничная презентация: итоги года', // cyrillic-ok
      slides: [
        ['', 'Наш год: итоги и планы', 'glasses'], // cyrillic-ok
        ['Главное', 'Одно дело года, которым мы гордимся. Впиши своё.', 'star'], // cyrillic-ok
        [
          'Клиенты',
          'Сколько людей выбрали нас и за чем они возвращались.',
          'tree',
        ], // cyrillic-ok
        ['Чему научились', 'Одна ошибка и что мы после неё изменили.', 'bell'], // cyrillic-ok
        ['Новый год', 'Одна цель, к которой идём. Идём вместе.', 'snowflake'], // cyrillic-ok
        ['Спасибо', 'Подарок каждому, кто досмотрел: напиши нам.', 'gift'], // cyrillic-ok
      ],
    },
  ],
}

const EN: StudioCopy = {
  title: 'What shall we make?',
  lead: 'Write a subject and get a presentation or a reel of star particles. Or just give a task.',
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
  holidays: 'For the holidays',
  holidaysLead: 'Ready at once. Put your own words in and send it to clients.',
  picks: [
    {
      id: 'greeting',
      kind: 'reel',
      name: 'Greet clients',
      said: 'A holiday reel: greet clients',
      slides: [
        ['', 'Merry Christmas and a Happy New Year!', 'snowflake'],
        ['Thank you', 'We went through this year together. Thank you.', 'star'],
        ['A gift', 'We made a gift for those who stood by us.', 'gift'],
        [
          'How to get it',
          'Send me the word GIFT and it is yours today.',
          'bell',
        ],
        ['See you', 'A warm home and bold plans for the new year.', 'tree'],
      ],
    },
    {
      id: 'magnet',
      kind: 'reel',
      name: 'A gift for a message',
      said: 'A holiday reel: a gift for a message',
      slides: [
        ['', 'A gift until January 14', 'gift'],
        [
          'Inside',
          'A short checklist: seven steps to start the year in order.',
          'star',
        ],
        [
          'How long',
          'Three minutes. The first step fits into today.',
          'snowflake',
        ],
        [
          'How to get it',
          'Send me the word YEAR in a private message.',
          'bell',
        ],
        [
          'For a friend',
          'Pass it on to someone who is planning too.',
          'glasses',
        ],
      ],
    },
    {
      id: 'year',
      kind: 'deck',
      name: 'The year in review',
      said: 'A holiday presentation: the year in review',
      slides: [
        ['', 'Our year: results and plans', 'glasses'],
        [
          'The main thing',
          'One thing we are proud of. Write yours in.',
          'star',
        ],
        [
          'Clients',
          'How many people chose us and what they came back for.',
          'tree',
        ],
        [
          'What we learned',
          'One mistake and what we changed after it.',
          'bell',
        ],
        [
          'Next year',
          'One goal we are walking towards, together.',
          'snowflake',
        ],
        [
          'Thank you',
          'A gift for everyone who watched to the end: write to us.',
          'gift',
        ],
      ],
    },
  ],
}

export const studioCopy = (lang: Lang): StudioCopy => (lang === 'ru' ? RU : EN)
