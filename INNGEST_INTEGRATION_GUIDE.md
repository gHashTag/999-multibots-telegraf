# 🎛️ ТЕХНИЧЕСКОЕ ЗАДАНИЕ: ИНТЕГРАЦИЯ INNGEST

🕉️ **"सर्वे भवन्तु सुखिनः" - "Пусть все существа будут счастливы"**

Полное руководство по интеграции Inngest в проекты по образцу 999-multibots-telegraf.

---

## 📋 ОБЗОР ИНТЕГРАЦИИ

### Что такое Inngest?
- **Система фоновых задач** для Node.js/TypeScript
- **Event-driven архитектура** с очередями и планировщиком
- **Встроенная панель мониторинга** для отслеживания выполнения
- **Пошаговые функции** с автоматическими повторами и обработкой ошибок

### Зачем использовать Inngest?
- ✅ **Асинхронная обработка** тяжелых задач (AI генерация, обработка медиа)
- ✅ **Надежность** - автоматические повторы при сбоях
- ✅ **Мониторинг** - визуальное отслеживание выполнения функций
- ✅ **Масштабируемость** - легкое добавление новых фоновых процессов
- ✅ **Разделение ответственности** - бизнес-логика отделена от веб-сервера

---

## 🚀 ПОШАГОВАЯ ИНТЕГРАЦИЯ

### Шаг 1: Установка зависимостей

```bash
# Основная библиотека Inngest
npm install inngest@^2.7.2

# CLI для разработки (глобально)
npm install -g inngest-cli@latest

# TypeScript типы (если нужно)
npm install -D @types/node
```

### Шаг 2: Создание конфигурационного файла

Создайте `inngest.json` в корне проекта:

```json
{
  "name": "ваш-проект-название",
  "sdk-url": ["http://localhost:ВАШИХ_ПОРТ/api/inngest"],
  "dev": {
    "port": 8288,
    "no-discovery": false
  },
  "description": "Описание вашего проекта",
  "version": "1.0.0"
}
```

### Шаг 3: Настройка переменных окружения

Добавьте в `.env`:

```bash
# Inngest Configuration
INNGEST_EVENT_KEY=local-dev-key-для-development
INNGEST_DEV_SERVER_URL=http://localhost:8288

# Режим разработки
NODE_ENV=development
```

### Шаг 4: Создание клиента Inngest

Создайте файл `src/inngest/client.ts`:

```typescript
import { Inngest } from 'inngest'

// Создаем клиент Inngest
export const inngest = new Inngest({
  id: 'ваш-проект-id',
  name: 'ваш-проект-название',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

// Экспортируем пустой массив функций (будет заполняться)
export const functions: any[] = []
```

### Шаг 5: Создание первой функции

Создайте файл `src/inngest/functions/helloWorld.ts`:

```typescript
import { inngest } from '../client'

export const helloWorldFunction = inngest.createFunction(
  {
    id: 'hello-world',
    name: 'Hello World Function',
  },
  { event: 'test/hello.world' },
  async ({ event, step, logger }) => {
    logger.info('Hello World function started', {
      eventName: event.name,
      eventData: event.data,
    })

    // Пример пошагового выполнения
    await step.sleep('1s')

    const result = await step.run('process-data', async () => {
      // Ваша бизнес-логика здесь
      return {
        message: `Hello from Inngest! Received: ${JSON.stringify(event.data)}`,
        processedAt: new Date().toISOString(),
      }
    })

    logger.info('Hello World function completed', { result })

    return result
  }
)
```

### Шаг 6: Обновление клиента с функциями

Обновите `src/inngest/client.ts`:

```typescript
import { Inngest } from 'inngest'
import { helloWorldFunction } from './functions/helloWorld'

export const inngest = new Inngest({
  id: 'ваш-проект-id',
  name: 'ваш-проект-название',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

// Экспортируем все функции
export const functions = [
  helloWorldFunction,
  // Добавляйте новые функции здесь
]
```

### Шаг 7: Интеграция с Express/API сервером

Если у вас есть Express сервер, добавьте в него:

