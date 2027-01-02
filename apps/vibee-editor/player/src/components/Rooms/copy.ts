import type { RoomAgent } from '../../../../packages/vibee-atoms/src/team-rooms'
import { AGENT_READS_LAST } from '../../../../packages/vibee-atoms/src/spec/team-rooms.gen'
import type { PartId } from '../../../../packages/vibee-atoms/src/room-parts'
import type { Lang } from '@/lib/studio'

export interface RoomCopy {
  teams: string
  team: string
  toTeam: string
  newRoom: string
  roomName: string
  create: string
  add: string
  username: string
  call: string
  sent: (name: string) => string
  byHand: (name: string) => string
  write: string
  already: (name: string) => string
  calls: (by: string | null | undefined, room: string) => string
  accept: string
  decline: string
  waiting: string
  remove: string
  leave: string
  unsay: string
  you: string
  place: string
  placeTo: (name: string) => string
  agents: Record<RoomAgent, string>
  hears: string
  thinks: (name: string) => string
  empty: string
  gone: string
  back: string
  privacy: string
  parts: {
    title: string
    names: Record<PartId, string>
    attach: string
    detach: string
    attached: string
    run: string
    runSure: (name: string) => string
    started: (name: string) => string
    ownName: string
    find: string
    loading: string
    none: string
    notFit: string
    onlySee: string
    openTeam: string
    errors: Record<string, string>
  }
  workspace: {
    title: string
    view: string
    preview: string
    code: string
    files: string
    addFile: string
    fileName: string
    create: string
    save: string
    saving: string
    saved: string
    failed: string
    reset: string
    restore: string
    restoring: string
    restored: string
    versions: string
    dirty: string
    apps: string
    errors: Record<string, string>
  }
  law: readonly string[]
  errors: Record<string, string>
}

