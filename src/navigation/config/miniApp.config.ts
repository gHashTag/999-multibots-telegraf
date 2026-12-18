/**
 * 🎬 КОНФИГУРАЦИЯ TELEGRAM MINI APP (VIBEE видеоредактор)
 *
 * Мини-апп задеплоен как сервис `vibee-editor` в Railway-проекте 999.
 * Исходники: apps/vibee-editor.
 */

import { Markup } from 'telegraf'
import type { KeyboardButton } from 'telegraf/types'

/**
 * Mini App URL. Taken from PUBLIC_BASE_URL (single source of addresses).
 * No default host: validated at startup (startApplication); if missing,
 * the app fails fast with a clear error before any web_app button is built.
 */
export const MINI_APP_URL: string = process.env.PUBLIC_BASE_URL as string

export const MINI_APP_BUTTON = {
  id: 'videoEditor',
  ru: '🎬 Видеоредактор',
  en: '🎬 Video editor',
} as const

/**
 * Telegram отклоняет web_app-кнопки в reply-клавиатуре вне приватных чатов
 * (BUTTON_TYPE_INVALID), поэтому кнопку показываем только в личке.
 */
export function canShowMiniAppButton(chatType?: string): boolean {
  return chatType === 'private'
}

/**
 * Мини-апп открывается по стартовому маршруту и сам уводит на /feed.
 * startParam соответствует таблице START_PARAM_ROUTES в
 * apps/vibee-editor/player/src/components/Telegram/TelegramProvider.tsx —
 * значения: feed, search, learn, editor, create, avatar, video, image,
 * audio, profile, hive, chat, club, browser.
 */
export function buildMiniAppUrl(startParam?: string): string {
  if (!startParam) return MINI_APP_URL
  return `${MINI_APP_URL}/?tgWebAppStartParam=${encodeURIComponent(startParam)}`
}

/**
 * Кнопка запуска мини-аппа для reply-клавиатуры.
 */
export function createMiniAppButton(
  isRu: boolean,
  startParam?: string
): KeyboardButton {
  return Markup.button.webApp(
    isRu ? MINI_APP_BUTTON.ru : MINI_APP_BUTTON.en,
    buildMiniAppUrl(startParam)
  )
}