```typescript
import express from 'express'
import { serve } from 'inngest/express'
import { inngest, functions } from './inngest/client'

const app = express()
const PORT = process.env.PORT || 3000

// Middleware для JSON
app.use(express.json())

// Интеграция Inngest
const inngestHandler = serve(inngest, functions)
app.use('/api/inngest', inngestHandler)

// Тестовый эндпоинт для запуска функций
app.post('/api/test-inngest', async (req, res) => {
  try {
    const result = await inngest.send({
      name: 'test/hello.world',
      data: {
        test: true,
        message: 'Test from API',
        timestamp: new Date().toISOString(),
      },
    })

    res.json({
      status: 'success',
      message: 'Event sent to Inngest',
      eventId: result,
    })
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Failed to send event',
      error: String(error),
    })
  }
})

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`)
})
```

### Шаг 8: Создание скрипта управления Inngest сервером

Создайте `scripts/inngest-manager.sh`:

```bash
#!/bin/bash

# 🎛️ INNGEST DEV SERVER MANAGER
# Священный скрипт для управления единым Inngest Dev Server

INNGEST_PORT=8288
INNGEST_URL="http://localhost:$INNGEST_PORT"

# Цвета для красивого вывода
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# Функция проверки сервера
check_inngest_server() {
    curl -s --max-time 3 "$INNGEST_URL" > /dev/null 2>&1
    return $?
}

# Функция проверки health endpoint
check_inngest_health() {
    local response
    response=$(curl -s --max-time 3 "$INNGEST_URL/health" 2>/dev/null)
    if [[ "$response" == *"OK"* ]] || [[ "$response" == *"status"* ]]; then
        return 0
    else
        return 1
    fi
}

# Функция запуска сервера
start_inngest_server() {
    echo -e "${BLUE}🚀 Запускаем Inngest Dev Server на порту $INNGEST_PORT...${NC}"
    
    # Запускаем в фоне с правильными параметрами
    nohup npx inngest-cli@latest dev --port $INNGEST_PORT > /dev/null 2>&1 &
    local inngest_pid=$!
    
    # Ждем запуска с таймаутом
    local timeout=15
    local counter=0
    
    while [ $counter -lt $timeout ]; do
        if check_inngest_server || check_inngest_health; then
            echo -e "${GREEN}✅ Inngest Dev Server запущен успешно (PID: $inngest_pid)${NC}"
            return 0
        fi
        sleep 1
        counter=$((counter + 1))
        echo -n "."
    done
    
    echo -e "\n${RED}❌ Не удалось запустить Inngest Dev Server за $timeout секунд${NC}"
    return 1
}

# Основная логика
main() {
    echo -e "${BLUE}🎛️  === INNGEST DEV SERVER MANAGER ===${NC}"
    echo -e "${BLUE}🔧 Проверяем единый сервер на $INNGEST_URL${NC}"
    
    # Сначала проверяем простую доступность
    if check_inngest_server; then
        echo -e "${GREEN}✅ Inngest Dev Server найден на $INNGEST_URL${NC}"
        
        # Дополнительно проверяем health
        if check_inngest_health; then
            echo -e "${GREEN}💚 Health check пройден${NC}"
        else
            echo -e "${YELLOW}⚠️  Сервер найден, но health check не прошел${NC}"
        fi
        
    else
        echo -e "${YELLOW}⚠️  Inngest Dev Server не найден${NC}"
        
        # Проверяем, не занят ли порт другим процессом
        if lsof -i :$INNGEST_PORT > /dev/null 2>&1; then
            echo -e "${YELLOW}⚠️  Порт $INNGEST_PORT занят другим процессом${NC}"
            echo -e "${BLUE}🔍 Процессы на порту $INNGEST_PORT:${NC}"
            lsof -i :$INNGEST_PORT | head -5
        fi
        
        # Пытаемся запустить
        if start_inngest_server; then
            echo -e "${GREEN}🎉 Новый Inngest Dev Server успешно запущен${NC}"
        else
            echo -e "${RED}💥 Не удалось запустить Inngest Dev Server${NC}"
            exit 1
        fi
    fi
    
    # Экспортируем переменную окружения
    export INNGEST_DEV_SERVER_URL=$INNGEST_URL
    echo -e "${GREEN}🔧 INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL${NC}"
    
    # Финальная проверка
    echo -e "${BLUE}🎯 Финальная проверка доступности...${NC}"
    if check_inngest_server && check_inngest_health; then
        echo -e "${GREEN}✅ Inngest Dev Server готов к работе!${NC}"
        echo -e "${GREEN}🎛️  Dashboard: $INNGEST_URL${NC}"
        echo -e "${BLUE}🤖 Все агенты могут подключаться к $INNGEST_URL${NC}"
    else
        echo -e "${RED}❌ Проблемы с финальной проверкой Inngest Dev Server${NC}"
        exit 1
    fi
}

