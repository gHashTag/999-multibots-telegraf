# 🔗 ПАТТЕРНЫ ВЗАИМОДЕЙСТВИЯ ФУНКЦИЙ

> *"Гармония достигается не сходством, а правильным взаимодействием различий."* - **Упанишады**

## 🎯 **Основные принципы**

### 1. **Session ID Pattern**
Каждый AI Reels процесс имеет уникальный `session_id` для связи всех функций:
```typescript
const sessionId = `${telegram_id}_${Date.now()}_${template_id}`
```

### 2. **Database State Pattern**
Каждая функция сохраняет свой результат в БД и может читать результаты предыдущих:
```typescript
// Функция A сохраняет
await saveToDatabase(sessionId, 'prompts', data)

// Функция B читает
const prompts = await readFromDatabase(sessionId, 'prompts')
```

### 3. **Event Chain Pattern**
Функции могут вызывать друг друга через события:
```typescript
// После завершения промптов
await inngest.send({
  name: 'reels/generate-images',
  data: { session_id: sessionId, telegram_id, prompts }
})
```

---

## 📊 **Схема данных для взаимодействия**

### Общая таблица состояний:
```sql
CREATE TABLE ai_reels_sessions (
  id SERIAL PRIMARY KEY,
  session_id VARCHAR(100) UNIQUE,
  telegram_id BIGINT,
  bot_name VARCHAR(50),
  status VARCHAR(50), -- 'prompts_generated', 'images_generated', etc.
  
  -- Данные каждого этапа
  task_description TEXT,
  prompts JSONB,
  images JSONB,
  videos JSONB,
  final_video JSONB,
  
  -- Метаданные
  style VARCHAR(50),
  prompts_count INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## 🔄 **Workflow паттерны**

### Pattern 1: **Sequential Chain** (Последовательная цепочка)
```typescript
// Оркестратор вызывает функции по очереди
orchestrateReelsCreation → 
  generateReelsPrompts → 
    generateReelsImages → 
      generateVideosFromImages → 
        concatenateVideos
```

### Pattern 2: **Event-Driven Chain** (Событийная цепочка)
```typescript
// Каждая функция сама вызывает следующую
generateReelsPrompts → sends 'reels/generate-images' → 
  generateReelsImages → sends 'reels/generate-videos' → 
    generateVideosFromImages → sends 'reels/concatenate' → 
      concatenateVideos
```

### Pattern 3: **Manual Trigger** (Ручной запуск)
```typescript
// Пользователь может запустить любую функцию отдельно
// Например, пересоздать видео из готовых изображений
generateVideosFromImages(session_id) // Читает images из БД
```

---

## 🛠️ **Утилитные функции**

### 1. **Session Manager**
```typescript
class ReelsSessionManager {
  async createSession(telegram_id: string, task_description: string): Promise<string>
  async getSession(session_id: string): Promise<ReelsSession>
  async updateSession(session_id: string, updates: Partial<ReelsSession>): Promise<void>
  async setStatus(session_id: string, status: string): Promise<void>
}
```

### 2. **Data Validators**
```typescript
function validatePrompts(prompts: any[]): boolean
function validateImages(images: any[]): boolean  
function validateVideos(videos: any[]): boolean
```

### 3. **Progress Notifier**
```typescript
async function notifyProgress(
  telegram_id: string, 
  bot_name: string,
  stage: string, 
  progress: number
): Promise<void>
```

---

## 🎯 **Конкретная реализация для первой функции**

### `generateReelsPromptsFunction` интерфейсы:

```typescript
// Входное событие
interface GeneratePromptsEvent {
  telegram_id: string
  bot_name: string
  task_description: string
  prompts_count?: number
  style?: string
  session_id?: string // Если не указан - создается новый
}

// Результат сохранения в БД
interface SavedPromptsData {
  session_id: string
  prompts: GeneratedPrompt[]
  story_arc: StoryArc
  metadata: PromptsMetadata
}

// Событие для следующей функции
interface GenerateImagesEvent {
  session_id: string
  telegram_id: string
  bot_name: string
  prompts: GeneratedPrompt[]
  style: string
}
```

---

## 🧪 **Тестирование паттернов**

### Тест 1: Полная цепочка
```bash
# Запускаем полный процесс
curl -X POST http://localhost:2999/api/test-prompts \
  -d '{"task_description": "Фитнес трансформация", "prompts_count": 4}'
```

### Тест 2: Отдельная функция
```bash
# Тестируем только генерацию промптов
node test-prompts-only.js
```

### Тест 3: Восстановление из БД
```bash
# Проверяем что можем продолжить с любого этапа
node test-resume-from-prompts.js
```

---

## 🔧 **Рекомендуемая структура файлов**

```
src/inngest_app/functions/
├── reels/
│   ├── generateReelsPromptsFunction.ts
│   ├── generateReelsImagesFunction.ts
│   ├── generateVideosFromImagesFunction.ts
│   ├── concatenateVideosFunction.ts
│   └── orchestrateReelsCreationFunction.ts
├── utils/
│   ├── ReelsSessionManager.ts
│   ├── validators.ts
│   └── progressNotifier.ts
└── types/
    └── reelsTypes.ts
```

---

*Начинаем с `generateReelsPromptsFunction`? Или сначала создадим утилиты?* 🚀 