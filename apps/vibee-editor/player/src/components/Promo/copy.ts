import type { Lang } from '@/lib/studio'

const RU = {
  title: 'Продвижение', // cyrillic-ok
  offer:
    'Собрал план на неделю: язык T27, сайт, агент и твои боты. Посмотри посты и запусти, дальше я публикую сам.', // cyrillic-ok
  goes: 'Публикую по расписанию от твоего имени.', // cyrillic-ok
  next: 'Дальше', // cyrillic-ok
  gone: 'Вышло', // cyrillic-ok
  kinds: { post: 'Пост', story: 'Сторис' }, // cyrillic-ok
  where: 'Куда публиковать', // cyrillic-ok
  find: 'Показать мои каналы и группы', // cyrillic-ok
  finding: 'Смотрю твои каналы и группы', // cyrillic-ok
  none: 'Нет каналов и групп, где ты админ с правом публикации.', // cyrillic-ok
  stories: 'Сторис в моём профиле', // cyrillic-ok
  connect: 'Подключить Instagram', // cyrillic-ok
  reconnect:
    'Сессия твоего Telegram закончилась. Подключи его ещё раз, и я увижу каналы и группы.', // cyrillic-ok
  start: 'Запустить', // cyrillic-ok
  save: 'Сохранить и запустить', // cyrillic-ok
  change: 'Изменить', // cyrillic-ok
  pause: 'Пауза', // cyrillic-ok
  filming: (n: number, of: number) => `Снимаю материалы: ${n} из ${of}`, // cyrillic-ok
  film: (n: number) => `Снять материалы (${n})`, // cyrillic-ok
  stop: 'Остановить', // cyrillic-ok
  noFilm:
    'Этот браузер не умеет снимать видео. Открой чат в Chrome или Safari.', // cyrillic-ok
  edit: 'Править текст', // cyrillic-ok
  keep: 'Сохранить', // cyrillic-ok
  skip: 'Пропустить', // cyrillic-ok
  now: 'Опубликовать сейчас', // cyrillic-ok
  sure: 'Опубликовать сейчас во все выбранные места?', // cyrillic-ok
  clicks: (n: number) => `переходов: ${n}`, // cyrillic-ok
  more: 'Весь план', // cyrillic-ok
  less: 'Свернуть', // cyrillic-ok
  managers: 'Менеджеры', // cyrillic-ok
  managersLead:
    'Менеджер ведёт такую же фабрику со своего аккаунта. Долю со звёзд платит сам Telegram по партнёрской программе бота.', // cyrillic-ok
  add: 'Добавить', // cyrillic-ok
  user: '@username', // cyrillic-ok
  join: 'Моя партнёрская ссылка', // cyrillic-ok
  joined: 'Партнёрская ссылка подключена', // cyrillic-ok
  errors: {
    managers_only: 'Фабрика открыта владельцу и его менеджерам.', // cyrillic-ok
    places: 'Выбери хотя бы одно место.', // cyrillic-ok
    no_media: 'Не было картинок к этому часу.', // cyrillic-ok
    late: 'Время прошло, пока фабрика стояла.', // cyrillic-ok
    NOT_MY_PLACE: 'Нет права публиковать здесь.', // cyrillic-ok
    CHAT_WRITE_FORBIDDEN: 'Нет права писать здесь.', // cyrillic-ok
    PREMIUM_ACCOUNT_REQUIRED: 'Telegram просит Premium для сторис.', // cyrillic-ok
    STORIES_TOO_MUCH:
      'Лимит активных сторис. Продолжу, когда освободится место.', // cyrillic-ok
    NO_PROGRAM: 'У бота ещё нет партнёрской программы.', // cyrillic-ok
    STARREF_PROGRAM_INVALID: 'У бота ещё нет партнёрской программы.', // cyrillic-ok
    INSTAGRAM_NOT_CONNECTED: 'Instagram не подключён.', // cyrillic-ok
  } as Record<string, string>,
}
export type PromoCopy = typeof RU
const EN: PromoCopy = {
  title: 'Promotion',
  offer:
    'Here is a plan for the week: the language T27, the site, the agent and your bots. Look at the posts and start it, then I publish by myself.',
  goes: 'I publish on schedule in your name.',
  next: 'Next',
  gone: 'Published',
  kinds: { post: 'Post', story: 'Story' },
  where: 'Where to publish',
  find: 'Show my channels and groups',
  finding: 'Looking at your channels and groups',
  none: 'There is no channel or group where you may post as an admin.',
  stories: 'Stories in my profile',
  connect: 'Connect Instagram',
  reconnect:
    'The session of your Telegram has ended. Connect it once more and I will see the channels and groups.',
  start: 'Start',
  save: 'Save and start',
  change: 'Change',
  pause: 'Pause',
  filming: (n, of) => `Filming: ${n} of ${of}`,
  film: n => `Film the material (${n})`,
  stop: 'Stop',
  noFilm: 'This browser cannot film. Open the chat in Chrome or Safari.',
  edit: 'Edit the text',
  keep: 'Save',
  skip: 'Skip',
  now: 'Publish now',
  sure: 'Publish now to every chosen place?',
  clicks: n => `clicks: ${n}`,
  more: 'The whole plan',
  less: 'Less',
  managers: 'Managers',
  managersLead:
    "A manager runs the same factory from an account of their own. The share of Stars is paid by Telegram itself, by the bot's affiliate program.",
  add: 'Add',
  user: '@username',
  join: 'My affiliate link',
  joined: 'The affiliate link is on',
  errors: {
    managers_only: 'The factory is open to the owner and the managers.',
    places: 'Choose at least one place.',
    no_media: 'There were no pictures by that hour.',
    late: 'The hour passed while the factory stood still.',
    NOT_MY_PLACE: 'No right to post here.',
    CHAT_WRITE_FORBIDDEN: 'No right to write here.',
    PREMIUM_ACCOUNT_REQUIRED: 'Telegram asks for Premium to post a story.',
    STORIES_TOO_MUCH: 'Too many active stories. I go on when there is room.',
    NO_PROGRAM: 'The bot has no affiliate program yet.',
    STARREF_PROGRAM_INVALID: 'The bot has no affiliate program yet.',
    INSTAGRAM_NOT_CONNECTED: 'Instagram is not connected.',
  },
}
export const promoCopy = (lang: Lang): PromoCopy => (lang === 'ru' ? RU : EN)