# Функция для использования в других скриптах
ensure_inngest_server() {
    if ! check_inngest_server; then
        start_inngest_server
    fi
    export INNGEST_DEV_SERVER_URL=$INNGEST_URL
}

# Если скрипт запущен напрямую, выполняем основную логику
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
```

Сделайте скрипт исполняемым:

```bash
chmod +x scripts/inngest-manager.sh
```

### Шаг 9: Создание скрипта разработки

Создайте `scripts/dev.sh`:

```bash
#!/bin/bash

echo "🚀 Запуск проекта в режиме разработки..."

# Импортируем функции из inngest-manager.sh
source ./scripts/inngest-manager.sh

# Запускаем Inngest Dev Server (если не запущен)
ensure_inngest_server

echo "🎯 Запуск вашего приложения..."

# Запускаем ваше приложение с переменными окружения
INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL npm run start:dev

# Или если используете другую команду:
# INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL node index.js
# INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL bun src/index.ts
```

### Шаг 10: Обновление package.json

Добавьте скрипты в `package.json`:

```json
{
  "scripts": {
    "dev": "./scripts/dev.sh",
    "dev:inngest": "./scripts/inngest-manager.sh",
    "start:dev": "node --watch index.js",
    "test:inngest": "curl -X POST http://localhost:3000/api/test-inngest -H 'Content-Type: application/json' -d '{\"test\": true}'"
  }
}
```

---

## 🎬 ПРИМЕРЫ ФУНКЦИЙ

### Пример 1: Обработка изображений

```typescript
export const processImageFunction = inngest.createFunction(
  {
    id: 'process-image',
    name: 'Process Image',
  },
  { event: 'image/process' },
  async ({ event, step, logger }) => {
    const { imageUrl, userId, transformations } = event.data

    // Шаг 1: Скачивание изображения
    const downloadedImage = await step.run('download-image', async () => {
      logger.info('Downloading image', { imageUrl })
      // Логика скачивания
      return { path: '/tmp/image.jpg', size: 1024000 }
    })

    // Шаг 2: Применение трансформаций
    const processedImage = await step.run('apply-transformations', async () => {
      logger.info('Applying transformations', { transformations })
      // Логика обработки изображения
      return { path: '/tmp/processed_image.jpg', size: 1536000 }
    })

    // Шаг 3: Загрузка результата
    const uploadResult = await step.run('upload-result', async () => {
      logger.info('Uploading processed image')
      // Логика загрузки в облако или отправки пользователю
      return { url: 'https://cdn.example.com/processed.jpg' }
    })

    return {
      success: true,
      originalImage: downloadedImage,
      processedImage: uploadResult,
      userId,
    }
  }
)
```

### Пример 2: Отправка уведомлений с задержкой

```typescript
export const scheduleNotificationFunction = inngest.createFunction(
  {
    id: 'schedule-notification',
    name: 'Schedule Notification',
  },
  { event: 'notification/schedule' },
  async ({ event, step, logger }) => {
    const { userId, message, delayMinutes, channels } = event.data

    // Ожидание указанного времени
    await step.sleep(`${delayMinutes}m`)

    // Отправка в разные каналы
    const results = await step.run('send-notifications', async () => {
      const notifications = []

      for (const channel of channels) {
        try {
          switch (channel.type) {
            case 'email':
              // Отправка email
              notifications.push({
                type: 'email',
                success: true,
                recipient: channel.address,
              })
              break
            case 'telegram':
              // Отправка в Telegram
              notifications.push({
                type: 'telegram',
                success: true,
                chatId: channel.chatId,
              })
              break
            case 'push':
              // Push уведомление
              notifications.push({
                type: 'push',
                success: true,
                deviceId: channel.deviceId,
              })
              break
          }
        } catch (error) {
          notifications.push({
            type: channel.type,
            success: false,
            error: error.message,
          })
        }
      }

      return notifications
    })

    return {
      userId,
      message,
      delayMinutes,
      notifications: results,
      sentAt: new Date().toISOString(),
    }
  }
)
```

### Пример 3: Обработка данных с повторами

```typescript
export const processDataWithRetryFunction = inngest.createFunction(
  {
    id: 'process-data-with-retry',
    name: 'Process Data With Retry',
    retries: 3, // Автоматические повторы при ошибках
  },
  { event: 'data/process' },
  async ({ event, step, logger }) => {
    const { dataUrl, processingOptions } = event.data

    // Шаг с автоматическими повторами
    const result = await step.run('fetch-and-process', async () => {
      try {
        // Получение данных из внешнего API
        const response = await fetch(dataUrl, {
          timeout: 30000, // 30 секунд таймаут
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }

        const data = await response.json()

        // Обработка данных
        const processedData = await processData(data, processingOptions)

        return {
          success: true,
          processedData,
          recordsProcessed: processedData.length,
        }
      } catch (error) {
        logger.error('Processing failed', { error: error.message, dataUrl })
        throw error // Inngest автоматически повторит выполнение
      }
    })

    // Сохранение результатов
    await step.run('save-results', async () => {
      // Сохранение в базу данных
      logger.info('Saving results', { recordsCount: result.recordsProcessed })
      // Логика сохранения...
    })

    return result
  }
)

async function processData(data: any, options: any) {
  // Ваша логика обработки данных
  return data.map((item: any) => ({
    ...item,
    processedAt: new Date().toISOString(),
    ...options,
  }))
}
```

---

## 🎛️ ЕДИНОЕ ПРАВИЛО INNGEST DEV SERVER

### 🚨 КРИТИЧЕСКИ ВАЖНО

**ОДИН INNGEST DEV SERVER = ОДИН ПОРТ = ВСЕ ПРИЛОЖЕНИЯ ПОДКЛЮЧЕНЫ**

### ⚡ ГЛАВНЫЕ ПРАВИЛА

1. **🎯 ЕДИНЫЙ СЕРВЕР**
   - ТОЛЬКО ОДИН Inngest Dev Server на порту **8288**
   - НЕ ЗАПУСКАТЬ новый сервер если уже запущен
   - ВСЕГДА ПРОВЕРЯТЬ перед запуском: `lsof -i :8288`

2. **🔌 ПОДКЛЮЧЕНИЕ**
   ```bash
   # Проверка существующего сервера
   if curl -s http://localhost:8288 > /dev/null; then
       echo "✅ Сервер найден, подключаемся"
   else
       echo "🚀 Запускаем новый сервер"
       npx inngest-cli@latest dev --port 8288 &
   fi
   ```

3. **🔧 ПЕРЕМЕННЫЕ ОКРУЖЕНИЯ**
   ```bash
   export INNGEST_DEV_SERVER_URL=http://localhost:8288
   # НЕ устанавливать INNGEST_DEV_PORT - это не нужно!
   ```

4. **🎛️ ДАШБОРД**
   - ЕДИНЫЙ дашборд: http://localhost:8288
   - Показывает ВСЕ приложения и функции
   - НЕ создавать отдельные дашборды на других портах

---

## 🧪 ТЕСТИРОВАНИЕ ИНТЕГРАЦИИ

### 1. Запуск проекта

```bash
# Запуск всего проекта
npm run dev

# Или отдельно Inngest сервер
npm run dev:inngest
```

### 2. Проверка статуса

```bash
# Проверка Inngest сервера
curl http://localhost:8288/health

# Проверка вашего API
curl http://localhost:3000/api/test-inngest -X POST -H "Content-Type: application/json" -d '{"test": true}'
```

### 3. Мониторинг в браузере

- **Inngest Dashboard**: http://localhost:8288
- **Ваш API**: http://localhost:3000

---

## 📚 СТРУКТУРА ПРОЕКТА

```
ваш-проект/
├── src/
│   ├── inngest/
│   │   ├── client.ts              # Клиент Inngest
│   │   └── functions/
│   │       ├── helloWorld.ts      # Пример функции
│   │       ├── processImage.ts    # Обработка изображений
│   │       └── notifications.ts   # Уведомления
│   ├── api/
│   │   └── server.ts              # Express сервер
│   └── index.ts                   # Главный файл
├── scripts/
│   ├── inngest-manager.sh         # Менеджер Inngest сервера
│   └── dev.sh                     # Скрипт разработки
├── inngest.json                   # Конфигурация Inngest
├── package.json
└── .env
```

---

## 🎯 РЕЗУЛЬТАТ ПРАВИЛЬНОЙ ИНТЕГРАЦИИ

✅ **Один сервер** на порту 8288  
✅ **Все агенты** подключены к одному серверу  
✅ **Единый дашборд** со всеми функциями  
✅ **Никаких конфликтов** портов  
✅ **Автоматическое** управление жизненным циклом  
✅ **Надежная обработка** фоновых задач  
✅ **Визуальный мониторинг** выполнения функций

---

## 🤖 ДОПОЛНИТЕЛЬНЫЕ ФУНКЦИИ

### Event-Driven архитектура

```typescript
// Отправка события из любого места в коде
await inngest.send({
  name: 'user/registered',
  data: {
    userId: 'user_123',
    email: 'user@example.com',
    plan: 'premium',
  },
})

// Функция будет автоматически вызвана
export const welcomeUserFunction = inngest.createFunction(
  { id: 'welcome-user', name: 'Welcome User' },
  { event: 'user/registered' },
  async ({ event }) => {
    // Отправка приветственного email
    // Создание профиля пользователя
    // Настройка аналитики
  }
)
```

### Планирование задач

```typescript
// Планирование задачи на будущее
await inngest.send({
  name: 'report/generate',
  data: { reportType: 'monthly', userId: 'user_123' },
  ts: Date.now() + 1000 * 60 * 60 * 24 * 7, // Через неделю
})
```

### Условное выполнение

```typescript
export const conditionalFunction = inngest.createFunction(
  { id: 'conditional-processing', name: 'Conditional Processing' },
  { event: 'data/received' },
  async ({ event, step }) => {
    if (event.data.priority === 'high') {
      await step.run('high-priority-processing', async () => {
        // Быстрая обработка
      })
    } else {
      await step.sleep('5m') // Ждем 5 минут
      await step.run('normal-processing', async () => {
        // Обычная обработка
      })
    }
  }
)
```

---

## 🔧 ОТЛАДКА И МОНИТОРИНГ

### Логирование

```typescript
export const debugFunction = inngest.createFunction(
  { id: 'debug-example', name: 'Debug Example' },
  { event: 'debug/test' },
  async ({ event, step, logger }) => {
    // Используйте logger для отладки
    logger.info('Function started', { 
      eventData: event.data,
      timestamp: new Date().toISOString()
    })

    logger.warn('Warning message', { 
      someData: 'value' 
    })

    logger.error('Error occurred', { 
      error: 'Error description',
      stack: 'Error stack trace'
    })
  }
)
```

### Мониторинг выполнения

1. **Inngest Dashboard**: http://localhost:8288
   - Просмотр всех функций
   - Статистика выполнения
   - Логи и ошибки
   - Повторы и отладка

2. **API эндпоинты**:
   - `GET /health` - Статус здоровья
   - `GET /runs` - История выполнения
   - `GET /functions` - Список функций

---

## 📝 ЗАКЛЮЧЕНИЕ

Данное техническое задание позволяет полностью интегрировать Inngest в любой Node.js/TypeScript проект по образцу 999-multibots-telegraf.

### Ключевые преимущества:
- 🔄 **Автоматические повторы** при сбоях
- 📊 **Визуальный мониторинг** выполнения
- 🎛️ **Единый сервер** для всех проектов
- 🚀 **Простое масштабирование** функциональности
- 🛡️ **Надежная обработка** фоновых задач

### Следующие шаги:
1. Выполните интеграцию по данному руководству
2. Создайте свои первые функции
3. Настройте мониторинг и логирование
4. Добавьте специфичную для проекта бизнес-логику

---

**_Создано для гармонии между агентами 🤖🤝🤖_**

🕉️ _"Ом Шанти. Пусть код твой будет стабилен, а функции - надежны."_
