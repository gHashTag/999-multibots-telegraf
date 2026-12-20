import { describe, it, expect } from 'vitest'
import { ЕДИНИЦА_ЦЕНЫ } from './kie-prices.generated'
import {
  refundByTid,
  познаковаяМодель,
  тысячиЗнаковКОплате,
} from './billing-shared'
import {
  РАЗРЕШЕНИЕ_ВИДЕО, // cyrillic-ok: existing constant
  РАЗРЕШЕНИЕ_ЛИПСИНКА, // cyrillic-ok: existing constant
  lipsyncResolutionFor,
} from './kie-web-provider'
import { readFileSync } from 'fs'
import { join as pathJoin } from 'path'
import {
  ИМЯ_В_ПРАЙСЕ, // cyrillic-ok: existing export
  PROVIDER_DEFAULT_RESOLUTION,
} from './kie-price-names'
import {
  длинойУправляемМы,
  длинуЗадаётЧеловек,
  длинуЗадаётФайл,
  посекундныеПоФайлу,
  посекунднаяМодель,
  посекундныеМодели,
  секундыКОплате,
  TOKEN_PRICES,
  priceForKieModel,
  модельныеЦены,
  OPERATION_COST_USD,
  COST_PER_TOKEN_USD,
  НАЦЕНКА,
  PER_SECOND_OPS,
} from './billing-shared'
import { KIE_MODELS } from './kie-models'

/*
 * Budget for a test that imports ./tools (or ./routes) itself (#3750). That
 * import is CPU-bound -- ~1.5 s cold on an idle machine, 4.4-5.0 s at load
 * ~25 -- and is free only when an earlier test in the file already paid it.
 * Run alone (`-t`, a reorder) the test pays it under vitest's 5 s default.
 */
const SLOW_IMPORT_TIMEOUT_MS = 30_000

/**
 * ЦЕНА, НАЗВАННАЯ КЛИЕНТУ, ОБЯЗАНА СОВПАДАТЬ С СПИСАННОЙ.
 *
 * Тесты названы по тому, чего НЕ должно случиться. Проверены возвратом
 * дефекта: убери `НАЦЕНКА` из `priceFor` — падает «наценка действует на все
 * операции»; отдай клиенту `TOKEN_PRICES` вместо `модельныеЦены()` — падает
 * «названная цена совпадает со списываемой».
 */

/** То же выражение, что в `chargeMiniAppUser`: цена модели, иначе цена вида. */
function спишут(op: string, modelId?: string): number {
  const кие = modelId?.startsWith('kie/')
    ? priceForKieModel(modelId.slice(4))
    : null
  return кие ?? TOKEN_PRICES[op] ?? 0
}

/** То же выражение, что в приложении (`Баланс.цена`). */
function назовут(op: string, modelId?: string): number {
  const цены = модельныеЦены()
  return (modelId ? цены[modelId] : undefined) ?? TOKEN_PRICES[op] ?? 0
}

