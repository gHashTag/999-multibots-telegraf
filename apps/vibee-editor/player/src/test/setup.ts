/**
 * Общая настройка прогона тестов плеера.
 *
 * ПОЧЕМУ ЭТОТ ФАЙЛ ПОЯВИЛСЯ ТОЛЬКО СЕЙЧАС. `vitest.config.ts` ссылается на
 * него строкой `setupFiles: './src/test/setup.ts'` — а самого файла не было
 * ни в рабочем дереве, ни в git. Любой прогон падал на загрузке:
 *
 *   Error: Failed to load url .../src/test/setup.ts. Does the file exist?
 *
 * Падение происходит ДО первого теста, поэтому в плеере не исполнялся ни один
 * assert из шести файлов тестов — включая тесты `errorMessages`, которые
 * описывают ровно тот разбор ошибок, что мы правим рядом.
 *
 * Наполнение намеренно минимальное. Ни `@testing-library/jest-dom`, ни
 * `@testing-library/react` в зависимостях нет (проверено по package.json), и
 * тянуть их сюда ради красоты значило бы менять состав пакета под предлогом
 * «починки настройки». Всё, что нужно этим шести файлам, — окружение jsdom,
 * и оно задано в самом конфиге.
 *
 * Здесь только то, что реально требуется от общей настройки: сброс состояния
 * между тестами, чтобы порядок их запуска не влиял на результат.
 */

import { afterAll, afterEach, expect, vi } from 'vitest'
import { installNoNetwork } from '../../../packages/test-guard/no-network.mjs'

// NO PLAYER TEST REACHES THE NETWORK. Measured 2026-10-08: seven test files
// called the PRODUCTION render -- the welcome page's traffic beacon, a pay
// outcome, a voice synthesis among them -- because API_BASE falls back to it.
// fetch, DNS and TCP to any host but this machine now fail the test that
// asked, by file and host. Why and how:
// apps/vibee-editor/packages/test-guard/no-network.mjs.
installNoNetwork({
  afterEach,
  afterAll,
  testPath: () => expect.getState().testPath,
})

// Node 22.22 exposes an experimental global `localStorage` placeholder that
// is undefined unless --localstorage-file is passed. It shadows jsdom's real
// implementation, so legacy storage tests fail before their first assertion.
// The app itself is unchanged; the test global must point at the browser
// object supplied by the configured jsdom environment.
const storageIsUsable =
  typeof globalThis.localStorage !== 'undefined' &&
  typeof globalThis.localStorage?.clear === 'function'

if (!storageIsUsable) {
  const values = new Map<string, string>()
  const memoryStorage = {
    get length() {
      return values.size
    },
    key(index: number) {
      return [...values.keys()][index] ?? null
    },
    getItem(key: string) {
      return values.get(String(key)) ?? null
    },
    setItem(key: string, value: string) {
      const normalized = String(key)
      values.set(normalized, String(value))
      Object.defineProperty(memoryStorage, normalized, {
        configurable: true,
        enumerable: true,
        get: () => values.get(normalized),
      })
    },
    removeItem(key: string) {
      const normalized = String(key)
      values.delete(normalized)
      delete (memoryStorage as Record<string, unknown>)[normalized]
    },
    clear() {
      for (const key of values.keys()) {
        delete (memoryStorage as Record<string, unknown>)[key]
      }
      values.clear()
    },
  } as Storage
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: memoryStorage,
  })
}

afterEach(() => {
  // Моки, заведённые в одном тесте, не должны утекать в следующий: иначе
  // прогон зависит от порядка файлов, а он у vitest не гарантирован.
  vi.restoreAllMocks()
  vi.clearAllTimers()
})

// jsdom does not implement matchMedia, and any component that asks about
// prefers-reduced-motion crashes the whole render instead of one test --
// the welcome page mounts the onboarding, which asks (Onboarding.tsx via
// hooks/useReducedMotion.ts). Without this stub that crash took the entire
// welcome suite down on 2026-12-13. The stub answers "no preference", which
// is what a desktop test environment should report; tests that need the
// other answer stub the method themselves.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}
