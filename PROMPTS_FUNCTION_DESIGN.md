# 📝 generateReelsPromptsFunction - Детальный Дизайн

> *"Слова - это семена образов, а образы - основа всех творений."* - **Ригведа 10.125**

## 🎯 **Основная задача**
Генерировать **логически связанные промпты** для создания AI Reels на основе текстового описания задачи.

---

## 📥 **Входные параметры**

```typescript
interface GeneratePromptsEvent {
  telegram_id: string           // ID пользователя
  bot_name: string             // Имя бота для отправки
  task_description: string     // 🔥 ОСНОВНОЙ ВХОД: описание задачи текстом
  prompts_count?: number       // Количество промптов (по умолчанию 6)
  style?: string              // Стиль: "luxury", "fitness", "cocoage", "minimal"
  duration_per_frame?: number // Длительность каждого кадра в секундах
  aspect_ratio?: string       // Соотношение сторон: "16:9", "9:16", "1:1"
  language?: "ru" | "en"      // Язык промптов
}
```

## 📤 **Выходные данные**

```typescript
interface GeneratedPrompts {
  prompts: Array<{
    id: number
    prompt: string
    camera_angle: string        // "close-up", "medium-shot", "wide-shot"
    scene_description: string   // Краткое описание сцены
    transition_hint: string     // Подсказка для перехода к следующему кадру
    duration: number           // Длительность кадра
  }>
  story_arc: {
    beginning: string          // Начало истории
    middle: string            // Развитие
    climax: string            // Кульминация
    ending: string            // Завершение
  }
  metadata: {
    total_duration: number    // Общая длительность
    style: string            // Использованный стиль
    consistency_character: string // Описание главного персонажа
  }
}
```

---

## 🧠 **Логика генерации промптов**

### 1. **Анализ задачи**
```typescript
// Пример входа: "Создай реклама для нового фитнес-приложения, показывающую трансформацию девушки"

const taskAnalysis = {
  category: "fitness",           // Определяем категорию
  mainCharacter: "девушка",      // Главный персонаж
  goal: "трансформация",         // Цель/история
  product: "фитнес-приложение",  // Продукт
  tone: "мотивационный"          // Тон/настроение
}
```

### 2. **Создание сюжетной арки**
```typescript
const storyArc = {
  beginning: "Девушка недовольна своей формой, смотрит в зеркало",
  middle: "Скачивает приложение, начинает тренировки, прогресс",
  climax: "Интенсивная тренировка, пот, усилие, решимость",
  ending: "Результат - красивая фигура, уверенность, счастье"
}
```

### 3. **Генерация связанных промптов**
```typescript
const prompts = [
  {
    id: 1,
    prompt: "Young woman looking disappointed at herself in mirror, soft morning light, realistic photography, 4K",
    camera_angle: "medium-shot",
    scene_description: "Недовольство собой",
    transition_hint: "Zoom to phone screen",
    duration: 3
  },
  {
    id: 2, 
    prompt: "Same woman downloading fitness app on smartphone, determined expression, close-up on screen, modern UI",
    camera_angle: "close-up",
    scene_description: "Скачивание приложения", 
    transition_hint: "Swipe to workout scene",
    duration: 2
  },
  // ... остальные промпты
]
```

---

## 🎨 **Паттерны стилей**

### 💎 **Luxury Style**
- Золотые тона, роскошь, элегантность
- Камеры: много close-up, cinematic lighting
- Переходы: плавные, изысканные

### 💪 **Fitness Style** 
- Энергичность, движение, мотивация
- Камеры: динамичные ракурсы, wide-shot для тренировок
- Переходы: быстрые, энергичные

### 🕉️ **COCOAGE Style**
- Косметика, красота, уход за собой
- Камеры: макро для продуктов, портреты для лица
- Переходы: мягкие, женственные

### 🎯 **Minimal Style**
- Чистота, простота, фокус на сути
- Камеры: статичные, симметричные
- Переходы: четкие, без излишеств

---

## 🔄 **Алгоритм работы функции**

```typescript
async function generateReelsPrompts(event: GeneratePromptsEvent) {
  // 1. Анализируем задачу
  const analysis = await analyzeTaskDescription(event.task_description)
  
  // 2. Определяем стиль (автоматически или из параметра)
  const style = event.style || detectStyleFromTask(analysis)
  
  // 3. Создаем сюжетную арку
  const storyArc = await createStoryArc(analysis, event.prompts_count)
  
  // 4. Генерируем промпты с логической связью
  const prompts = await generateLinkedPrompts(storyArc, style, event.prompts_count)
  
  // 5. Отправляем результат клиенту
  await sendPromptsToUser(event.telegram_id, prompts, event.bot_name)
  
  // 6. Сохраняем в БД для следующих функций
  await savePromptsToDatabase(event.telegram_id, prompts)
  
  return { success: true, prompts }
}
```

---

## 📱 **Отправка клиенту**

### Формат сообщения:
```
🎬 ПРОМПТЫ ДЛЯ AI REELS ГОТОВЫ!

📖 История: Трансформация через фитнес
🎭 Стиль: Fitness
⏱️ Общая длительность: 18 секунд
🎯 Кадров: 6

📝 ПРОМПТЫ:

1️⃣ [3 сек] 📷 Medium-shot
"Young woman looking disappointed at herself in mirror..."
🔄 Переход: Zoom to phone screen

2️⃣ [2 сек] 📷 Close-up  
"Same woman downloading fitness app on smartphone..."
🔄 Переход: Swipe to workout scene

... (остальные промпты)

✅ Промпты сохранены! 
🚀 Следующий шаг: Генерация изображений
```

---

## 🔧 **Технические детали**

### AI Модель для генерации:
- **Основная:** OpenAI GPT-4 или Claude
- **Специализация:** Промпт-инжиниринг для Midjourney/DALL-E
- **Fallback:** Локальные шаблоны

### База данных:
```sql
-- Таблица для хранения промптов
CREATE TABLE ai_reels_prompts (
  id SERIAL PRIMARY KEY,
  telegram_id BIGINT,
  session_id VARCHAR(100),
  prompts JSONB,
  story_arc JSONB,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Валидация входных данных:
- `task_description`: минимум 10 символов
- `prompts_count`: от 3 до 20
- `style`: один из предустановленных или "auto"

---

## 🧪 **Тестовые сценарии**

### Тест 1: Фитнес реклама
```typescript
{
  task_description: "Реклама фитнес-приложения с трансформацией девушки",
  prompts_count: 6,
  style: "fitness"
}
```

### Тест 2: Люксовый бренд
```typescript
{
  task_description: "Презентация нового парфюма для успешных женщин", 
  prompts_count: 8,
  style: "luxury"
}
```

### Тест 3: Автоопределение стиля
```typescript
{
  task_description: "Показать как девушка использует новый крем для лица",
  prompts_count: 4
  // style не указан - функция определит сама
}
```

---

*Готов к реализации! Начинаем создавать эту функцию?* 🚀 