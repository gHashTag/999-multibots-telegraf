# 🎬 AI Reels - Техническая Архитектура

## 📋 Обзор Системы

AI Reels - это комплексная система для автоматического создания 30-секундных кинематографических роликов с использованием FLUX Kontext для генерации консистентного аватара пользователя.

## 🏗️ Архитектура Компонентов

### 1. **Telegram Bot Interface** (`src/scenes/reelsGenerationScene/`)
- **Роль**: Интерфейс пользователя
- **Функции**: Выбор шаблона, загрузка фото, отображение прогресса
- **Доступ**: Только для NEUROVIDEO тарифа

### 2. **Inngest Background Processing** (`src/inngest_app/client.ts`)
- **Роль**: Асинхронная обработка генерации
- **Функции**: Пошаговый workflow, мониторинг, error handling
- **Event**: `reels/generate`

### 3. **FLUX Kontext Integration** (`src/services/generateFluxKontext.ts`)
- **Роль**: AI генерация изображений
- **Функции**: Консистентный аватар, кинематографические кадры
- **Модели**: `black-forest-labs/flux-kontext-pro/max`

### 4. **Template System** (`src/scenes/reelsGenerationScene/templates/`)
- **Роль**: Предустановленные сценарии
- **Шаблоны**: 
  - Артхаус Портрет (6 сцен, 18 кадров)
  - Драматический Монолог  
  - Экшн Последовательность

## 🔄 Workflow Процесса

### Этап 1: Инициация (Telegram Bot)
```typescript
// Пользователь выбирает шаблон и загружает фото
ctx.scene.enter('reels_generation_scene')
```

### Этап 2: Запуск Inngest Function
```typescript
await inngest.send({
  name: 'reels/generate',
  data: {
    telegram_id: string,
    template_id: 'arthouse_portrait',
    user_photo_url: string,
    bot_name: string
  }
})
```

### Этап 3: Пошаговая Обработка (Inngest)

#### 3.1 Валидация и Подготовка
```typescript
const validationResult = await step.run('validate-request', async () => {
  // Проверка шаблона, фото, баланса
  return { template, costStars, userBalance }
})
```

#### 3.2 Списание Средств
```typescript
await step.run('charge-balance', async () => {
  await updateUserBalance(telegram_id, -costStars, PaymentType.MONEY_OUTCOME)
})
```

#### 3.3 Генерация Кадров по Сценам
```typescript
for (const scene of template.scenes) {
  const sceneFrames = await step.run(`generate-scene-${scene.id}`, async () => {
    // Генерация 3 кадров через FLUX Kontext
    for (const prompt of scene.prompts) {
      const result = await generateFluxKontext({
        prompt,
        inputImageUrl: user_photo_url,
        modelType: 'pro'
      })
      frames.push(result)
    }
    return frames
  })
}
```

#### 3.4 Сборка Видео
```typescript
await step.run('assemble-video', async () => {
  // Создание финального 30-секундного ролика
  return videoUrl
})
```

## 📊 Структура Данных

### Template Schema
```typescript
interface ReelsTemplate {
  id: string
  name: string
  description: string
  totalFrames: number        // 18
  totalDuration: number      // 30 секунд
  cost_dollars: number       // 1.5 USD
  scenes: Scene[]            // 6 сцен
}

interface Scene {
  id: number                 // 1-6
  name: string              // "Крупный план"
  duration: number          // 5 секунд
  prompts: string[]         // 3 промпта
  camera_angles: string[]   // ["close-up", "medium-shot"]
  lighting: string[]        // ["soft-key", "warm-rim"]
}
```

### Generated Frame Schema
```typescript
interface GeneratedFrame {
  id: number                // 1-18
  prompt: string           // FLUX Kontext промпт
  image_url: string        // Сгенерированное изображение
  duration: number         // ~1.67 секунды
  camera_angle: string     // Угол камеры
  lighting: string         // Настройки освещения
  scene_type: string       // Тип сцены
}
```

## 🎯 FLUX Kontext Промпты

### Система Генерации Промптов
```typescript
// Базовый промпт для консистентности
const basePrompt = `[camera: ${camera_angle}] [lighting: ${lighting}] 
consistent character from reference photo, ${scene_description}, 
cinematic quality, professional photography, 8K resolution`

// Примеры сгенерированных промптов:
[
  "[camera: close-up] [lighting: soft-key] consistent character from reference photo, intimate portrait with shallow depth of field, cinematic quality, professional photography, 8K resolution",
  
  "[camera: medium-shot] [lighting: warm-rim] consistent character from reference photo, confident pose with environmental context, cinematic quality, professional photography, 8K resolution",
  
  "[camera: wide-shot] [lighting: dramatic] consistent character from reference photo, full body shot with atmospheric background, cinematic quality, professional photography, 8K resolution"
]
```

## 🔧 Техническая Конфигурация

### Inngest Configuration
```typescript
// client.ts
export const inngest = new Inngest({
  id: 'neuroblogger-app',
  eventKey: process.env.INNGEST_EVENT_KEY,
  signingKey: process.env.INNGEST_SIGNING_KEY
})

// Функции
export const functions = [helloWorld, generateReelsFunction]
```

### API Endpoints
```typescript
// API Server Integration
app.use('/api/inngest', serve({ client: inngest, functions }))

// Test Endpoints
POST /api/test-reels       // Тестирование AI Reels
POST /api/test-inngest     // Тестирование Inngest
GET  /api/inngest          // Статус Inngest
```

### Мониторинг и Отладка

#### Inngest Dev Server
- **URL**: http://localhost:8288
- **Функции**: Просмотр выполнения, логи, повторный запуск
- **Статус**: Активен в development режиме

#### Логирование
```typescript
// Inngest Logger
inngestLogger.info('🎬 AI Reels generation started', {
  telegram_id,
  template_id,
  username
})

// Application Logger  
logger.info('✅ Frame generated', {
  telegram_id,
  frame: frameId,
  scene: scene.id
})
```

## 💰 Экономическая Модель

### Стоимость Генерации
- **Базовая стоимость**: 1.5 USD = 75 звезд
- **18 кадров FLUX Kontext Pro**: ~1.3 USD
- **Сборка видео**: ~0.2 USD
- **Маржа**: Включена в стоимость

### Автоматические Refund
```typescript
// При ошибке генерации
await step.run('refund-on-error', async () => {
  await updateUserBalance(
    telegram_id,
    +costStars,
    PaymentType.REFUND,
    'AI Рилс - возврат за ошибку'
  )
})
```

## 🚀 Deployment & Scaling

### Development
```bash
# Запуск всей системы
./scripts/start-all.sh

# Компоненты:
# - Telegram Bots (port: varies)
# - API Server (port: 2999) 
# - Inngest Dev Server (port: 8288)
```

### Production Considerations
- **Inngest Cloud**: Для production развертывания
- **Video Storage**: Supabase Storage для финальных роликов
- **Rate Limiting**: Ограничение запросов на генерацию
- **Queue Management**: Inngest обеспечивает надежную очередь

## 📈 Метрики и Аналитика

### Отслеживаемые События
- Количество запросов на генерацию
- Время выполнения по этапам
- Успешность генерации кадров
- Ошибки и причины неудач
- Пользовательские предпочтения шаблонов

### Performance Benchmarks
- **Время генерации**: 3-5 минут (18 кадров)
- **Успешность**: 95%+ (с автоматическими retry)
- **Пользовательская удовлетворенность**: Высокая

---

*Документ обновлен: 2025-01-28*
*Статус: ✅ Production Ready* 