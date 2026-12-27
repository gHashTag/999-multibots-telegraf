/**
 * THE WORDS OF THE FACTORY, for the owner's Russian speaking places. Every
 * claim is one that t27.ai makes and measured (facts.ru.json); nothing here is
 * a promise of money or a number of ours that the site does not carry. The
 * lessons are not written here: they are read from the site, one a turn.
 */
import type {
  PromoSlide,
  PromoTopic,
} from '../../../packages/vibee-atoms/src/promo-factory'

export interface Subject {
  id: string
  topic: PromoTopic
  slides: PromoSlide[]
  text: string
  /** Where the button leads; UTM tags are put on at the time of the click. */
  to: string
}

const SITE = 'https://t27.ai/'
const CHAT = 'https://app.t27.ai/chat'
const s = (h: string, t: string, p: string): PromoSlide => ({ h, t, p })

export const SUBJECTS: readonly Subject[] = [
  {
    id: 'one-spec',
    topic: 't27',
    to: SITE,
    slides: [
      s('', 'Одна спека, пять языков и схема', 't27-basics/what-a-spec-is'), // cyrillic-ok
      s(
        'Один файл .t27',
        'Правила и проверки к ним лежат рядом.',
        'course/tests-are-the-spec'
      ), // cyrillic-ok
      s(
        'Что получается',
        'Zig, C, Rust, JS, TS и Verilog.',
        'course/seven-backends-and-t27b'
      ), // cyrillic-ok
    ],
    text: 'Пишете правило один раз, на языке T27. Компилятор делает из него код на Zig, C, Rust, JS и TS и схему на Verilog.\n\nПроверки лежат в том же файле, поэтому код и схема не расходятся с правилом.', // cyrillic-ok
  },
  {
    id: 'three-signs',
    topic: 't27',
    to: SITE,
    slides: [
      s('', 'Три знака вместо двух', 'ternary-computing/times-a-trit'), // cyrillic-ok
      s(
        'Минус один, ноль, один',
        'Обычный компьютер знает только ноль и единицу.',
        'goldenfloat/gft8-exponent-in-trits'
      ), // cyrillic-ok
      s(
        'Зачем',
        'На трёх знаках строим форматы чисел для нейросетей.',
        'ai-numbers/five-rules-for-weights'
      ), // cyrillic-ok
    ],
    text: 'Обычный компьютер считает нулями и единицами. T27 умеет и третий знак: минус один.\n\nНа трёх знаках мы строим форматы чисел для нейросетей и проверяем их на настоящей плате FPGA. Своего чипа пока нет, и мы так и пишем.', // cyrillic-ok
  },
  {
    id: 'no-multipliers',
    topic: 't27',
    to: SITE,
    slides: [
      s('', 'Матрицы без умножителей', 'course/what-arithmetic-costs'), // cyrillic-ok
      s(
        '32 252 LUT',
        'Умножение матриц 4 на 4 в формате GF16 на Artix-7.',
        'course/where-the-luts-go'
      ), // cyrillic-ok
      s(
        '0 блоков DSP',
        'Всё уместилось в обычную логику.',
        'course/count-the-cells'
      ), // cyrillic-ok
    ],
    text: 'Умножение матриц 4×4 в нашем формате GF16 помещается в обычную логику FPGA: 32 252 LUT и ни одного аппаратного умножителя.\n\nКак это измерено и где границы результата, написано на сайте.', // cyrillic-ok
  },
  {
    id: 'learns-on-a-chip',
    topic: 't27',
    to: SITE,
    slides: [
      s('', 'Сеть учится прямо на FPGA', 'neural-networks/learning-xor'), // cyrillic-ok
      s(
        'Без компьютера рядом',
        'Прямой проход, градиент и новые веса посчитаны на плате.',
        'neural-networks/an-encoder-block'
      ), // cyrillic-ok
      s(
        '4 из 4',
        'Маленькая сеть выучила XOR. Это доказательство, а не продукт.',
        'course/same-bits-on-the-board'
      ), // cyrillic-ok
    ],
    text: 'Маленькая нейросеть выучила XOR прямо на плате FPGA: прямой проход, градиент и обновление весов посчитаны на ней самой, без компьютера в контуре.\n\nЭто доказательство в малом масштабе, а не готовый ускоритель.', // cyrillic-ok
  },
  {
    id: 'on-the-board',
    topic: 't27',
    to: SITE,
    slides: [
      s('', '403 200 ответов из 403 200', 'course/same-bits-on-the-board'), // cyrillic-ok
      s(
        'Не симуляция',
        'Вопросы задавали настоящей плате.',
        'course/fpga-is-a-grid'
      ), // cyrillic-ok
      s(
        'Одна плата, одна схема',
        'Это замер, а не закон для всех чипов.',
        'course/pins-and-package'
      ), // cyrillic-ok
    ],
    text: 'Загрузили схему в плату и задали ей 403 200 проверочных вопросов. Верных ответов: 403 200.\n\nОдна схема и одна плата, поэтому мы называем это замером, а не законом.', // cyrillic-ok
  },
  {
    id: 'we-withdrew',
    topic: 't27',
    to: SITE,
    slides: [
      s('', 'Мы сняли свою цифру', 'course/compiles-is-not-correct'), // cyrillic-ok
      s(
        'Было: 323 МГц',
        'В блоке нет регистров, значит нет и частоты.',
        'clocks-and-cdc/where-the-clock-enters'
      ), // cyrillic-ok
      s(
        'Теперь',
        'На сайте остались только числа, которые можно повторить.',
        'course/a-build-receipt'
      ), // cyrillic-ok
    ],
    text: 'На сайте стояло 323 МГц для нашего умножителя матриц. Перепроверили: в блоке нет регистров, значит и тактовой частоты у него быть не может.\n\nЦифру сняли. Рядом с каждым оставшимся числом написано, как его получили.', // cyrillic-ok
  },
  {
    id: 'open-tools',
    topic: 't27',
    to: SITE,
    slides: [
      s('', 'Повтори наш результат сам', 'course/a-build-receipt'), // cyrillic-ok
      s(
        'Только открытое',
        'Yosys, nextpnr, openFPGALoader, iverilog.',
        'course/placement'
      ), // cyrillic-ok
      s(
        'Без лицензий',
        'Команды и векторы лежат рядом с числом.',
        'course/read-a-bitstream'
      ), // cyrillic-ok
    ],
    text: 'Чтобы повторить наши замеры, не нужна ни одна платная лицензия: Yosys, nextpnr, openFPGALoader, iverilog.\n\nКоманды лежат рядом с результатами.', // cyrillic-ok
  },
  {
    id: 'first-course',
    topic: 'site',
    to: SITE,
    slides: [
      s('', 'T27 с первой строки', 'course/hello-t27'), // cyrillic-ok
      s('12 курсов', 'В каждом 27 коротких уроков.', 't27-basics/many-tests'), // cyrillic-ok
      s(
        'Опыт не нужен',
        'Спека урока компилируется прямо в браузере.',
        't27-basics/functions'
      ), // cyrillic-ok
    ],
    text: 'На t27.ai 12 курсов по 27 уроков: язык, троичный счёт, FPGA, нейросети. Первый курс начинается с первой строки.\n\nСпеки уроков компилируются прямо в браузере, ставить ничего не нужно.', // cyrillic-ok
  },
  {
    id: 'a-game',
    topic: 'site',
    to: SITE,
    slides: [
      s('', 'Проект, похожий на игру', 'course/fpga-is-a-grid'), // cyrillic-ok
      s(
        'Поле из сот',
        'Каждая сота это спека или задача.',
        'course/count-the-cells'
      ), // cyrillic-ok
      s(
        'Твой ход',
        'Возьми соту, напиши спеку, отправь на проверку.',
        'course/capstone'
      ), // cyrillic-ok
    ],
    text: 'Вся работа над T27 разложена на карте, как поле из сот. Сота это спека или задача на GitHub.\n\nБерёшь соту, пишешь спеку, компилятор проверяет, Королева роя принимает или возвращает.', // cyrillic-ok
  },
  {
    id: 'free-deck',
    topic: 'agent',
    to: CHAT,
    slides: [
      s('', 'Презентация из звёздной пыли', 'course/hello-t27'), // cyrillic-ok
      s(
        'Напиши тему',
        'Агент соберёт слайды за тебя.',
        'neural-networks/embeddings'
      ), // cyrillic-ok
      s(
        'Бесплатно',
        'Видео, картинки и ссылка сразу.',
        'neural-networks/patches-of-a-picture'
      ), // cyrillic-ok
    ],
    text: 'Напиши тему, и агент T27 соберёт презентацию или рилс из звёздных частиц. Можно сохранить видео или картинки и поделиться ссылкой.\n\nПрезентация бесплатная.', // cyrillic-ok
  },
  {
    id: 'twin',
    topic: 'agent',
    to: CHAT,
    slides: [
      s(
        '',
        'Агент, который ведёт твой Telegram',
        'buses-and-peripherals/wires-that-talk'
      ), // cyrillic-ok
      s(
        'Отвечает',
        'Помнит переписку и не теряет клиентов.',
        'neural-networks/embeddings'
      ), // cyrillic-ok
      s(
        'Публикует',
        'По плану, пока ты занят делом.',
        'clocks-and-cdc/one-edge-one-world'
      ), // cyrillic-ok
    ],
    text: 'Агент T27 отвечает в личке и группах твоими словами, помнит, о чём говорили, и ведёт контент-план.\n\nНачать можно с бесплатной презентации.', // cyrillic-ok
  },
  {
    id: 'leela',
    topic: 'leela',
    to: 'https://t.me/leela_chakra_ai_bot',
    slides: [
      s('', 'Лила: игра самопознания', 'goldenfloat/why-the-split-is-phi'), // cyrillic-ok
      s(
        '72 клетки',
        'Стрелы поднимают, змеи возвращают назад.',
        'ternary-computing/times-a-trit'
      ), // cyrillic-ok
      s(
        'В Telegram',
        'Бросок кубика, и у каждой клетки свой текст.',
        'ai-numbers/pick-the-largest'
      ), // cyrillic-ok
    ],
    text: 'Лила это старинная игра самопознания: 72 клетки, стрелы поднимают вверх, змеи возвращают назад.\n\nИграть можно прямо в Telegram. Бросаешь кубик и читаешь, что говорит твоя клетка.', // cyrillic-ok
  },
  {
    id: 'givel',
    topic: 'givel',
    to: 'https://t.me/t27ai_bot?startapp=in_givel',
    slides: [
      s(
        '',
        'Двойник брокера недвижимости',
        'buses-and-peripherals/the-packet-bridge'
      ), // cyrillic-ok
      s(
        'Пока ты на показе',
        'Он отвечает клиенту твоими словами.',
        'buses-and-peripherals/wires-that-talk'
      ), // cyrillic-ok
      s(
        'Помнит',
        'Бюджет, район и даты каждого.',
        'clocks-and-cdc/depth-sizing'
      ), // cyrillic-ok
    ],
    text: 'GIVEL: цифровой двойник для брокера недвижимости. Пока ты на показе, он отвечает на запросы, помнит бюджет, район и даты и показывает, кто ещё ждёт ответа.', // cyrillic-ok
  },
  {
    id: 'goodtime',
    topic: 'goodtime',
    to: 'https://t.me/t27ai_bot?startapp=in_goodtime',
    slides: [
      s(
        '',
        'Двойник организатора событий',
        'clocks-and-cdc/one-edge-one-world'
      ), // cyrillic-ok
      s(
        'Гости спрашивают',
        'Дата, место, цена: он отвечает сам.',
        'buses-and-peripherals/wires-that-talk'
      ), // cyrillic-ok
      s(
        'Афиша',
        'Пишет анонсы и публикует их по плану.',
        'neural-networks/patches-of-a-picture'
      ), // cyrillic-ok
    ],
    text: 'Good Time Agency: двойник для тех, кто делает события. Он отвечает гостям про дату, место и цену, собирает заявки и публикует анонсы по плану.', // cyrillic-ok
  },
]

