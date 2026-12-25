# 🕉️ AI REELS FRAMEWORK - Новая Архитектура

> *"Из малых кирпичиков строится великий храм."* - **Бхагавад-гита 2.47**

## 🎯 **Принцип декомпозиции**

Каждая функция = одна четкая задача = максимальная переиспользуемость!

---

## 🧩 **Новые специализированные функции**

### 1. 📝 **generateReelsPromptsFunction**
- **ID:** `generate-reels-prompts`
- **Event:** `reels/generate-prompts`
- **Задача:** Создание 6 промптов для изображений
- **Входы:** `user_photo_url`, `template_id`, `additional_prompt`
- **Выходы:** Массив из 6 промптов + отправка клиенту
- **Отправляет клиенту:** ✅ Текст с промптами

### 2. 🎨 **generateReelsImagesFunction**
- **ID:** `generate-reels-images`
- **Event:** `reels/generate-images`
- **Задача:** Генерация 6 AI-изображений по промптам
- **Входы:** Массив промптов
- **Выходы:** 6 изображений + сохранение в БД
- **Отправляет клиенту:** ✅ 6 фотографий

### 3. 🎞️ **generateVideosFromImagesFunction**
- **ID:** `generate-videos-from-images`
- **Event:** `reels/generate-videos-from-images`
- **Задача:** Конвертация изображений в видео
- **Входы:** 6 изображений
- **Выходы:** 6 коротких видео
- **Отправляет клиенту:** ✅ 6 видеофайлов

### 4. 🔗 **concatenateVideosFunction**
- **ID:** `concatenate-videos`
- **Event:** `reels/concatenate-videos`
- **Задача:** Склейка видео с музыкой и переходами
- **Входы:** Массив видеофайлов + настройки
- **Выходы:** Финальный AI Reels
- **Отправляет клиенту:** ✅ Финальное видео

### 5. 🎛️ **orchestrateReelsCreationFunction** (НОВАЯ ОСНОВНАЯ)
- **ID:** `orchestrate-reels-creation`
- **Event:** `reels/orchestrate`
- **Задача:** Координация всего процесса
- **Что делает:**
  1. Вызывает `generateReelsPromptsFunction`
  2. Вызывает `generateReelsImagesFunction`
  3. Вызывает `generateVideosFromImagesFunction`
  4. Вызывает `concatenateVideosFunction`
- **Отправляет клиенту:** ✅ Статус-сообщения о прогрессе

---

## 🔄 **Новый рабочий процесс**

```
User Request → orchestrateReelsCreationFunction
    ↓
1. 📝 generateReelsPromptsFunction
   → Отправляет промпты клиенту
    ↓
2. 🎨 generateReelsImagesFunction  
   → Отправляет 6 фото клиенту
    ↓
3. 🎞️ generateVideosFromImagesFunction
   → Отправляет 6 видео клиенту
    ↓
4. 🔗 concatenateVideosFunction
   → Отправляет финальное видео клиенту
```

---

## 🎯 **Преимущества новой архитектуры**

### ✅ **Переиспользуемость**
- Можно вызвать только склейку видео: `concatenateVideosFunction`
- Можно только сгенерировать изображения: `generateReelsImagesFunction`
- Можно пересоздать видео из готовых фото: `generateVideosFromImagesFunction`

### ✅ **Прозрачность для клиента**
- Клиент видит каждый этап процесса
- Получает промежуточные результаты
- Может остановить процесс на любом этапе

### ✅ **Отладка и мониторинг**
- Каждую функцию можно тестировать отдельно
- Легко найти, где именно произошла ошибка
- Подробная аналитика по каждому этапу

### ✅ **Масштабируемость**
- Легко добавлять новые типы переходов в `concatenateVideosFunction`
- Можно создавать разные варианты `generateReelsImagesFunction` для разных стилей
- Простое A/B тестирование отдельных компонентов

---

## 📊 **Сравнение архитектур**

| Аспект | Старая (монолит) | Новая (микросервисы) |
|---------|------------------|---------------------|
| **Функций** | 1 большая | 5 специализированных |
| **Отладка** | Сложная | Простая |
| **Переиспользование** | Невозможно | Полное |
| **Прозрачность** | Черный ящик | Полная видимость |
| **Тестирование** | Только E2E | Каждый компонент |
| **Масштабирование** | Сложное | Простое |

---

## 🚀 **План миграции**

### Этап 1: Создание новых функций
1. `generateReelsPromptsFunction`
2. `generateReelsImagesFunction` 
3. `generateVideosFromImagesFunction`
4. `concatenateVideosFunction`

### Этап 2: Создание оркестратора
5. `orchestrateReelsCreationFunction`

### Этап 3: Тестирование
- Тестирование каждой функции отдельно
- Тестирование полного пайплайна

### Этап 4: Замена
- Обновление событий в Telegram боте
- Замена `reels/generate` на `reels/orchestrate`

---

## 🎛️ **Новый exports массив**

```typescript
export const functions = [
  // Тестовые
  helloWorld,
  generateReelsSimpleFunction,
  
  // Специализированные
  testCocoageFunction,
  generateCocoageAiReelsFunction,
  
  // Утилитные
  createVideoFromFramesFunction,
  
  // 🆕 AI REELS FRAMEWORK
  generateReelsPromptsFunction,
  generateReelsImagesFunction,
  generateVideosFromImagesFunction,
  concatenateVideosFunction,
  orchestrateReelsCreationFunction,
  
  // 🗑️ DEPRECATED (будет удалена после миграции)
  generateReelsFunction, // <- Старая монолитная функция
]
```

---

*Готов начать создание этого фреймворка! Какую функцию создаем первой?* 🚀 