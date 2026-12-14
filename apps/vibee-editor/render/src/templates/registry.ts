/**
 * Витрина шаблонов для мини-аппа.
 *
 * `GET /compositions` отвечает на вопрос «что вообще есть в бандле»: id,
 * размеры, длительность. Человеку в мини-аппе этого мало — ему нужно знать,
 * ЧТО это за шаблон, как он выглядит и какие поля заполнять. Эта витрина и
 * есть недостающий слой.
 *
 * Правило, купленное болью (см. /compositions выше по файлу): рукописный
 * список расходится с кодом. Поэтому витрина НЕ является источником правды о
 * существовании шаблона — сервер пересекает её с реальным списком из бандла и
 * отдаёт только те записи, которые действительно можно отрендерить.
 */

export interface TemplateField {
  /** Путь в inputProps: `brand.name` — вложенное поле. */
  key: string
  label: string
  kind: 'text' | 'media' | 'captions' | 'number' | 'list'
  required?: boolean
  hint?: string
  /**
   * ФОРМА ЗНАЧЕНИЯ СЛОВАМИ — для полей, где подписи мало.
   *
   * `reel_render` принимает `props` свободным объектом, а каталог называл
   * только ярлык поля. Модель, собирающая сплит, придумывала правдоподобную
   * форму — и придумала: в ленте лежит ролик с `segments: [{url, duration}]`
   * вместо `{type, startFrame, durationFrames}`. Отказ на входе теперь есть,
   * но отказ — половина ответа; вторая половина в том, чтобы форму не надо
   * было угадывать.
   */
  shape?: string
  /** Готовый пример значения. Пример короче любого описания. */
  example?: string
}

export interface TemplateCard {
  /** Должен совпадать с id композиции в src/Root.tsx. */
  id: string
  title: string
  tagline: string
  /** Полное описание канона — что можно и чего нельзя. */
  about: string
  /** Обложка-превью (публичный URL). */
  poster?: string
  /** Готовый пример рендера — чтобы человек увидел результат до траты денег. */
  sample?: string
  accent: string
  /** Поля, которые заполняет человек. Остальное берётся из defaultProps. */
  fields: TemplateField[]
  /** Чек-лист канона: показывается рядом с формой, чтобы не ломали стиль. */
  rules: string[]
}

/**
 * CANON PREVIEWS — RENDERS OF THE COMPOSITIONS THEMSELVES, NOT THIRD-PARTY
 * STORAGE.
 *
 * Posters and samples lived on the Railway tile supabase-gateway-production-122d.
 * The whole tile died ("Application not found" on any path), and the canon
 * showcase degraded into text: the preview would not load while the
 * description took the card. Now every preview is a 5-second render of this
 * same composition (public/canon-previews, shot with remotion render from
 * src/index.ts) and is served by the same server that answers GET /templates:
 * the separate dependency is gone, together with its ability to break.
 */
const CANON_PREVIEWS = '/canon-previews'