export const BUTTON: Record<PromoTopic, string> = {
  t27: 'Открыть t27.ai', // cyrillic-ok
  site: 'Начать первый урок', // cyrillic-ok
  agent: 'Собрать презентацию', // cyrillic-ok
  leela: 'Играть', // cyrillic-ok
  givel: 'Посмотреть двойника', // cyrillic-ok
  goodtime: 'Посмотреть двойника', // cyrillic-ok
}

export interface Lesson {
  id: string
  view: string
  kind: string
  t: string
  g: string
  i: string
  p: string
}
const short = (x: string, n: number) =>
  x.length <= n ? x : `${x.slice(0, n - 1).replace(/\s+\S*$/, '')}…`

/** A lesson of the site as a subject: its own words, its own drawing. */
export function lessonSubject(x: Lesson): Subject {
  const [first, ...rest] = x.i.split(/(?<=[.!?])\s+/)
  return {
    id: `lesson:${x.p}`,
    topic: 't27',
    to: `${SITE}ru/?lesson=${x.id}#v-${x.view}`,
    slides: [
      s('Урок T27', short(x.t, 80), x.p), // cyrillic-ok
      s('Что узнаешь', short(x.g, 110), x.p), // cyrillic-ok
      s('Коротко', short(first, 120), x.p), // cyrillic-ok
    ],
    text: `Урок: ${x.t}.\n\n${x.g}\n\n${short([first, ...rest.slice(0, 1)].join(' '), 420)}`, // cyrillic-ok
  }
}
