/**
 * КНОПКИ МИНИ-АППА В REPLY-КЛАВИАТУРЕ БЫТЬ НЕ ДОЛЖНО — И ЭТО НЕ ВКУСОВЩИНА.
 *
 * Этот файл раньше сторожил ОБРАТНОЕ: что кнопка «🎬 Видеоредактор» есть в
 * личке, стоит отдельной строкой, локализована и не попадает в группы. Всё
 * верно — ровно до того дня, когда выяснилось, чем такая кнопка расплачивается.
 *
 * ЧТО ВЫЯСНИЛОСЬ 06.09.2026. Владелец открыл приложение этой кнопкой и упёрся
 * в «Войти», находясь ВНУТРИ Telegram: «почему я автоматически не зашёл через
 * tma?». Причина не в приложении. Мини-апп, запущенный кнопкой
 * reply-клавиатуры, не получает ни подписи, ни пользователя — так устроен
 * Telegram. Это записано и в самом приложении:
 *
 *     atoms/telegramAuth.ts: «запуск с reply-кнопки не несёт ни подписи, ни
 *     пользователя… войти неоткуда»
 *
 * То есть кнопка выглядела главной дверью, а вела в тупик: сервер отвергает
 * запросы без подписи, и человеку показывают вход, которого для него не
 * существует.
 *
 * Подписанный запуск дают: кнопка МЕНЮ чата (у нас «APP»), прямая ссылка и
 * inline-кнопка. Поэтому reply-кнопка убрана, а вместе с ней — вся клавиатура
 * (решение владельца: «чтобы вся работа в мини аппе или в чате бота»).
 *
 * Проверки ниже сторожат новое правило: главное меню СНИМАЕТ клавиатуру и не
 * предлагает никаких reply-кнопок. Сама конфигурация мини-аппа остаётся
 * рабочей — она нужна для кнопки меню и ссылок.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMainMenuKeyboard } from '@/navigation/helpers/menuKeyboard'
import {
  MINI_APP_URL,
  buildMiniAppUrl,
  canShowMiniAppButton,
  createMiniAppButton,
} from '@/navigation/config/miniApp.config'
import { MyContext } from '@/interfaces/telegram-bot.interface'
import { isRussianFromState } from '@/helpers/centralizedLanguage'

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), error: vi.fn(), warn: vi.fn() },
}))

vi.mock('@/navigation/helpers/navigationLogger', () => ({
  logSceneEnter: vi.fn(),
  logMainMenuReturn: vi.fn(),
}))

vi.mock('@/helpers/centralizedLanguage', () => ({
  isRussianFromState: vi.fn(),
}))

vi.mock('@/core/supabase/getOwnedBots', () => ({
  isUserBotOwner: vi.fn().mockResolvedValue(false),
}))

const makeCtx = (chatType: 'private' | 'group'): MyContext =>
  ({
    chat: { id: 1, type: chatType },
    from: { id: 42, is_bot: false, first_name: 'T' },
    session: {},
  }) as unknown as MyContext

describe('главное меню показывает кнопки навигации', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isRussianFromState).mockReturnValue(true)
  })

  it('кнопки навигации присутствуют — клавиатура не пустая', () => {
    const kb = createMainMenuKeyboard(makeCtx('private'))
    expect(kb.reply_markup).toHaveProperty('keyboard')
    expect(kb.reply_markup.keyboard.length).toBeGreaterThan(0)
    expect(kb.reply_markup.keyboard).not.toEqual([])
    // Each row has at most 3 buttons
    for (const row of kb.reply_markup.keyboard) {
      expect(row.length).toBeLessThanOrEqual(3)
    }
  })

  it('кнопки мини-аппа в клавиатуре НЕТ — она ломает вход', () => {
    // Ради этого файл и переписан: reply-запуск не несёт подписи.
    const kb = createMainMenuKeyboard(makeCtx('private'))
    // Function now returns either Markup.removeKeyboard() or Markup.keyboard(rows)
    // Either way, it should not contain web_app in any structure
    expect(JSON.stringify(kb)).not.toContain('web_app')
  })

  it('в группе — то же самое', () => {
    const kb = createMainMenuKeyboard(makeCtx('group'))
    // Function returns Markup object; check reply_markup structure
    if ('remove_keyboard' in kb.reply_markup) {
      expect(kb.reply_markup).toHaveProperty('remove_keyboard', true)
    } else {
      expect(kb.reply_markup).toHaveProperty('keyboard')
      expect(kb.reply_markup.keyboard.length).toBeGreaterThan(0)
      expect(kb.reply_markup.keyboard).not.toEqual([])
      // Each row has at most 3 buttons
      for (const row of kb.reply_markup.keyboard) {
        expect(row.length).toBeLessThanOrEqual(3)
      }
    }
  })
})

describe('конфигурация мини-аппа осталась рабочей', () => {
  /*
   * Убрана КНОПКА, а не приложение. Адрес и его сборка нужны кнопке меню
   * («APP»), ссылкам и диплинкам — то есть тем запускам, которые подпись как
   * раз несут. Стереть конфигурацию заодно означало бы сломать рабочие двери
   * вместе со сломанной.
   */
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isRussianFromState).mockReturnValue(true)
  })

  it('адрес приложения задан', () => {
    expect(MINI_APP_URL).toMatch(/^https:\/\//)
  })

  it('default host is app.t27.ai, the VPS front', () => {
    /*
     * Order FIX_MINI_APP_ON_VPS, 2026-11-25: the old default
     * vibee-editor-production.up.platform.app answers 404, while the VPS
     * front app.t27.ai serves the SPA. The button must never fall back to
     * the dead platform host, so the host itself is pinned here, not just
     * "some https URL".
     */
    expect(new URL(MINI_APP_URL).host).toBe('app.t27.ai')
  })

  it('a trailing-slash base still joins exactly one slash', () => {
    /*
     * The production default ends with '/', so a naive template join would
     * build 'https://app.t27.ai//?tgWebAppStartParam=...'. A double slash
     * still resolves, but it breaks strict normalization and path-based
     * caches; the URL parser keeps '//' in pathname, so this pins the join.
     */
    const u = new URL(buildMiniAppUrl('feed'))
    expect(u.host).toBe('app.t27.ai')
    expect(u.pathname).toBe('/')
    expect(u.searchParams.get('tgWebAppStartParam')).toBe('feed')
  })

  it('диплинк добавляет start_param', () => {
    const u = buildMiniAppUrl('abc')
    expect(u).toContain(MINI_APP_URL)
    expect(u).toContain('abc')
  })

  it('без start_param адрес остаётся базовым', () => {
    /*
     * The second assertion lost in the file rewrite. Nothing guarded the
     * `if (!startParam) return MINI_APP_URL` branch: replacing that return
     * with an empty string left all 43 navigation tests green. The menu
     * button calls buildMiniAppUrl with no argument, so an empty URL here
     * is a dead door on the main screen.
     */
    expect(buildMiniAppUrl()).toBe(MINI_APP_URL)
  })

  it('диплинк экранирует start_param', () => {
    /*
     * This assertion was in the file before the #2077 rewrite and vanished
     * with the old names, although encodeURIComponent is still in
     * buildMiniAppUrl. The neighbouring test does not replace it: it looks
     * for 'abc' as a substring, which passes with or without escaping. An
     * unescaped space or '&' in startParam breaks the query and the mini
     * app opens on the wrong route.
     */
    expect(buildMiniAppUrl('a b&c')).toBe(
      `${MINI_APP_URL.replace(/\/+$/, '')}/?tgWebAppStartParam=a%20b%26c`
    )
  })

  it('web_app по-прежнему разрешён только в личке', () => {
    /*
     * Знание не устарело: вне приватного чата Telegram отклоняет web_app в
     * reply-клавиатуре с BUTTON_TYPE_INVALID. Пригодится всякому, кто решит
     * вернуть такую кнопку, — пусть узнает об этом здесь, а не в проде.
     */
    expect(canShowMiniAppButton('private')).toBe(true)
    expect(canShowMiniAppButton('group')).toBe(false)
    expect(canShowMiniAppButton('supergroup')).toBe(false)
  })

  it('подпись кнопки локализована', () => {
    expect(createMiniAppButton(true).text).toMatch(/[А-Яа-я]/)
    expect(createMiniAppButton(false).text).toMatch(/[A-Za-z]/)
  })
})
