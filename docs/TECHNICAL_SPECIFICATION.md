# 📋 Техническое Задание: CinematicFrameGenerator

## 🎯 Назначение

TypeScript-функция для генерации серии кинематографических кадров на основе референсного изображения и промптов с использованием FLUX Kontext API.

## 📝 Функциональные требования

### Входные параметры:
```typescript
interface GenerationConfig {
  referenceImagePath: string;      // Путь к референсному изображению
  basePrompt: string;              // Базовый промпт для всех кадров
  frameCount: number;              // Количество кадров для генерации
  variantsPerFrame: number;        // Количество вариантов каждого кадра
  outputDirectory?: string;        // Папка для сохранения (опционально)
  width?: number;                  // Ширина изображения (по умолчанию 1280)
  height?: number;                 // Высота изображения (по умолчанию 720)
  aspectRatio?: string;            // Соотношение сторон (по умолчанию "16:9")
  generateGallery?: boolean;       // Создавать ли HTML-галерею (по умолчанию true)
}
```

### Выходные данные:
```typescript
interface GenerationResult {
  success: boolean;
  totalFrames: number;
  successfulFrames: number;
  failedFrames: number;
  outputPath: string;
  galleryPath?: string;
  executionTime: number;
  frames: FrameResult[];
}

interface FrameResult {
  frameIndex: number;
  title: string;
  prompt: string;
  variants: VariantResult[];
}

interface VariantResult {
  variantIndex: number;
  success: boolean;
  filename?: string;
  filepath?: string;
  error?: string;
}
```

## 🔧 Технические требования

### Зависимости:
- `replicate` - для API взаимодействия
- `axios` - для загрузки изображений
- `fs/promises` - для файловых операций
- `path` - для работы с путями

### Обработка ошибок:
- Валидация входных параметров
- Проверка существования референсного файла
- Обработка ошибок API
- Retry логика для неудачных запросов (3 попытки)
- Graceful degradation при частичных ошибках

### Производительность:
- Последовательная генерация (избежание rate limiting)
- Прогресс-коллбек для отслеживания состояния
- Возможность остановки/паузы процесса

### Безопасность:
- Валидация путей (предотвращение path traversal)
- Проверка формата файлов
- Санитизация имен файлов

## 📊 Бизнес-логика

### Алгоритм генерации:
1. Валидация входных параметров
2. Загрузка и конвертация референсного изображения в Base64
3. Создание выходной директории с timestamp
4. Генерация промптов для каждого кадра
5. Последовательная генерация кадров:
   - Для каждого кадра создать variantsPerFrame вариантов
   - Отправка запроса к FLUX Kontext API
   - Загрузка и сохранение изображения
   - Обновление прогресса
6. Создание HTML-галереи (если включено)
7. Возврат результата с детальной статистикой

### Генерация промптов:
- Базовый промпт + уникальные дополнения для каждого кадра
- Поддержка шаблонов с плейсхолдерами
- Автоматическое добавление технических параметров

### Именование файлов:
```
frame_{frameIndex:02d}_variant_{variantIndex}.jpg
```

## 🧪 Требования к тестированию

### Unit-тесты:
- Валидация параметров
- Генерация промптов
- Обработка ошибок
- Утилитарные функции

### Integration-тесты:
- Взаимодействие с файловой системой
- API-вызовы (с мокингом)
- Создание HTML-галереи

### E2E-тесты:
- Полный цикл генерации с реальным API
- Проверка результата

## 🎨 Дополнительные возможности

### Конфигурация стилей:
```typescript
interface StylePreset {
  name: string;
  basePrompt: string;
  technicalParams: {
    width: number;
    height: number;
    aspectRatio: string;
    guidanceScale: number;
    numInferenceSteps: number;
  };
}
```

### Прогресс-коллбеки:
```typescript
interface ProgressCallback {
  onFrameStart?: (frameIndex: number, total: number) => void;
  onVariantComplete?: (frameIndex: number, variantIndex: number) => void;
  onFrameComplete?: (frameIndex: number, result: FrameResult) => void;
  onComplete?: (result: GenerationResult) => void;
  onError?: (error: Error, context: any) => void;
}
```

## 📚 Примеры использования

### Базовое использование:
```typescript
const result = await generateCinematicFrames({
  referenceImagePath: './assets/reference.jpg',
  basePrompt: 'Professional cinematic portrait',
  frameCount: 5,
  variantsPerFrame: 3
});
```

### Продвинутое использование:
```typescript
const result = await generateCinematicFrames({
  referenceImagePath: './assets/reference.jpg',
  basePrompt: 'Cyberpunk scene with tiffany blue lighting',
  frameCount: 33,
  variantsPerFrame: 1,
  outputDirectory: './custom-output',
  width: 1920,
  height: 1080,
  aspectRatio: "16:9"
}, {
  onFrameStart: (frame, total) => console.log(`Starting frame ${frame}/${total}`),
  onFrameComplete: (frame, result) => console.log(`Frame ${frame} complete`)
});
```

## 🔍 Критерии приемки

### Функциональность:
- ✅ Генерирует указанное количество кадров и вариантов
- ✅ Создает корректную HTML-галерею
- ✅ Обрабатывает ошибки без падения
- ✅ Возвращает детальную статистику

### Качество кода:
- ✅ 100% покрытие тестами
- ✅ TypeScript без ошибок компиляции
- ✅ ESLint без предупреждений
- ✅ Документация JSDoc

### Производительность:
- ✅ Обработка до 100 кадров без проблем
- ✅ Graceful handling больших объемов
- ✅ Минимальное потребление памяти

---

**Версия:** 1.0  
**Дата:** 07.07.2025  
**Автор:** AI Agent Mode