export const TEMPLATE_CARDS: TemplateCard[] = [
  {
    id: 'RelaunchReel',
    title: 'Рилсы в боте',
    tagline: 'Процедурный T27-промо: без внешних медиа',
    poster: '/covers/poster.jpeg',
    about:
      'Самодостаточный промо-рилс: типографика и процедурная графика без b-roll, липсинка и музыки. Рендерится локально, без сети. Чёрный фон, золото и зелёный акцент, белый текст.',
    sample: `${CANON_PREVIEWS}/RelaunchReel.mp4`,
    accent: '#FFD700',
    fields: [
      {
        key: 'botHandle',
        label: 'Бот',
        kind: 'text',
        required: true,
        example: '@t27ai_bot',
      },
      {
        key: 'ctaCommand',
        label: 'Команда',
        kind: 'text',
        required: true,
        example: '/start',
      },
      { key: 'accentA', label: 'Золото', kind: 'text', example: '#FFD700' },
      { key: 'accentB', label: 'Зелёный', kind: 'text', example: '#00FF88' },
      { key: 'accentC', label: 'Белый', kind: 'text', example: '#FFFFFF' },
    ],
    rules: [
      'Никаких внешних медиа: шаблон обязан рендериться без сети.',
      'Без цен, рекламных обещаний, сравнений с другими сервисами.',
      'Акцент задаёт T27: золото #FFD700, зелёный #00FF88, белый #FFFFFF.',
    ],
  },
  {
    id: 'NoirReel',
    title: 'Нуар',
    tagline: 'Чёрно-белый смокинг, одно золотое пятно',
    poster: '/brand/owner-noir-portrait.jpg',
    about:
      'Строгий монохром: смокинг-тройка, бабочка, чёрные вайфареры. Единственный цвет в кадре — золотой значок на лацкане. Титры по одному слову, финальная карточка в дизайне главной t27.ai. Открывается крупным планом лица.',
    sample: `${CANON_PREVIEWS}/NoirReel.mp4`,
    accent: '#FFD700',
    fields: [
      {
        key: 'lipSyncVideo',
        label: 'Дорожка с говорящим лицом',
        kind: 'media',
        required: true,
        hint: 'Смонтированные планы липсинка, все на одном аудио',
      },
      { key: 'captions', label: 'Титры пословно', kind: 'captions' },
      {
        key: 'music',
        label: 'Музыка',
        kind: 'media',
        hint: 'Chill Memphis Phonk',
      },
      { key: 'brand.eyebrow', label: 'Надстрочник', kind: 'text' },
      {
        key: 'brand.name',
        label: 'Имя (золотом)',
        kind: 'text',
        required: true,
      },
      { key: 'brand.cta', label: 'Кнопка-адрес', kind: 'text', required: true },
      { key: 'brand.sub', label: 'Подпись под кнопкой', kind: 'text' },
    ],
    rules: [
      'Футаж строго ч/б. Неон, цветные худи и наушники ломают канон.',
      'Золото — только имя и адрес. Третьего акцента нет.',
      'Начинать крупным планом лица.',
      'Резать планы по границам фраз, а не по метроному.',
    ],
  },
  {
    id: 'SplitTalkingHead',
    title: 'Сплит',
    tagline: 'Биролл сверху, говорящая голова снизу',
    poster: '/backgrounds/business/bg00_first.jpg',
    about:
      'Ритм коротких видео: экран делится пополам, сверху идёт перебивка, снизу автор. Жёлтые титры по одному слову на линии стыка, жёсткие склейки без переходов.',
    sample: `${CANON_PREVIEWS}/SplitTalkingHead.mp4`,
    accent: '#FFFF00',
    fields: [
      { key: 'lipSyncVideo', label: 'Липсинк', kind: 'media', required: true },
      {
        key: 'segments',
        label: 'Сегменты и биролл',
        kind: 'list',
        required: true,
        /**
         * ФОРМА НАЗВАНА, потому что до сих пор её знал только код.
         *
         * Инструмент `reel_render` принимает `props` как свободный объект, а
         * каталог называл поле «Сегменты и биролл» — подпись, а не форма.
         * Модель, которую просят собрать сплит, придумывает правдоподобное:
         * в ленте лежит ролик (id 20) с `segments: [{url, duration}]`, и это
         * ровно то, что придумал бы человек на её месте.
         *
         * Дальше молчали все: Remotion схему сам не сверял, сервер props не
         * проверял, а композиция без `type` просто не считала панели — и
         * тридцать секунд липсинка заняли весь кадр. Ролик опубликовался и
         * лежал в ленте под именем «Сплит».
         *
         * Проверка теперь есть (render-server сверяет со схемой до рендера),
         * но отказ — это половина ответа. Вторая половина здесь: сказать
         * форму заранее, чтобы её не пришлось угадывать.
         */
        shape:
          '{ type: "split" | "fullscreen", startFrame: число, ' +
          'durationFrames: число, bRollUrl?: ссылка, caption?: строка }',
        example:
          '[{ "type": "fullscreen", "startFrame": 0, "durationFrames": 60 }, ' +
          '{ "type": "split", "startFrame": 60, "durationFrames": 120, ' +
          '"bRollUrl": "https://…/b.mp4" }]',
      },
      { key: 'captions', label: 'Титры пословно', kind: 'captions' },
      { key: 'backgroundMusic', label: 'Музыка', kind: 'media' },
      { key: 'ctaText', label: 'Призыв', kind: 'text' },
    ],
    rules: [
      'Ритм: полный экран 60 кадров, дальше пары сплит 120 + полный 45.',
      'Биролл должен быть 30 fps — при 24 первый кадр склейки чёрный.',
      'Титры по одному слову, иначе строка не читается на скорости.',
    ],
  },
  {
    id: 'TrinityBlogReel',
    title: 'Гравюра',
    tagline: 'Витрина измерений: барочная антиква, золото только заголовок',
    poster: '/backgrounds/business/bg02_first.jpg',
    about:
      'Научная витрина блога. Матовый чёрный фон с зерном, кремово-серебряная гравюра, золотом — исключительно заголовок поста. Пять актов: шапка, заголовок, таблички с измеренными числами, вывод, колофон.',
    sample: `${CANON_PREVIEWS}/TrinityBlogReel.mp4`,
    accent: '#C9A24B',
    fields: [
      {
        key: 'title',
        label: 'Заголовок (золотом)',
        kind: 'text',
        required: true,
      },
      { key: 'subtitle', label: 'Подзаголовок', kind: 'text' },
      { key: 'dateline', label: 'Дата и время чтения', kind: 'text' },
      { key: 'plates', label: 'Таблички с числами', kind: 'list' },
      { key: 'lesson', label: 'Вывод', kind: 'text', required: true },
      { key: 'captions', label: 'Титры пословно', kind: 'captions' },
    ],
    rules: [
      'В таблички идут ТОЛЬКО измеренные числа. Выдуманное число обесценивает пост.',
      'Золото достаётся заголовку и никому больше.',
      'Фонк сюда не ставить — он принадлежит промо-контуру.',
    ],
  },
  {
    id: 'LeelaPlanReel',
    title: 'Лила · план',
    tagline: 'Один бросок, один план, одно наблюдение',
    poster: '/covers/poster.jpeg',
    about:
      'Рил про один план доски Лилы: чёрный фон со звёздами, титр Leela с золотой линией, пустой кубик, бросок шестёрки точками, белая доска-паутина 9×8 под наклоном без заливок (68 — Цветок Жизни), лотос-фишка, карточка плана с каноническим текстом и хвост «Здесь нет правильного ответа». Всё, что на экране, берётся из канона или из полей — шаблон ничего не сочиняет.',
    sample: `${CANON_PREVIEWS}/LeelaPlanReel.mp4`,
    accent: '#e0b544',
    fields: [
      {
        key: 'plan',
        label: 'Номер плана (1–72)',
        kind: 'number',
        required: true,
        hint: 'Название, текст, ряд и змея/стрела подставятся из канона (инструмент leela_plan)',
        example: '6',
      },
      {
        key: 'lang',
        label: 'Язык надписей',
        kind: 'text',
        hint: 'ru или en',
        example: 'ru',
      },
      {
        key: 'hook',
        label: 'Крючок (≤12 слов)',
        kind: 'text',
        hint: 'Пусто — берётся готовый крючок канона или название плана',
      },
      {
        key: 'quote',
        label: 'Цитата из текста плана (≤220 знаков)',
        kind: 'text',
        hint: 'Пусто — первые предложения канонического описания',
      },
      {
        key: 'question',
        label: 'Один мягкий вопрос-наблюдение',
        kind: 'text',
        hint: 'Необязательно; пусто — акт пропускается',
      },
      {
        key: 'cta',
        label: 'Хвост',
        kind: 'text',
        hint: 'По умолчанию — утверждённый CTA',
      },
      {
        key: 'handle',
        label: 'Бот',
        kind: 'text',
        example: '@leela_chakra_ai_bot',
      },
      { key: 'url', label: 'Адрес', kind: 'text', example: 't27.ai/leela' },
    ],
    rules: [
      'Текст плана — только канон (leela_plan), не пересказ модели.',
      'Без цен, отзывов, обещаний результата, слов давления (стоп-лист).',
      'Кубик точками, доска 9×8 без заливок, 68 без цифры — Цветок Жизни.',
      'Название клетки не приписывать человеку («вы — Эгоизм» нельзя).',
    ],
  },
]

export const cardById = (id: string): TemplateCard | undefined =>
  TEMPLATE_CARDS.find(t => t.id === id)