describe('цены', () => {
  it('наценка действует на ВСЕ операции, а не только на модели', () => {
    for (const [op, cost] of Object.entries(OPERATION_COST_USD)) {
      // `toFixed` здесь по той же причине, что и в самой формуле: без него
      // тест закрепил бы лишний токен как правильный ответ.
      expect(TOKEN_PRICES[op]).toBe(
        Math.ceil(Number(((cost * НАЦЕНКА) / COST_PER_TOKEN_USD).toFixed(6)))
      )
      // Продажа по себестоимости — это не «дёшево», это отсутствие наценки.
      expect(TOKEN_PRICES[op]).toBeGreaterThan(
        Math.ceil(cost / COST_PER_TOKEN_USD) - 1
      )
    }
  })

  it('названная цена совпадает со списываемой у КАЖДОЙ модели', () => {
    const расхождения: string[] = []
    for (const [имя] of Object.entries(модельныеЦены())) {
      for (const op of Object.keys(TOKEN_PRICES)) {
        if (назовут(op, имя) !== спишут(op, имя)) {
          расхождения.push(
            `${имя} / ${op}: ${назовут(op, имя)} ≠ ${спишут(op, имя)}`
          )
        }
      }
    }
    expect(расхождения).toEqual([])
  })

  it('модель без своей цены роняет ОБЕ стороны на цену вида', () => {
    // Асимметрия здесь и была бы дефектом: клиент назвал бы одно, сервер взял
    // другое — ровно то, что мы чиним.
    const нет = 'kie/такой-модели-нет'
    expect(модельныеЦены()[нет]).toBeUndefined()
    for (const op of Object.keys(TOKEN_PRICES)) {
      expect(назовут(op, нет)).toBe(спишут(op, нет))
      expect(назовут(op, нет)).toBe(TOKEN_PRICES[op])
    }
  })

  it('точное деление не даёт лишнего токена', () => {
    // 0.035 * 2 / 0.005 == 14, но в двоичной арифметике 14.000000000000002,
    // и наивный ceil брал 15. Замер: лишний токен с четырёх моделей.
    const ц = модельныеЦены()
    expect(ц['kie/seedream/5-pro-text-to-image']).toBe(14)
    expect(ц['kie/seedream/5-pro-image-to-image']).toBe(14)
    expect(ц['kie/ideogram/v3-text-to-image']).toBe(7)
    // Был `elevenlabs/audio-isolation` = 28. Модель осталась без цены: в
    // прайсе KieAI нет строки про выделение голоса вовсе, а стояла ставка
    // «Elevenlabs V3, Text to dialogue» — чужого товара. Взамен закреплены
    // две модели, которые дают ту же точную дробь:
    //   0.04 * 2 / 0.005 = 16.000000000000004 -> наивный ceil дал бы 17
    //   0.06 * 2 / 0.005 = 24.000000000000004 -> и 25
    expect(ц['kie/google/imagen4']).toBe(16)
    expect(ц['kie/elevenlabs/text-to-speech-multilingual-v2']).toBe(24)
  })

  it('модели одного семейства НЕ делят цену самой дешёвой', () => {
    /*
     * Одно имя прайса на несколько наших моделей означало, что цену выбирает
     * правило «бери минимум». Замер: Imagen 4 Fast $0.02, default $0.04,
     * Ultra $0.06 — все три продавались по цене Fast, то есть Ultra втрое
     * ниже себестоимости.
     */
    const ц = модельныеЦены()
    expect(ц['kie/google/imagen4-fast']).toBeLessThan(ц['kie/google/imagen4'])
    expect(ц['kie/google/imagen4']).toBeLessThan(ц['kie/google/imagen4-ultra'])
    expect(ц['kie/elevenlabs/text-to-speech-turbo-2-5']).toBeLessThan(
      ц['kie/elevenlabs/text-to-speech-multilingual-v2']
    )
  })

  it('акционная строка прайса не становится ценой модели', () => {
    // «seedream 5 Pro, input image, First image free» стоит $0.0025 при
    // настоящих $0.035 — правило «бери минимум» выбирало её, и модель
    // продавалась вчетырнадцатеро ниже себестоимости.
    const ц = модельныеЦены()
    expect(ц['kie/seedream/5-pro-text-to-image']).toBeGreaterThan(
      ц['kie/seedream/5-lite-text-to-image']
    )
  })

  it('посекундность не выводится из ВИДА работы', () => {
    // Внутри «видео» единицы разные: 8 моделей «за секунду», 4 «за ролик».
    // Пометка на виде поэтому неверна в принципе, а не «пока неточна».
    expect(посекунднаяМодель('kie/kling/v3-turbo-text-to-video')).toBe(true)
    expect(посекунднаяМодель('kie/grok-imagine/text-to-video')).toBe(true)
    // Картинки посекундными не бывают ни при каких условиях.
    expect(посекунднаяМодель('kie/seedream/5-lite-text-to-image')).toBe(false)
    // Неизвестная модель не должна СЛУЧАЙНО стать посекундной: умножение на
    // длительность там, где цена за ролик, — это счёт в разы больше.
    expect(посекунднаяМодель('kie/такой-модели-нет')).toBe(false)
    expect(посекунднаяМодель(undefined)).toBe(false)
  })

  it('список посекундных моделей назван теми же именами, что шлёт клиент', () => {
    const имена = посекундныеМодели()
    expect(имена.length).toBeGreaterThan(0)
    for (const и of имена) expect(и.startsWith('kie/')).toBe(true)
    // Иначе клиент не найдёт свою модель в списке и промолчит про «/с».
    expect(имена).toContain('kie/kling/v3-turbo-text-to-video')
  })

  it('в списке только те модели, счёт за которые сервер УМНОЖАЕТ', () => {
    /*
     * Список отдаётся клиентам как «эти считаются за секунду», и оба клиента
     * ему верят: приложение множит цену на выбранную длительность, веб пишет
     * «/с». А списание умножает лишь там, где длину задаём мы сами
     * (`длинойУправляемМы` на маршруте видео) — и восемь моделей ехали с
     * пометкой, которой не соответствует ни один счёт.
     *
     * Цена расхождения — ЗАПРЕТ ОПЛАЧИВАЕМОЙ РАБОТЫ. Остаток 20,
     * grok-imagine/text-to-video (5), 6 с: приложение считало 30 и гасило
     * кнопку, сервер за то же нажатие берёт 5.
     */
    const имена = посекундныеМодели()
    expect(имена).not.toContain('kie/grok-imagine/text-to-video')
    expect(имена).not.toContain('kie/bytedance/seedance-2')
    expect(имена).not.toContain('kie/wan/3-0-video')

    // Общее правило, а не перечисление трёх: новая модель с ценой за секунду
    // и контрактом из одного `prompt` не должна попасть в список молча.
    for (const полное of имена) {
      const контракт = KIE_MODELS.find(м => м.id === полное.slice(4))?.needs
      expect(длинойУправляемМы(контракт)).toBe(true)
    }
  })

  it('липсинк остаётся посекундным ВИДОМ работы, раз ушёл из списка моделей', () => {
    /*
     * Длину липсинка задаёт присланный звук, а не выбор в интерфейсе, поэтому
     * его модели из списка ушли. Но счёт за него посекундный (`billedSeconds`
     * на маршруте), и если бы клиенту не осталось НИ ОДНОГО признака, он
     * сравнил бы остаток с ценой секунды и снова получил отказ после нажатия
     * — тот самый дефект, ради которого признак и заводили.
     */
    expect(посекундныеМодели()).not.toContain('kie/infinitalk/from-audio')
    expect(PER_SECOND_OPS).toContain('lipsync_generate')
  })

  it('кривая длительность даёт секунду, а не ноль и не отказ', () => {
    expect(секундыКОплате('6s')).toBe(6)
    expect(секундыКОплате('10s')).toBe(10)
    expect(секундыКОплате(6)).toBe(6)
    // Ноль списал бы НИЧЕГО за сделанную работу; мусор — «invalid billing
    // quantity» вместо счёта. И то и другое хуже минимума в секунду.
    expect(секундыКОплате('')).toBe(1)
    expect(секундыКОплате(undefined)).toBe(1)
    expect(секундыКОплате('0s')).toBe(1)
    expect(секундыКОплате(-5)).toBe(1)
    // Потолок совпадает с проверкой в chargeMiniAppUser.
    expect(секундыКОплате('99999s')).toBe(3600)
  })

  it('модель, чью единицу не перевести в вызов, НЕ ПРОДАЁТСЯ', () => {
    /*
     * «$0.7 за млн токенов» — не цена одной озвучки. Взятая плоско, она
     * давала 280 токенов за работу в доли цента, и Gemini 3.1 Flash стоял в
     * приложении рядом с ElevenLabs по 12.
     *
     * Тест смотрит на ЕДИНИЦУ, а не на список имён: перегенерация таблицы по
     * старому правилу вернёт цену — и этот тест назовёт виноватую модель.
     */
    const цены = модельныеЦены()
    const проданные = Object.keys(ЕДИНИЦА_ЦЕНЫ)
      .filter(id => ЕДИНИЦА_ЦЕНЫ[id] === 'за млн токенов')
      .filter(id => цены[`kie/${id}`] != null)
    expect(проданные).toEqual([])
  })

  it('цена видео привязана к ТОМУ разрешению, которое просит маршрут', () => {
    /*
     * У grok-imagine в прайсе 480p за $0.012 и 720p за $0.0225. Цену брало
     * правило «самый дешёвый вариант», а разрешение слал маршрут — в другом
     * файле, ничего про цену не знающий. Сходилось СЛУЧАЙНО.
     *
     * Тест держит их вместе: поменяете разрешение в маршруте, не поменяв имя
     * в прайсе, — упадёт здесь, а не в счёте.
     */
    /*
     * WHO DECIDES THE RESOLUTION DECIDES WHAT THE NAME MAY SAY. The route
     * sends its resolution only to a model whose contract has the field
     * (`kieInputFor` drops the rest); every other model is billed at the
     * provider's own default, recorded with its source in
     * PROVIDER_DEFAULT_RESOLUTION. A pinned resolution backed by neither is a
     * price read off a row we are never billed at.
     */
    let checked = 0
    const routeResolution: string = РАЗРЕШЕНИЕ_ВИДЕО // cyrillic-ok: existing export
    for (const [наш, имя] of Object.entries(ИМЯ_В_ПРАЙСЕ)) {
      if (typeof имя !== 'string') continue
      const вИмени = имя.match(/(\d{3,4}p)/)
      if (!вИмени) continue
      const id: string = наш // cyrillic-ok: the loop's own name
      const sent = KIE_MODELS.find(m => m.id === id)?.needs.includes(
        'resolution'
      )
      const billedAt = sent ? routeResolution : PROVIDER_DEFAULT_RESOLUTION[id]
      expect(
        вИмени[1],
        `${наш}: цена снята с ${вИмени[1]}, а счёт идёт за ${billedAt}`
      ).toBe(billedAt)
      checked++
    }
    // The denominator: pins exist on both sides of the rule.
    expect(checked).toBeGreaterThanOrEqual(3)
  })

  it('ВОЗВРАТ РАВЕН СПИСАНИЮ у каждой модели', async () => {
    /*
     * Возврат считался по цене ВИДА, списание — по цене МОДЕЛИ. Из 36 пар
     * совпадали две, и расхождение шло в обе стороны:
     *
     *   omnihuman-1-5, 10 с   списано 540, возврат 60   — забрали 480
     *   minimax-h3/t2v        списано 8,   возврат 40   — НАПЕЧАТАЛИ 32
     *
     * Вторая строка страшнее первой: сбой провайдера вызывается кем угодно и
     * повторяется, то есть это кран, а не переплата.
     */
    const цены = модельныеЦены()
    const виды: Record<string, string> = {
      image_generate: 'kie/google/imagen4-ultra',
      video_generate: 'kie/kling/v3-turbo-text-to-video',
      audio_generate: 'kie/elevenlabs/text-to-speech-multilingual-v2',
      lipsync_generate: 'kie/omnihuman-1-5',
    }
    const расхождения: string[] = []
    for (const [оп, модель] of Object.entries(виды)) {
      const списано = (цены[модель] ?? TOKEN_PRICES[оп]) * 10
      let возвращено = 0
      const поддельный = {
        query: async (_т: string, п: unknown[]) => {
          возвращено = Number((п as unknown[])[1])
          return { rows: [{ balance: 0 }] }
        },
      }
      await refundByTid(поддельный as never, '999', оп, 10, модель)
      if (возвращено !== списано) {
        расхождения.push(
          `${оп}/${модель}: списано ${списано}, возврат ${возвращено}`
        )
      }
    }
    expect(расхождения).toEqual([])
  })

  it('озвучка считается по знакам, а не за вызов', () => {
    /*
     * Обе живые TTS-модели тарифицируются за 1000 знаков, а списывалась
     * единица независимо от длины, и предела длины не было вовсе. Текст в
     * 20 000 знаков стоил нам двадцать цен и приносил одну: $1.20 расхода
     * против $0.12 выручки, без потолка.
     */
    expect(
      познаковаяМодель('kie/elevenlabs/text-to-speech-multilingual-v2')
    ).toBe(true)
    expect(познаковаяМодель('kie/kling/v3-turbo-text-to-video')).toBe(false)
    expect(познаковаяМодель(undefined)).toBe(false)

    // Округление ВВЕРХ: провайдер берёт за начатую тысячу.
    expect(тысячиЗнаковКОплате('x'.repeat(1))).toBe(1)
    expect(тысячиЗнаковКОплате('x'.repeat(1000))).toBe(1)
    expect(тысячиЗнаковКОплате('x'.repeat(1001))).toBe(2)
    expect(тысячиЗнаковКОплате('x'.repeat(20000))).toBe(20)
    // Пустое и мусор дают единицу, а не ноль: сделанная работа не бесплатна.
    expect(тысячиЗнаковКОплате('')).toBe(1)
    expect(тысячиЗнаковКОплате(undefined)).toBe(1)
    // Потолок совпадает с проверкой в chargeMiniAppUser.
    expect(тысячиЗнаковКОплате('x'.repeat(9_000_000))).toBe(3600)
  })

  it(
    'таблица цен ОДНА на все пути продажи',
    async () => {
      /*
       * У агентского слоя была СВОЯ копия — без наценки. Общий путь считал
       * 2/12/2/40, агентский продавал по 1/6/1/20, то есть ровно по
       * себестоимости. Обе таблицы по отдельности «посчитаны верно», поэтому
       * сборка молчала; разошлись они ровно вдвое.
       *
       * Тест сравнивает ЧИСЛА двух путей, а не читает импорты: подмена таблицы
       * где угодно снова разведёт их, и это станет видно здесь.
       */
      const агент = await import('./tools')
      for (const [оп, цена] of Object.entries(TOKEN_PRICES)) {
        expect(агент.TOKEN_PRICES[оп], `${оп}: пути разошлись в цене`).toBe(
          цена
        )
      }
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it('за секунды платим только там, где сами их задаём', () => {
    /*
     * Четыре видеомодели тарифицируются провайдером за секунду, а их
     * контракт просит один `prompt`: длительность до провайдера не доходит,
     * длину он выбирает сам. Умножать счёт на запрошенные секунды значило
     * брать деньги за незаказанное.
     *
     * У липсинка наоборот и правильно: длину задаёт присланный ЗВУК.
     */
    expect(длинойУправляемМы(['prompt'])).toBe(false)
    expect(длинойУправляемМы(['prompt', 'duration'])).toBe(true)
    expect(длинойУправляемМы(['image_url', 'audio_url'])).toBe(true)
    expect(длинойУправляемМы(['video_url'])).toBe(true)
    expect(длинойУправляемМы(undefined)).toBe(false)
  })

  it('ни одна цена не равна нулю: бесплатных генераций нет', () => {
    for (const [имя, ц] of Object.entries(модельныеЦены())) {
      expect(ц, имя).toBeGreaterThanOrEqual(1)
    }
    for (const op of Object.keys(TOKEN_PRICES)) {
      expect(TOKEN_PRICES[op], op).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('разрешение выбирает тот, кто назначает цену', () => {
  it('липсинк просит ТО разрешение, с чьей строки взята цена', () => {
    /*
     * Цена модели в каталоге — САМАЯ ДЕШЁВАЯ строка прайса; файл это прямо
     * объявляет. У InfiniteTalk строк две: «up to 15 seconds-480p» за $0.015
     * в секунду и «…-720p» за $0.06 — вчетверо. Маршрут видео от этого давно
     * защищён пином, липсинк не был: веб слал 720p ПО УМОЛЧАНИЮ, приложение
     * 480p, счёт одинаковый. За одну и ту же секунду мы платили вчетверо
     * больше в зависимости от того, откуда пришёл человек.
     */
    expect(РАЗРЕШЕНИЕ_ЛИПСИНКА).toBe('480p')
    // Не константа ради константы: она обязана СТОЯТЬ в запросе к обоим
    // провайдерам, иначе пин остаётся украшением.
    const сервер = readFileSync(
      pathJoin(__dirname, '..', '..', 'render-server.ts'),
      'utf8'
    )
    expect(сервер).not.toMatch(/resolution: resolution \|\| '720p'/)
    expect(сервер).not.toMatch(/resolution: resolution \|\| '480p'/)
    // fal gets the pin; KIE gets the resolution of the row each model is
    // priced at: the pin for the price-list models, 720p for veed/fabric-1,
    // whose cost the owner named at 720p (COST_OUTSIDE_KIE_PRICE_LIST_USD).
    expect(сервер.match(/resolution: РАЗРЕШЕНИЕ_ЛИПСИНКА/g)?.length).toBe(1) // cyrillic-ok: existing names
    expect(
      сервер.match(
        /resolution: lipsyncResolutionFor\(selectedKieModel\)/g
      ) // cyrillic-ok: existing name
      ?.length
    ).toBe(1)
    for (const id of [
      'infinitalk/from-audio',
      'omnihuman-1-5',
      'kling/ai-avatar-standard',
    ])
      expect(lipsyncResolutionFor(id), id).toBe(РАЗРЕШЕНИЕ_ЛИПСИНКА) // cyrillic-ok: existing constant
    expect(lipsyncResolutionFor('veed/fabric-1')).toBe('720p')
  })
})

describe('чип длительности не назначает счёт там, где не доходит до провайдера', () => {
  it('длину задаёт человек ТОЛЬКО при `duration` в контракте', () => {
    expect(длинуЗадаётЧеловек(['prompt', 'duration'])).toBe(true)
    // `video_url` — это НЕ «мы задаём длину»: файл присылают готовым.
    expect(длинуЗадаётЧеловек(['video_url'])).toBe(false)
    expect(длинуЗадаётЧеловек(undefined)).toBe(false)
  })

  it('длину задаёт файл при `video_url` или `audio_url`', () => {
    expect(длинуЗадаётФайл(['video_url'])).toBe(true)
    expect(длинуЗадаётФайл(['image_url', 'audio_url'])).toBe(true)
    expect(длинуЗадаётФайл(['prompt', 'duration'])).toBe(false)
  })

  it('topaz считается по замеру, а не по чипу', () => {
    /*
     * Замер прогоном модулей: чип «6с» давал счёт 96, чип «10с» — 160, и в
     * обоих случаях сборщик входа отправлял ровно `{video_url}`. Один и тот
     * же файл стоил по-разному из-за переключателя, не менявшего НИЧЕГО, а
     * KieAI считал нам настоящую длину ролика.
     */
    expect(посекундныеПоФайлу()).toContain('kie/topaz/video-upscale')
    // Модель с чипом длительности в списке «по замеру» быть не должна:
    // там счёт и заказ совпадают.
    expect(посекундныеПоФайлу()).not.toContain(
      'kie/kling/v3-turbo-text-to-video'
    )
  })

  it('маршрут видео СЧИТАЕТ длину файла, а не берёт её с экрана', () => {
    // Помощник может быть зелёным и не подключённым — семнадцатое правило.
    const сервер = readFileSync(
      pathJoin(__dirname, '..', '..', 'render-server.ts'),
      'utf8'
    )
    // The rule is read by the leg now (billing-shared.ts, videoChargeLength):
    // only the explicit Kie leg measures a file.
    expect(сервер).toMatch(/if \(lengthRule === 'file'\) \{/) // cyrillic-ok: existing variable
    expect(сервер).toMatch(
      /const измерено = await measuredRemoteDuration\(источник\)/
    )
    expect(сервер).toContain('MAX_UPSCALE_SECONDS')
    // Прежнее общее условие не должно вернуться: оно и смешивало два случая.
    expect(сервер).not.toMatch(
      /посекунднаяМодель\(model\) && длинойУправляемМы\(контракт\)/
    )
  })
})

describe('перегенерация не снимает сторожа', () => {
  it('единица остаётся там, где провайдер её назвал, а цену взять нельзя', () => {
    /*
     * Обе таблицы писались из одного поля, и модель с непереводимой единицей
     * теряла ОБА значения. Единица — это причина отказа продавать, и по ней
     * сторожит тест «модель, чью единицу не перевести в вызов, НЕ ПРОДАЁТСЯ».
     * Обнули её — отбор становится пустым, тест зелен и не проверяет ничего.
     *
     * То есть один запуск генератора молча снимал сторожа, поставленного
     * ради конкретного убытка: Gemini TTS продавался за 280 токенов при
     * работе в доли цента.
     */
    const непереводимые = Object.keys(ЕДИНИЦА_ЦЕНЫ).filter(
      id => ЕДИНИЦА_ЦЕНЫ[id] === 'за млн токенов'
    )
    expect(непереводимые.length).toBeGreaterThan(0)
    // И у каждой из них цены НЕТ: единица без цены — это «не продаём».
    for (const id of непереводимые) {
      expect(priceForKieModel(id), `${id} продаётся`).toBeNull()
    }
  })
})