const RU: RoomCopy = {
  teams: 'Команды', // cyrillic-ok
  team: 'Команда', // cyrillic-ok
  toTeam: 'Команде', // cyrillic-ok
  newRoom: 'Новый чат команды', // cyrillic-ok
  roomName: 'Название', // cyrillic-ok
  create: 'Создать', // cyrillic-ok
  add: 'Добавить человека', // cyrillic-ok
  username: 'Юзернейм в Telegram', // cyrillic-ok
  call: 'Пригласить', // cyrillic-ok
  sent: name => `Приглашение для ${name} ушло в Telegram.`, // cyrillic-ok
  byHand: name =>
    `${name} ещё не писал нашему боту, поэтому бот не может написать первым. Отправь приглашение сам, текст готов.`, // cyrillic-ok
  write: 'Написать в Telegram', // cyrillic-ok
  already: name => `${name} уже в чате.`, // cyrillic-ok
  calls: (by, room) => `${by || 'T27'} зовёт тебя в чат «${room}»`, // cyrillic-ok
  accept: 'Войти', // cyrillic-ok
  decline: 'Отказаться', // cyrillic-ok
  waiting: 'ждём ответа', // cyrillic-ok
  remove: 'Убрать из чата', // cyrillic-ok
  leave: 'Выйти из чата', // cyrillic-ok
  unsay: 'Удалить', // cyrillic-ok
  you: 'ты', // cyrillic-ok
  place: 'Сообщение команде', // cyrillic-ok
  placeTo: name => `Поручить ${name}`, // cyrillic-ok
  agents: {
    tri: 'ответит всей команде', // cyrillic-ok
    builder: 'соберёт приложение или бота', // cyrillic-ok
    hermes: 'поиск и поручения, твоя строка', // cyrillic-ok
    dsh: 'код и сервер, твоя строка', // cyrillic-ok
  },
  hears: 'Видят люди, агенты не отвечают', // cyrillic-ok
  thinks: name => `${name} отвечает`, // cyrillic-ok
  empty: 'Здесь пока тихо. Напиши команде или поручи дело агенту.', // cyrillic-ok
  gone: 'Такого чата нет или тебя в нём нет.', // cyrillic-ok
  back: 'К своим чатам', // cyrillic-ok
  privacy: 'Кто что видит', // cyrillic-ok
  parts: {
    title: 'Что подключено', // cyrillic-ok
    names: {
      skills: 'Скиллы', // cyrillic-ok
      crons: 'Расписания', // cyrillic-ok
      agents: 'Агенты', // cyrillic-ok
      functions: 'Функции', // cyrillic-ok
      tools: 'Инструменты', // cyrillic-ok
      providers: 'Провайдеры', // cyrillic-ok
    },
    attach: 'Подключить', // cyrillic-ok
    detach: 'Отключить', // cyrillic-ok
    attached: 'подключено', // cyrillic-ok
    run: 'Запустить', // cyrillic-ok
    runSure: name => `Запустить «${name}» на сервере сейчас?`, // cyrillic-ok
    started: name => `Запущено: ${name}`, // cyrillic-ok
    ownName: 'Имя под вашим брендом', // cyrillic-ok
    find: 'Найти', // cyrillic-ok
    loading: 'Загружаю…', // cyrillic-ok
    none: 'Здесь пока пусто', // cyrillic-ok
    notFit: 'Для чата команды недоступно', // cyrillic-ok
    onlySee: 'Подключает владелец чата', // cyrillic-ok
    openTeam: 'Чтобы подключить, откройте чат команды', // cyrillic-ok
    errors: {
      admins_only: 'Только для администраторов', // cyrillic-ok
      owner_only: 'Подключает владелец чата', // cyrillic-ok
      not_for_a_room: 'Для чата команды недоступно', // cyrillic-ok
      guarded: 'Эту функцию отсюда запускать нельзя', // cyrillic-ok
      limit: 'Подключено слишком много: сначала отключите лишнее', // cyrillic-ok
      other: 'Не получилось получить список. Попробуйте ещё раз', // cyrillic-ok
    },
  },
  workspace: {
    title: 'Проект чата', // cyrillic-ok
    view: 'Вид', // cyrillic-ok
    preview: 'Превью', // cyrillic-ok
    code: 'Код', // cyrillic-ok
    files: 'Файлы', // cyrillic-ok
    addFile: 'Новый файл', // cyrillic-ok
    fileName: 'Имя файла', // cyrillic-ok
    create: 'Создать', // cyrillic-ok
    save: 'Сохранить', // cyrillic-ok
    saving: 'Сохраняю…', // cyrillic-ok
    saved: 'Проект сохранён', // cyrillic-ok
    failed: 'Не сохранился', // cyrillic-ok
    reset: 'Сбросить', // cyrillic-ok
    restore: 'Восстановить', // cyrillic-ok
    restoring: 'Восстанавливаю…', // cyrillic-ok
    restored: 'Версия восстановлена', // cyrillic-ok
    versions: 'Версии', // cyrillic-ok
    dirty: 'Есть несохранённые правки', // cyrillic-ok
    apps: 'Приложения T27', // cyrillic-ok
    errors: {
      project: 'Файлы не подходят: проверь имена и размер.', // cyrillic-ok
      too_large: 'Проект слишком большой.', // cyrillic-ok
      network: 'Нет связи.', // cyrillic-ok
      unauthorized: 'Войди через Telegram.', // cyrillic-ok
    },
  },
  law: [
    'Чат видят только его участники. Для остальных его не существует.', // cyrillic-ok
    'Новый участник читает с момента входа. Прежние сообщения видит владелец и те, кто уже был внутри.', // cyrillic-ok
    'Участники видят имя, юзернейм и фото друг друга. Номера, Telegram ID и другие чаты не видны.', // cyrillic-ok
    'Приглашает и убирает только владелец. Приглашение работает для одного юзернейма.', // cyrillic-ok
    `TRI и Builder, когда их зовут, получают последние ${AGENT_READS_LAST} сообщений и передают их языковой модели.`, // cyrillic-ok
    'Сообщения лежат в базе T27. Сквозного шифрования нет: пароли и ключи сюда не пиши.', // cyrillic-ok
  ],
  errors: {
    username: 'Это не похоже на юзернейм. Нужен вид @name.', // cyrillic-ok
    limit: 'Лимит на сегодня исчерпан.', // cyrillic-ok
    owner_only: 'Это может только владелец чата.', // cyrillic-ok
    network: 'Нет связи. Пробую снова.', // cyrillic-ok
    unauthorized: 'Войди через Telegram, чтобы открыть чат.', // cyrillic-ok
    agent: 'Этого агента может звать только владелец сервера.', // cyrillic-ok
  },
}

