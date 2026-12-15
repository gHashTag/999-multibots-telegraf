import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { tamaguiPlugin } from '@tamagui/vite-plugin'
import path from 'path'
import type { PluginOption } from 'vite'
import type { Plugin } from 'vite'
import { apiPreconnectOrigin } from './src/lib/apiOrigin'

// Replicate API proxy plugin
function replicatePlugin(): Plugin {
  const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN || ''

  return {
    name: 'replicate-proxy',
    configureServer(server) {
      // Create prediction endpoint
      server.middlewares.use('/api/replicate/predictions', async (req, res) => {
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
          res.writeHead(200)
          res.end()
          return
        }
        if (req.method !== 'POST') {
          res.writeHead(405).end('Method not allowed')
          return
        }

        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

        try {
          const body = await new Promise<string>(resolve => {
            let data = ''
            req.on('data', chunk => {
              data += chunk
            })
            req.on('end', () => {
              resolve(data)
            })
          })

          const payload = JSON.parse(body)

          const replicateResponse = await fetch(
            'https://api.replicate.com/v1/predictions',
            {
              method: 'POST',
              headers: {
                Authorization: `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
                Prefer: 'wait',
              },
              body: JSON.stringify(payload),
            }
          )

          const result = await replicateResponse.text()

          // Log errors for debugging
          if (!replicateResponse.ok) {
            console.error('Replicate API error:', {
              status: replicateResponse.status,
              statusText: replicateResponse.statusText,
              body: result,
              payload: JSON.stringify(payload).substring(0, 200), // Truncate for logs
            })
          }

          res.writeHead(replicateResponse.status, {
            'Content-Type': 'application/json',
          })
          res.end(result)
        } catch (error: any) {
          console.error('Replicate proxy error:', error)
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({ error: error?.message || 'Replicate proxy error' })
          )
        }
      })

      // Poll endpoint for checking prediction status
      server.middlewares.use('/api/replicate/poll', async (req, res) => {
        if (req.method !== 'GET') {
          res.writeHead(405).end('Method not allowed')
          return
        }

        res.setHeader('Access-Control-Allow-Origin', '*')

        try {
          const url = new URL(req.url!, `http://${req.headers.host}`)
          const pollUrl = url.searchParams.get('url')

          if (!pollUrl) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Missing url parameter' }))
            return
          }

          const replicateResponse = await fetch(pollUrl, {
            headers: {
              Authorization: `Token ${REPLICATE_API_TOKEN}`,
            },
          })

          const result = await replicateResponse.text()
          res.writeHead(replicateResponse.status, {
            'Content-Type': 'application/json',
          })
          res.end(result)
        } catch (error: any) {
          console.error('Replicate poll error:', error)
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({ error: error?.message || 'Replicate poll error' })
          )
        }
      })
    },
  }
}

/**
 * ВЫРЕЗАТЬ ПОДСТАВНОЙ TELEGRAM ИЗ ЛЮБОЙ НЕ-DEV СБОРКИ.
 *
 * Заведено 07.09.2026, после того как проверка `telegram-dev-mock.test.ts`
 * дважды поймала подставку в продакшен-бандле.
 *
 * Первая попытка защиты — `import.meta.env.DEV` внутри самого модуля: ветка
 * мертва, но модуль остаётся в графе, и строки уезжают в бандл. Вторая —
 * динамический импорт под тем же условием: Rollup выпустил его ОТДЕЛЬНЫМ
 * КУСКОМ, который никто не грузит, но который лежит на сервере и доступен по
 * адресу.
 *
 * Надёжно только одно: в не-dev сборке модуля просто НЕТ. Подмена на пустышку
 * делает это на уровне разрешения путей, до всякой оптимизации, и не зависит
 * от того, насколько умён минификатор в этом году.
 */
function вырезатьПодставнойTelegram(): PluginOption {
  const ПУСТЫШКА = 'export function включитьПодставнойTelegram() {}'
  return {
    name: 'вырезать-подставной-telegram',
    apply: 'build',
    enforce: 'pre',
    load(id: string) {
      /*
       * Условия на NODE_ENV здесь НЕТ намеренно.
       *
       * Первая версия сверялась с `process.env.NODE_ENV`, и подставка снова
       * уехала в бандл: в дочернем процессе сборки переменная оказалась не
       * той, что ожидалось, а проверка молча вернула «не продакшен».
       *
       * `apply: 'build'` уже говорит всё нужное: dev-сервер — это `serve`, и
       * туда плагин не попадает вовсе. Любая СБОРКА получает пустышку. Одно
       * условие вместо двух, и оно проверяется тестом.
       */
      return id.includes('telegramDevMock') ? ПУСТЫШКА : null
    },
  }
}

