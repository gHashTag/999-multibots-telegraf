# 🚀 Запуск NeuroBlogger System

Этот документ описывает, как запустить всю систему NeuroBlogger, включая Telegram Bot, API Server и Inngest Functions.

## 🏗️ Архитектура системы

Система состоит из следующих компонентов:

1. **🤖 Telegram Bot** - Основной бот для взаимодействия с пользователями
2. **🌐 API Server** - Express.js сервер на порту 2999
3. **⚡ Inngest Functions** - Фоновые задачи (включая AI Reels генерацию)
4. **🗄️ Supabase** - База данных
5. **🎨 FLUX Kontext** - AI генерация изображений

## 🚀 Быстрый запуск

### Вариант 1: Универсальный скрипт (Рекомендуется)

```bash
# Запуск всей системы одной командой
./scripts/start-all.sh

# Или через npm/pnpm
pnpm start:all
```

### Вариант 2: Ручной запуск

```bash
# Development режим
NODE_ENV=development bun run dev

# Production режим
NODE_ENV=production ./scripts/start-server.sh
```

## 🔧 Режимы запуска

### 🛠️ Development Mode
- Автоматически определяется если `NODE_ENV != "production"`
- Использует `bun --watch` для hot reload
- Запускается в фоне с выводом PID
- Проверка TypeScript без сборки

### 🏭 Production Mode
- Устанавливается через `NODE_ENV=production`
- Использует PM2 для управления процессами
- Полная сборка TypeScript в `dist/`
- Webhook режим для ботов

## 📊 Проверка статуса

После запуска система автоматически проверит:

### ✅ Процессы
- **Dev**: `bun --watch src/bot.ts`
- **Prod**: PM2 процесс `neuroblogger`

### 🔌 Порты
- **2999** - API Server (основной)
- **3001+** - Webhook порты для ботов (prod)

### 🌐 API Endpoints
- `http://localhost:2999/api/hello` - Тест API
- `http://localhost:2999/api/inngest` - Inngest статус
- `http://localhost:2999/api/test-reels` - Тест AI Reels

## 🧪 Тестирование

### API Endpoints
```bash
# Тест основного API
curl http://localhost:2999/api/hello

# Тест Inngest
curl -X POST http://localhost:2999/api/test-inngest

# Тест AI Reels функции
curl -X POST http://localhost:2999/api/test-reels
```

### Inngest Functions
Система включает следующие функции:
1. **helloWorld** - Тестовая функция
2. **generateReelsFunction** - Генерация AI Reels

## 🛠️ Управление в Production

```bash
# Просмотр логов
pm2 logs neuroblogger

# Статус процессов
pm2 status

# Перезапуск
pm2 restart neuroblogger

# Остановка
pm2 stop neuroblogger

# Мониторинг в реальном времени
pm2 monit
```

## 🛠️ Управление в Development

```bash
# Просмотр логов
tail -f logs/*.log

# Остановка (если известен PID)
kill <PID>

# Перезапуск
./scripts/start-all.sh
```

## 🔧 Переменные окружения

Убедитесь, что файл `.env` содержит:

```env
# Telegram Bot Tokens
BOT_TOKEN_1=your_bot_token_here
BOT_TOKEN_2=...

# Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_service_key

# AI Services
REPLICATE_API_TOKEN=your_replicate_token

# Inngest (optional for dev)
INNGEST_EVENT_KEY=your_inngest_event_key
INNGEST_SIGNING_KEY=your_inngest_signing_key
```

## 🚨 Устранение неполадок

### Порты заняты
```bash
# Автоматическое освобождение портов
node scripts/kill-port.cjs 2999 3001 8288
```

### TypeScript ошибки
```bash
# Проверка типов
pnpm typecheck

# Принудительная сборка
pnpm build:prod
```

### PM2 проблемы
```bash
# Полная очистка PM2
pm2 delete all
pm2 kill

# Переустановка PM2
npm install -g pm2
```

## 🎯 AI Reels функция

После запуска системы AI Reels функция доступна через:

1. **Telegram Bot** - Команда `/reels` (только для NEUROVIDEO тарифа)
2. **API Endpoint** - `POST /api/test-reels` (для тестирования)
3. **Inngest Event** - `reels/generate` (программно)

### Структура события:
```typescript
{
  name: 'reels/generate',
  data: {
    telegram_id: string,
    username: string,
    bot_name: string,
    template: 'arthouse_portrait',
    input_image_url: string
  }
}
```

### 🎬 Текущий статус AI Reels:
- **✅ Inngest функция активна** - Пошаговый workflow с 7 этапами
- **✅ FLUX Kontext интеграция** - Генерация консистентного аватара
- **✅ 18-кадровая система** - 6 сцен по 3 кадра каждая
- **✅ Система шаблонов** - "Артхаус Портрет" с кинематографическими настройками
- **✅ Автоматические refund** - При ошибках генерации
- **✅ Прогресс-трекинг** - Уведомления пользователю в реальном времени
- **✅ Отправка кадров в чат** - Каждый кадр отправляется сразу после генерации
- **✅ Retry логика** - 3 попытки для каждого кадра при ошибках FLUX

### 🖥️ Inngest Dev Server Dashboard:
- **URL**: http://localhost:8288/runs (откройте в браузере)
- **Альтернативный**: http://localhost:8288 (автоматически перенаправит)
- **Подключение**: AI Training Server (порт 4000) - 9 функций
- **AI Reels мониторинг**: Через API и логи (порт 2999) - 2 функции
- **Статус**: ✅ Dev Server активен
- **Архитектура**: См. `PORTS_ARCHITECTURE.md` для деталей

## 📈 Мониторинг

Система автоматически проверяет:
- ✅ Процессы запущены
- ✅ Порты прослушиваются  
- ✅ API endpoints отвечают
- ✅ Inngest functions доступны

---

**🕉️ "Простота - высшая форма сложности"** - *Леонардо да Винчи*

Система готова к работе! 🚀 