const EN: RoomCopy = {
  teams: 'Teams',
  team: 'Team',
  toTeam: 'The team',
  newRoom: 'New team chat',
  roomName: 'Name',
  create: 'Create',
  add: 'Add a person',
  username: 'Telegram username',
  call: 'Invite',
  sent: name => `The invitation for ${name} went out in Telegram.`,
  byHand: name =>
    `${name} has not written to our bot yet, so the bot may not write first. Send the invitation yourself, the words are ready.`,
  write: 'Write in Telegram',
  already: name => `${name} is in the chat already.`,
  calls: (by, room) => `${by || 'T27'} calls you into the chat "${room}"`,
  accept: 'Join',
  decline: 'Decline',
  waiting: 'no answer yet',
  remove: 'Remove from the chat',
  leave: 'Leave the chat',
  unsay: 'Delete',
  you: 'you',
  place: 'Message the team',
  placeTo: name => `Hand it to ${name}`,
  agents: {
    tri: 'answers the whole team',
    builder: 'builds an app or a bot',
    hermes: 'search and errands, your line only',
    dsh: 'code and the server, your line only',
  },
  hears: 'People read it, agents stay silent',
  thinks: name => `${name} is answering`,
  empty: 'Quiet here. Write to the team or hand a job to an agent.',
  gone: 'There is no such chat, or you are not in it.',
  back: 'To my chats',
  privacy: 'Who sees what',
  parts: {
    title: 'Connected parts',
    names: {
      skills: 'Skills',
      crons: 'Crons',
      agents: 'Agents',
      functions: 'Functions',
      tools: 'Tools',
      providers: 'Providers',
    },
    attach: 'Connect',
    detach: 'Disconnect',
    attached: 'connected',
    run: 'Run',
    runSure: name => `Run "${name}" on the server now?`,
    started: name => `Started: ${name}`,
    ownName: 'Name under your brand',
    find: 'Find',
    loading: 'Loading…',
    none: 'Nothing here yet',
    notFit: 'Not available in a team chat',
    onlySee: 'The owner of the chat connects parts',
    openTeam: 'Open a team chat to connect parts',
    errors: {
      admins_only: 'For administrators only',
      owner_only: 'The owner of the chat connects parts',
      not_for_a_room: 'Not available in a team chat',
      guarded: 'This function cannot be started from here',
      limit: 'Too many parts: disconnect one first',
      other: 'The list did not load. Try again',
    },
  },
  workspace: {
    title: 'Chat project',
    view: 'View',
    preview: 'Preview',
    code: 'Code',
    files: 'Files',
    addFile: 'New file',
    fileName: 'File name',
    create: 'Create',
    save: 'Save',
    saving: 'Saving…',
    saved: 'Project saved',
    failed: 'Not saved',
    reset: 'Reset',
    restore: 'Restore',
    restoring: 'Restoring…',
    restored: 'Version restored',
    versions: 'Versions',
    dirty: 'Unsaved changes',
    apps: 'T27 apps',
    errors: {
      project: 'Files are not valid: check names and sizes.',
      too_large: 'The project is too large.',
      network: 'No connection.',
      unauthorized: 'Sign in with Telegram.',
    },
  },
  law: [
    'Only its members see this chat. For everybody else it does not exist.',
    'A new member reads from the moment of joining. Earlier messages stay with the owner and those who were there.',
    'Members see the name, the username and the photo of one another. Phone numbers, Telegram ids and other chats are not shown.',
    'Only the owner invites and removes. An invitation works for one username.',
    `TRI and Builder, when called, get the last ${AGENT_READS_LAST} messages and pass them to a language model.`,
    'Messages are kept in the database of T27. There is no end-to-end encryption: keep passwords and keys out of here.',
  ],
  errors: {
    username: 'This does not look like a username. It is written @name.',
    limit: 'The limit for today is reached.',
    owner_only: 'Only the owner of the chat may do this.',
    network: 'No connection. Trying again.',
    unauthorized: 'Sign in with Telegram to open the chat.',
    agent: 'Only the owner of the server may call this agent.',
  },
}
export const roomCopy = (lang: Lang): RoomCopy => (lang === 'ru' ? RU : EN)
export const AGENT_NAMES: Record<RoomAgent, string> = {
  tri: 'TRI',
  builder: 'Builder',
  hermes: 'Hermes',
  dsh: 'DSH',
}