/**
 * OPEN THE CONNECTION TO THE API WHILE THE BUNDLE IS STILL DOWNLOADING.
 *
 * Measured 2026-09-24: the render's origin costs 82 ms of DNS and 198 ms of TLS,
 * and none of it starts until the first API call -- which cannot happen until
 * the HTML, the main bundle and the route chunk have arrived. This tag moves
 * that handshake to the top of the page.
 *
 * The host comes from VITE_API_URL, the same value the app itself uses, so
 * there is no second place to get it wrong (src/lib/apiOrigin.ts). When the API
 * is same-origin -- which is where the one-service question leads -- the helper
 * returns null and the tag is simply not written.
 */
function preconnectToApi(): Plugin {
  let origin: string | null = null
  return {
    name: 'preconnect-to-api',
    configResolved(config) {
      origin = apiPreconnectOrigin(config.env?.VITE_API_URL as string)
    },
    transformIndexHtml() {
      if (!origin) return []
      return [
        {
          tag: 'link',
          attrs: { rel: 'preconnect', href: origin, crossorigin: '' },
          injectTo: 'head-prepend',
        },
        // Old browsers and a few in-app webviews ignore preconnect; the lookup
        // alone is 82 ms of the 280 and costs nothing to ask for twice.
        {
          tag: 'link',
          attrs: { rel: 'dns-prefetch', href: origin },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

export default defineConfig({
  plugins: [
    вырезатьПодставнойTelegram(),
    react(),
    tamaguiPlugin({
      config: './tamagui.config.ts',
      components: ['tamagui', '@tamagui/core'],
      disableExtraction: true,
    }),
    replicatePlugin(),
    preconnectToApi(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@compositions': path.resolve(__dirname, './src/compositions'),
      '@vibee/atoms': path.resolve(__dirname, '../packages/vibee-atoms/src'),
      '@vibee/ui': path.resolve(__dirname, '../packages/ui/src'),
      '@vibee/ui/timeline': path.resolve(
        __dirname,
        '../packages/ui/src/timeline'
      ),
      'react/jsx-dev-runtime': path.resolve(
        __dirname,
        'node_modules/react/jsx-dev-runtime.js'
      ),
      'react/jsx-runtime': path.resolve(
        __dirname,
        'node_modules/react/jsx-runtime.js'
      ),
      'react-dom/client': path.resolve(
        __dirname,
        'node_modules/react-dom/client.js'
      ),
      react: path.resolve(__dirname, 'node_modules/react'),
      'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
    },
    dedupe: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-dom/client',
      'jotai',
    ],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-dom/client',
      '@remotion/player',
      'remotion',
      'jotai',
    ],
  },
  server: {
    port: 5174,
    fs: {
      allow: [
        path.resolve(__dirname, '.'),
        path.resolve(__dirname, '../packages'),
      ],
    },
    proxy: {
      /*
       * The person's own browser, under the dev origin.
       *
       * Production serves this through nginx in the same image as this
       * bundle (apps/vibee-editor/nginx/default.conf.template), for the
       * cookie reason written there. Without the same route in dev, the
       * developer would be testing a different shape than the user gets --
       * an iframe here and a separate tab there.
       */
      '/live': {
        target: 'https://vibee-render-production.up.railway.app',
        changeOrigin: true,
        secure: true,
        ws: true,
      },
      '/api': {
        target: 'http://localhost:3333',
        changeOrigin: true,
        // Don't proxy /api/replicate - handle it in middleware
        bypass: req => {
          if (req.url?.startsWith('/api/replicate')) {
            return '/api/replicate' // This will be handled by middleware
          }
          return null
        },
        rewrite: path => path.replace(/^\/api/, ''),
      },
      '/renders': {
        target: 'http://localhost:3333',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        /**
         * ЗНАЧКИ — ОДНИМ ФАЙЛОМ, а не тридцатью.
         *
         * Замер сборки 2026-08-26: 45 чанков, из них 30 меньше 2 КБ, самые
         * мелкие — 120–154 байта (`check`, `chevron-down`, `plus`). Каждый
         * такой файл на телефоне это отдельный запрос: rollup режет
         * lucide-react по одной иконке на модуль, и маршрут редактора просил
         * дюжину с лишним таких залпом.
         *
         * Ценой был чёрный экран: сорвавшаяся загрузка любого из них убивала
         * монтирование целиком (запасной экран теперь хотя бы говорит об
         * этом словами, но лечить надо причину).
         *
         * Кладём все иконки в один чанк. Он кэшируется целиком и почти не
         * меняется между сборками, поэтому «лишний» вес приходит один раз, а
         * экономятся десятки round trip'ов на каждом холодном заходе.
         */
        manualChunks(id: string) {
          if (id.includes('node_modules/lucide-react')) return 'icons'
          return undefined
        },
      },
    },
  },
  preview: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:3333',
        changeOrigin: true,
        bypass: req => {
          if (req.url?.startsWith('/api/replicate')) {
            return '/api/replicate'
          }
          return null
        },
        rewrite: path => path.replace(/^\/api/, ''),
      },
      '/renders': {
        target: 'http://localhost:3333',
        changeOrigin: true,
      },
    },
  },
})
