# 🏭 Руководство по универсальной фабрике генераторов

## 📋 Оглавление

1. [Введение](#введение)
2. [Быстрый старт](#быстрый-старт)
3. [Конфигурация](#конфигурация)
4. [API провайдеры](#api-провайдеры)
5. [Примеры использования](#примеры-использования)
6. [Расширение функциональности](#расширение-функциональности)

## 🎯 Введение

Универсальная фабрика генераторов решает общий паттерн для всех скриптов генерации изображений:

- ✅ Единообразная структура кода
- ✅ Автоматическая валидация токенов
- ✅ Поддержка разных API (Replicate, FAL, OpenAI)
- ✅ Автоматическое сохранение результатов
- ✅ Генерация HTML галереи
- ✅ Обработка ошибок и повторные попытки

## 🚀 Быстрый старт

### 1. Простейший пример

```javascript
const { GeneratorFactory } = require('./scripts/utils/universal-generator-factory');

const generator = GeneratorFactory.createCustomGenerator({
  name: 'My Generator',
  prompts: ['Beautiful sunset', 'Mountain landscape']
});

generator.generateAll();
```

### 2. С референсными изображениями

```javascript
const generator = GeneratorFactory.createCustomGenerator({
  name: 'Portrait Generator',
  prompts: ['Professional portrait in studio lighting'],
  referenceImages: ['./reference.jpg']
});
```

## ⚙️ Конфигурация

### Основные параметры

| Параметр | Тип | По умолчанию | Описание |
|----------|-----|--------------|----------|
| `name` | string | 'Universal Generator' | Название генератора |
| `description` | string | 'Generates images...' | Описание |
| `outputBaseDir` | string | 'output' | Базовая директория для результатов |
| `apiProvider` | string | 'replicate' | API провайдер |
| `apiModel` | string | 'flux-kontext-pro' | Модель для генерации |
| `width` | number | 1280 | Ширина изображений |
| `height` | number | 720 | Высота изображений |
| `aspectRatio` | string | '16:9' | Соотношение сторон |
| `format` | string | 'jpg' | Формат файлов |
| `delayBetweenRequests` | number | 2000 | Задержка между запросами (мс) |
| `createHTMLGallery` | boolean | true | Создавать HTML галерею |
| `referenceImages` | array | [] | Массив путей к референсным изображениям |
| `prompts` | array | [] | Массив промптов |

### Формат промптов

Промпты могут быть простыми строками:
```javascript
prompts: ['Prompt 1', 'Prompt 2']
```

Или объектами с метаданными:
```javascript
prompts: [
  {
    id: 1,
    title: "Название изображения",
    prompt: "Детальный промпт для генерации",
    customField: "любые дополнительные данные"
  }
]
```

## 🔌 API провайдеры

### Replicate (по умолчанию)

```javascript
{
  apiProvider: 'replicate',
  apiModel: 'black-forest-labs/flux-kontext-pro'
}
```

Требует: `REPLICATE_API_TOKEN` в .env

### FAL

```javascript
{
  apiProvider: 'fal',
  apiModel: 'fal-ai/flux-pro'
}
```

Требует: `FAL_KEY` в .env

### OpenAI (планируется)

```javascript
{
  apiProvider: 'openai',
  apiModel: 'dall-e-3'
}
```

Требует: `OPENAI_API_KEY` в .env

## 📚 Примеры использования

### 1. Генератор Holy Mother

```javascript
const holyMotherPrompts = [
  {
    title: "Holy Mother DJ",
    prompt: "Holy Mother of robots as DJ with mint green book..."
  }
];

const generator = GeneratorFactory.createHolyMotherGenerator(
  holyMotherPrompts,
  {
    outputBaseDir: 'output/holy-mother',
    delayBetweenRequests: 3000
  }
);

await generator.generateAll();
```

### 2. Генератор Cybertruck

```javascript
const generator = GeneratorFactory.createCybertruckGenerator(
  cybertruckPrompts,
  {
    referenceImages: ['./driver.jpg']
  }
);
```

### 3. Кастомный генератор с обработкой результатов

```javascript
const generator = GeneratorFactory.createCustomGenerator({
  name: 'Art Generator',
  prompts: artPrompts,
  apiModel: 'stabilityai/stable-diffusion-3',
  width: 1024,
  height: 1024
});

const results = await generator.generateAll();

// Обработка результатов
results.results.forEach(result => {
  if (result.success) {
    console.log(`✅ ${result.title}: ${result.local_path}`);
  } else {
    console.log(`❌ ${result.title}: ${result.error}`);
  }
});
```

### 4. Генератор с несколькими референсами

```javascript
const generator = GeneratorFactory.createCustomGenerator({
  name: 'Multi-Reference Generator',
  apiModel: 'flux-kontext-apps/multi-image-kontext-max',
  prompts: ['Combine both reference styles'],
  referenceImages: ['./style1.jpg', './style2.jpg']
});
```

## 🔧 Расширение функциональности

### Создание своего типа генератора

```javascript
class MyGeneratorFactory extends GeneratorFactory {
  static createAnimeGenerator(prompts, options = {}) {
    return new UniversalImageGenerator({
      name: 'Anime Style Generator',
      description: 'Generates anime-style artwork',
      apiProvider: 'replicate',
      apiModel: 'cjwbw/waifu-diffusion',
      prompts,
      width: 512,
      height: 768,
      ...options
    });
  }
}
```

### Добавление нового API провайдера

Расширьте метод `initializeApiClient()` и `generateSingleImage()`:

```javascript
case 'myapi':
  return new MyAPIClient({ key: this.config.apiToken });

case 'myapi':
  const result = await client.generate({
    prompt: prompt,
    size: `${this.config.width}x${this.config.height}`
  });
  output = result.imageUrl;
  break;
```

## 🐛 Отладка

### Проверка конфигурации

```javascript
const generator = GeneratorFactory.createCustomGenerator(config);
console.log(generator.config); // Вывод всей конфигурации
```

### Обработка ошибок

```javascript
try {
  await generator.generateAll();
} catch (error) {
  if (error.message.includes('токен')) {
    console.error('Проверьте настройки .env файла');
  } else if (error.message.includes('изображение не найдено')) {
    console.error('Проверьте пути к референсным изображениям');
  }
}
```

## 📈 Производительность

- Используйте `delayBetweenRequests` для контроля нагрузки на API
- Для больших батчей рассмотрите разбиение на части
- Модель `flux-schnell` быстрее, но менее качественная
- Модель `flux-kontext-max` медленнее, но качественнее

## 🎨 Лучшие практики

1. **Организация промптов**: Храните промпты в отдельных файлах
2. **Именование**: Используйте описательные названия в метаданных
3. **Референсы**: Проверяйте размер референсных изображений (оптимально < 2MB)
4. **Токены**: Никогда не храните токены в коде
5. **Галерея**: Используйте HTML галерею для быстрого просмотра результатов

## 🤝 Вклад

При добавлении новых функций:
1. Следуйте существующей структуре кода
2. Добавляйте JSDoc комментарии
3. Обновляйте документацию
4. Тестируйте с разными конфигурациями

---

*Универсальная фабрика генераторов - упрощаем создание AI артов!* 🎨
