import {
  C_RED,
  type ACTS,
  type STAGES,
} from '../../../../packages/vibee-atoms/src/spec/room-queen.gen'
import type { ChainLink } from '../../../../packages/vibee-atoms/src/room-queen'
import type { RoomAgent } from '../../../../packages/vibee-atoms/src/team-rooms'
import { AGENT_READS_LAST } from '../../../../packages/vibee-atoms/src/spec/team-rooms.gen'
import type { CommonKind } from '../../../../packages/vibee-atoms/src/room-commons'
import type { PartId } from '../../../../packages/vibee-atoms/src/room-parts'
import type { Lang } from '@/lib/studio'

export interface QueenCopy {
  title: string
  main: string
  look: string
  looking: string
  early: string
  never: string
  at: (time: string) => string
  stages: Record<(typeof STAGES)[number], string>
  red: string
  deaf: string
  none: string
  why: (l: ChainLink) => string
  law: string
  every: (min: number) => string
  levels: readonly string[]
  acts: Record<(typeof ACTS)[number], string>
}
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
  queen: QueenCopy
  hears: string
  thinks: (name: string) => string
  empty: string
  gone: string
  back: string
  privacy: string
  commons: {
    names: Record<CommonKind, string>
    title: string
    hint: Record<CommonKind, string>
    empty: string
    by: (name: string) => string
    from: (name: string, by: string) => string
    taken: (n: number) => string
    look: string
    take: string
    takeBack: string
    takeBackSure: (name: string) => string
    landed: (path: string) => string
    openRoom: string
    jobs: string
    openJob: string
    closeJob: string
    newCron: string
    cronWhen: string
    cronWhat: string
    cronNote: string
    share: string
    shareTo: string
    shareSure: string
    name: string
    note: string
    shared: string
    close: string
    errors: Record<string, string>
  }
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
    clean: string
    newer: string
    takeNewer: string
    page: string
    device: string
    phone: string
    tablet: string
    computer: string
    reload: string
    full: string
    small: string
    close: string
    width: string
    first: string
    makeFirst: string
    remove: string
    removeSure: (path: string) => string
    copy: string
    copied: string
    download: string
    current: string
    restoreSure: (rev: number) => string
    resetSure: string
    noVersions: string
    eye: string
    eyeHint: string
    looking: string
    notSeen: string
    seenBefore: string
    fine: string
    wrong: (n: number) => string
    mending: string
    fix: string
    at: (px: number) => string
    over: (px: number) => string
    tiny: (what: string) => string
    blank: string
    same: string
    says: string
    noVision: string
    fixAsk: string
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
  queen: {
    title: 'Золотая цепь', // cyrillic-ok
    main: 'Главный чат', // cyrillic-ok
    look: 'Посмотреть сейчас', // cyrillic-ok
    looking: 'Смотрит цепь…', // cyrillic-ok
    early: 'Только что смотрела, подождите пять минут', // cyrillic-ok
    never: 'Ещё не смотрела', // cyrillic-ok
    at: time => `Проверено в ${time}`, // cyrillic-ok
    stages: {
      build: 'Сборка', // cyrillic-ok
      check: 'Тесты', // cyrillic-ok
      read: 'Чтение', // cyrillic-ok
      judge: 'Судья', // cyrillic-ok
      land: 'Готово', // cyrillic-ok
    },
    red: 'основная ветка красная, чиним первой', // cyrillic-ok
    deaf: 'не ответил', // cyrillic-ok
    none: 'Здесь пусто', // cyrillic-ok
    why: l =>
      [
        'Спорит с основной веткой', // cyrillic-ok
        l.checks === C_RED ? 'Проверки красные' : 'Проверки ещё не ответили', // cyrillic-ok
        'Зелёное, нужен второй читатель', // cyrillic-ok
        l.owner ? 'Решаете вы' : 'Прочитано, но ещё черновик', // cyrillic-ok
        'Слово за судьёй', // cyrillic-ok
      ][l.stage],
    law: 'Что ей можно', // cyrillic-ok
    every: min => `Смотрит сама каждые ${min} минут и пишет, когда есть новое.`, // cyrillic-ok
    levels: ['Сама:', 'Только через судью:', 'Только вы:'], // cyrillic-ok
    acts: {
      look: 'смотреть', // cyrillic-ok
      say: 'писать сюда', // cyrillic-ok
      plan: 'планировать', // cyrillic-ok
      'build in a branch': 'строить в ветке', // cyrillic-ok
      merge: 'слияние', // cyrillic-ok
      release: 'выпуск', // cyrillic-ok
      deploy: 'выкладка', // cyrillic-ok
      money: 'деньги', // cyrillic-ok
      keys: 'ключи', // cyrillic-ok
      'delete data': 'удаление данных', // cyrillic-ok
      'message people': 'сообщения людям', // cyrillic-ok
      'change the rules': 'изменение правил', // cyrillic-ok
    },
  },
  agents: {
    tri: 'ответит всей команде', // cyrillic-ok
    builder: 'соберёт приложение или бота', // cyrillic-ok
    hermes: 'поиск и поручения, твоя строка', // cyrillic-ok
    dsh: 'код и сервер, твоя строка', // cyrillic-ok
    queen: 'ведёт золотую цепь', // cyrillic-ok
  },
  hears: 'Видят люди, агенты не отвечают', // cyrillic-ok
  thinks: name => `${name} отвечает`, // cyrillic-ok
  empty: 'Здесь пока тихо. Напиши команде или поручи дело агенту.', // cyrillic-ok
  gone: 'Такого чата нет или тебя в нём нет.', // cyrillic-ok
  back: 'К своим чатам', // cyrillic-ok
  privacy: 'Кто что видит', // cyrillic-ok
  commons: {
    title: 'Общее для всех', // cyrillic-ok
    names: {
      screens: 'Экраны', // cyrillic-ok
      functions: 'Функции', // cyrillic-ok
      crons: 'Расписания', // cyrillic-ok
      logic: 'Логика', // cyrillic-ok
    },
    hint: {
      screens: 'Готовые страницы. Возьмите чужую и меняйте свою копию.', // cyrillic-ok
      functions: 'Готовый код для страниц.', // cyrillic-ok
      crons: 'Рецепты: когда и что делать. Сами пока не запускаются.', // cyrillic-ok
      logic: 'Правила приложений на языке .t27.', // cyrillic-ok
    },
    empty:
      'Пока никто не поделился. Станьте первым: откройте файл в проекте и нажмите «Поделиться».', // cyrillic-ok
    by: name => `автор ${name}`, // cyrillic-ok
    from: (name, by) => `на основе «${name}», автор ${by}`, // cyrillic-ok
    taken: n => `взяли: ${n}`, // cyrillic-ok
    look: 'Посмотреть', // cyrillic-ok
    take: 'Взять в проект', // cyrillic-ok
    takeBack: 'Убрать', // cyrillic-ok
    takeBackSure: name =>
      `Убрать «${name}» из общей библиотеки? Копии, которые уже взяли, останутся.`, // cyrillic-ok
    landed: path => `В проекте: ${path}`, // cyrillic-ok
    openRoom: 'Чтобы взять, откройте чат команды', // cyrillic-ok
    jobs: 'Задания сервера', // cyrillic-ok
    openJob: 'Открыть всем', // cyrillic-ok
    closeJob: 'Скрыть от всех', // cyrillic-ok
    newCron: 'Новое расписание', // cyrillic-ok
    cronWhen: 'Когда, например 0 9 * * 1', // cyrillic-ok
    cronWhat: 'Что сделать', // cyrillic-ok
    cronNote: 'Пять полей: минута, час, день, месяц, день недели', // cyrillic-ok
    share: 'Поделиться', // cyrillic-ok
    shareTo: 'Поделиться со всеми', // cyrillic-ok
    shareSure:
      'Файл и ваше имя увидят все участники T27. Проверьте, что в нём нет данных клиента.', // cyrillic-ok
    name: 'Название', // cyrillic-ok
    note: 'Коротко: для чего это', // cyrillic-ok
    shared: 'Теперь это доступно всем', // cyrillic-ok
    close: 'Закрыть', // cyrillic-ok
    errors: {
      owner_shares: 'Делиться файлами чата может его владелец', // cyrillic-ok
      has_key:
        'В файле похоже на секретный ключ. Уберите его и попробуйте снова', // cyrillic-ok
      work: 'Нужны название и непустой файл', // cyrillic-ok
      limit: 'На сегодня хватит: лимит публикаций исчерпан', // cyrillic-ok
      no_room_for_it: 'В проекте нет места: удалите лишний файл', // cyrillic-ok
      no_work: 'Автор уже убрал эту работу', // cyrillic-ok
      other: 'Не получилось. Попробуйте ещё раз', // cyrillic-ok
    },
  },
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
    clean: 'Сохранено', // cyrillic-ok
    newer: 'Проект изменили, пока вы правили', // cyrillic-ok
    takeNewer: 'Взять новую версию', // cyrillic-ok
    page: 'Страница', // cyrillic-ok
    device: 'Размер экрана', // cyrillic-ok
    phone: 'Телефон', // cyrillic-ok
    tablet: 'Планшет', // cyrillic-ok
    computer: 'Компьютер', // cyrillic-ok
    reload: 'Обновить', // cyrillic-ok
    full: 'На весь экран', // cyrillic-ok
    small: 'Свернуть', // cyrillic-ok
    close: 'Закрыть', // cyrillic-ok
    width: 'Ширина панели', // cyrillic-ok
    first: 'стартовая', // cyrillic-ok
    makeFirst: 'Сделать стартовой', // cyrillic-ok
    remove: 'Удалить', // cyrillic-ok
    removeSure: path => `Удалить ${path} из проекта?`, // cyrillic-ok
    copy: 'Копировать', // cyrillic-ok
    copied: 'Скопировано', // cyrillic-ok
    download: 'Скачать', // cyrillic-ok
    current: 'сейчас', // cyrillic-ok
    restoreSure: rev => `Вернуть версию ${rev}? Текущая останется в истории.`, // cyrillic-ok
    resetSure:
      'Заменить проект пустой страницей? Он останется в истории после сохранения.', // cyrillic-ok
    noVersions: 'Прежних версий пока нет', // cyrillic-ok
    eye: 'Зрение', // cyrillic-ok
    eyeHint: 'Так Builder видит страницу после каждой правки', // cyrillic-ok
    looking: 'Builder смотрит на страницу…', // cyrillic-ok
    notSeen: 'Страницу ещё не смотрели', // cyrillic-ok
    seenBefore: 'Страницу уже смотрели, откройте «Зрение»', // cyrillic-ok
    fine: 'Ошибок не видно', // cyrillic-ok
    wrong: n => `Найдено проблем: ${n}`, // cyrillic-ok
    mending: 'Builder увидел ошибку и исправляет её', // cyrillic-ok
    fix: 'Попросить исправить', // cyrillic-ok
    at: px => (px < 700 ? 'Телефон' : 'Компьютер'), // cyrillic-ok
    over: px => `Страница шире экрана на ${px} px`, // cyrillic-ok
    tiny: what => `Трудно попасть пальцем: ${what}`, // cyrillic-ok
    blank: 'Страница пустая', // cyrillic-ok
    same: 'После правки на экране ничего не изменилось', // cyrillic-ok
    says: 'Модель зрения', // cyrillic-ok
    noVision: 'Снимок измерен, но моделью не прочитан', // cyrillic-ok
    fixAsk: 'Исправь на странице:', // cyrillic-ok
    errors: {
      project: 'Файлы не подходят: проверь имена и размер.', // cyrillic-ok
      too_large: 'Проект слишком большой.', // cyrillic-ok
      network: 'Нет связи.', // cyrillic-ok
      unauthorized: 'Войди через Telegram.', // cyrillic-ok
      admins_only: 'Вернуть версию может владелец чата.', // cyrillic-ok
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
  queen: {
    title: 'Golden chain',
    main: 'Main chat',
    look: 'Look now',
    looking: 'Looking at the chain…',
    early: 'She has just looked, wait five minutes',
    never: 'Has not looked yet',
    at: time => `Checked at ${time}`,
    stages: {
      build: 'Build',
      check: 'Tests',
      read: 'Reading',
      judge: 'Judge',
      land: 'Ready',
    },
    red: 'the main branch is red and comes first',
    deaf: 'did not answer',
    none: 'Nothing here',
    why: l =>
      [
        'Does not fit the main branch',
        l.checks === C_RED ? 'The checks are red' : 'No check has answered yet',
        'Green, needs a second reader',
        l.owner ? 'You decide' : 'Read, but still a draft',
        'The judge has the word',
      ][l.stage],
    law: 'What she may do',
    every: min =>
      `She looks by herself every ${min} minutes and writes when there is something new.`,
    levels: ['On her own:', 'Only through the judge:', 'Only you:'],
    acts: {
      look: 'look',
      say: 'write here',
      plan: 'plan',
      'build in a branch': 'build in a branch',
      merge: 'merge',
      release: 'release',
      deploy: 'deploy',
      money: 'money',
      keys: 'keys',
      'delete data': 'delete data',
      'message people': 'message people',
      'change the rules': 'change the rules',
    },
  },
  agents: {
    tri: 'answers the whole team',
    builder: 'builds an app or a bot',
    hermes: 'search and errands, your line only',
    dsh: 'code and the server, your line only',
    queen: 'leads the golden chain',
  },
  hears: 'People read it, agents stay silent',
  thinks: name => `${name} is answering`,
  empty: 'Quiet here. Write to the team or hand a job to an agent.',
  gone: 'There is no such chat, or you are not in it.',
  back: 'To my chats',
  privacy: 'Who sees what',
  commons: {
    title: 'Common to all',
    names: {
      screens: 'Screens',
      functions: 'Functions',
      crons: 'Crons',
      logic: 'Logic',
    },
    hint: {
      screens: 'Ready pages. Take one and change your own copy.',
      functions: 'Ready code for pages.',
      crons: 'Recipes: when and what to do. Nothing starts them by itself yet.',
      logic: 'Rules of apps in the .t27 language.',
    },
    empty:
      'Nobody has shared yet. Be the first: open a file of the project and press Share.',
    by: name => `by ${name}`,
    from: (name, by) => `made from "${name}" by ${by}`,
    taken: n => `taken: ${n}`,
    look: 'Look',
    take: 'Take into the project',
    takeBack: 'Take back',
    takeBackSure: name =>
      `Take "${name}" out of the common library? Copies people took stay.`,
    landed: path => `In the project: ${path}`,
    openRoom: 'Open a team chat to take a work',
    jobs: 'Jobs of the server',
    openJob: 'Open to all',
    closeJob: 'Close to all',
    newCron: 'New cron',
    cronWhen: 'When, for example 0 9 * * 1',
    cronWhat: 'What to do',
    cronNote: 'Five fields: minute, hour, day, month, weekday',
    share: 'Share',
    shareTo: 'Share with everybody',
    shareSure:
      'Everybody in T27 will see the file and your name. Check that no data of a client is in it.',
    name: 'Name',
    note: 'In short: what it is for',
    shared: 'Everybody has it now',
    close: 'Close',
    errors: {
      owner_shares: 'The owner of the chat shares its files',
      has_key: 'The file seems to hold a secret key. Remove it and try again',
      work: 'A name and a file that is not empty are needed',
      limit: 'The limit of today is reached',
      no_room_for_it: 'The project is full: delete a file first',
      no_work: 'The author took this work back',
      other: 'It did not work. Try again',
    },
  },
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
    clean: 'Saved',
    newer: 'The project changed while you were editing',
    takeNewer: 'Take the new version',
    page: 'Page',
    device: 'Screen size',
    phone: 'Phone',
    tablet: 'Tablet',
    computer: 'Computer',
    reload: 'Reload',
    full: 'Full screen',
    small: 'Back to the side',
    close: 'Close',
    width: 'Width of the panel',
    first: 'start page',
    makeFirst: 'Make it the start page',
    remove: 'Delete',
    removeSure: path => `Delete ${path} from the project?`,
    copy: 'Copy',
    copied: 'Copied',
    download: 'Download',
    current: 'now',
    restoreSure: rev =>
      `Bring version ${rev} back? The current one stays in the history.`,
    resetSure:
      'Replace the project with an empty page? It stays in the history after you save.',
    noVersions: 'No earlier versions yet',
    eye: 'Sight',
    eyeHint: 'This is how Builder sees the page after each change',
    looking: 'Builder is looking at the page…',
    notSeen: 'Nobody has looked at the page yet',
    seenBefore: 'This page was looked at already, open Sight',
    fine: 'No errors in sight',
    wrong: n => `Problems found: ${n}`,
    mending: 'Builder saw a mistake and is mending it',
    fix: 'Ask to mend',
    at: px => (px < 700 ? 'Phone' : 'Computer'),
    over: px => `The page is ${px} px wider than the screen`,
    tiny: what => `Hard to hit with a finger: ${what}`,
    blank: 'The page is empty',
    same: 'Nothing changed on the screen after the edit',
    says: 'Vision model',
    noVision: 'The picture is measured, no model has read it',
    fixAsk: 'Mend on the page:',
    errors: {
      project: 'Files are not valid: check names and sizes.',
      too_large: 'The project is too large.',
      network: 'No connection.',
      unauthorized: 'Sign in with Telegram.',
      admins_only: 'The owner of the chat brings a version back.',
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
  queen: 'QUEEN',
}
