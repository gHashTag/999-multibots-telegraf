# 🕉️ АНАЛИЗ INNGEST ФУНКЦИЙ - NeuroBlogger System

> *"Знание функций системы дает власть над ней."* - **Чанакья Нити 15.3**

## 📋 **Обзор всех функций**

В нашей системе **6 Inngest функций**:

```typescript
export const functions = [
  helloWorld,                    // 🧪 Тестовая функция
  generateReelsFunction,         // 🎬 Основная AI Reels генерация
  generateReelsSimpleFunction,   // 🧪 Простой тест AI Reels
  testCocoageFunction,          // 🕉️ COCOAGE демо функция
  createVideoFromFramesFunction, // 🎞️ Создание видео из существующих кадров
  generateCocoageAiReelsFunction // 🕉️ Новая COCOAGE AI Reels функция
]
```

---

## 🔍 **Детальный анализ каждой функции**

### 1. 🧪 **helloWorld**
- **ID:** `hello-world`
- **Event:** `test/hello.world`
- **Назначение:** Простая тестовая функция для проверки работы Inngest
- **Что делает:** Отправляет приветственное сообщение в Telegram
- **Стоимость:** Бесплатно
- **Статус:** ✅ Рабочая

### 2. 🎬 **generateReelsFunction** 
- **ID:** `generate-ai-reels`
- **Event:** `reels/generate`
- **Назначение:** **ОСНОВНАЯ** функция для создания AI Reels
- **Что делает:**
  - Генерирует 6 AI-изображений с консистентным аватаром
  - Создает видео из изображений с переходами
  - Добавляет музыку и брендинг
  - Отправляет финальное видео клиенту
- **Стоимость:** 54 звезды
- **Входные данные:**
  ```typescript
  {
    telegram_id: string
    username: string
    bot_name: string
    template_id: string
    user_photo_url: string
    product_image_url?: string
    product_name?: string
    additional_prompt?: string
    audio_file_path?: string
    is_ru: boolean
  }
  ```
- **Статус:** ✅ Рабочая

### 3. 🧪 **generateReelsSimpleFunction**
- **ID:** `generate-reels-simple`
- **Event:** `reels/generate-simple`
- **Назначение:** Простая тестовая функция без реальной генерации
- **Что делает:**
  - Имитирует процесс создания AI Reels
  - Отправляет тестовые кадры
  - Не тратит реальные ресурсы
- **Стоимость:** Бесплатно
- **Статус:** ✅ Рабочая (для тестов)

### 4. 🕉️ **testCocoageFunction**
- **ID:** `test-cocoage`
- **Event:** `test/cocoage`
- **Назначение:** Демо функция для COCOAGE бренда
- **Что делает:**
  - Создает демо AI Reels для COCOAGE
  - Использует предустановленные промпты
  - Демонстрирует возможности системы
- **Стоимость:** Не указана
- **Статус:** ✅ Рабочая

### 5. 🎞️ **createVideoFromFramesFunction**
- **ID:** `create-video-from-frames`
- **Event:** `video/create-from-frames`
- **Назначение:** Создание видео из уже существующих кадров
- **Что делает:**
  - Извлекает сохраненные кадры из базы данных
  - Создает видео без повторной генерации изображений
  - Экономит ресурсы при пересоздании видео
- **Стоимость:** 50 звезд
- **Входные данные:**
  ```typescript
  {
    telegram_id: string
    template_id: string
    bot_name: string
  }
  ```
- **Статус:** ✅ Рабочая

### 6. 🕉️ **generateCocoageAiReelsFunction** (НОВАЯ)
- **ID:** `generate-cocoage-ai-reels`
- **Event:** `cocoage/ai-reels.generate`
- **Назначение:** **Специализированная** функция для COCOAGE AI Reels
- **Что делает:**
  - Использует настоящие COCOAGE ассеты
  - Конвертирует фото в AI-видео через ByteDance Seedance-1-Pro
  - Склеивает видео с COCOAGE музыкой
  - Отправляет финальный ролик клиенту
- **Технологии:**
  - Replicate API с моделью `bytedance/seedance-1-pro`
  - FFmpeg для склейки видео
  - Локальные COCOAGE ассеты
- **Входные данные:**
  ```typescript
  {
    telegramId: string
    chatId: string
    username: string
    timestamp: number
  }
  ```
- **Статус:** ✅ Рабочая (ТОЛЬКО ЧТО СОЗДАНА И ПРОТЕСТИРОВАНА)

---

## 🎯 **Сравнение функций**

| Функция | Тип | Стоимость | AI Модель | Назначение |
|---------|-----|-----------|-----------|------------|
| `helloWorld` | Тест | 0⭐ | - | Проверка системы |
| `generateReelsFunction` | Основная | 54⭐ | Flux/Midjourney | Полный AI Reels |
| `generateReelsSimpleFunction` | Тест | 0⭐ | - | Демо без генерации |
| `testCocoageFunction` | Демо | ?⭐ | ? | COCOAGE демо |
| `createVideoFromFramesFunction` | Утилита | 50⭐ | - | Видео из готовых кадров |
| `generateCocoageAiReelsFunction` | Специальная | ?⭐ | ByteDance Seedance-1-Pro | COCOAGE AI видео |

---

## 🔄 **Рабочие процессы (Workflows)**

### 📱 **Основной AI Reels Workflow:**
```
User Request → generateReelsFunction → 
  ↓
1. Generate 6 AI Images (Flux/Midjourney)
2. Create Video with Transitions
3. Add Music & Branding
4. Send to Telegram
```

### 🕉️ **COCOAGE AI Workflow:**
```
COCOAGE Request → generateCocoageAiReelsFunction →
  ↓
1. Load COCOAGE Assets (coco01.jpeg, coco02.jpeg)
2. Convert to AI Videos (ByteDance Seedance-1-Pro)
3. Concatenate with COCOAGE Music
4. Send to Client
```

### 🎞️ **Video Recreation Workflow:**
```
Recreation Request → createVideoFromFramesFunction →
  ↓
1. Load Frames from Database
2. Create Video (Skip AI Generation)
3. Send to Telegram
```

---

## 📊 **Статистика использования**

- **Активных функций:** 6
- **Тестовых функций:** 2 (`helloWorld`, `generateReelsSimpleFunction`)
- **Продакшн функций:** 4
- **Специализированных функций:** 2 (`testCocoageFunction`, `generateCocoageAiReelsFunction`)

---

## 🚀 **Последние обновления**

### ✅ **29.01.2025 - COCOAGE AI Reels**
- Создана `generateCocoageAiReelsFunction`
- Исправлены циклические зависимости в Inngest
- Добавлены красивые логи запуска
- Протестирована с Event ID: `01JYXHZ5YJ3KA9VF6B1P3NHXN1`

---

## 🎛️ **Управление функциями**

### 🔍 **Мониторинг:**
- **Inngest Dashboard:** http://localhost:8288
- **Health Check:** http://localhost:2999/api/health
- **Test Endpoint:** http://localhost:2999/api/test-reels-simple

### 🧪 **Тестирование:**
```bash
# Тест COCOAGE функции
node test-cocoage-inngest.js

# Тест простой функции
curl http://localhost:2999/api/test-reels-simple
```

---

*Обновлено: 29.01.2025 16:58* 