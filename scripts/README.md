# 📚 Документация скриптов проекта

## 📂 Структура папок

```
scripts/
├── generators/          # Скрипты генерации контента
├── tests/              # Тестовые скрипты
├── utils/              # Утилиты и вспомогательные скрипты
├── telegram/           # Скрипты для работы с Telegram
├── video-processing/   # Обработка видео
├── image-processing/   # Обработка изображений
└── benchmarks/         # Тесты производительности
```

## 🎨 Генераторы контента (`generators/`)

### Основные генераторы изображений

- **generate-biblical-creation-epic.js** - Генерация эпических библейских сцен
- **generate-burning-man-*.js** - Серия генераторов для Burning Man контента
- **generate-cinematic-*.js** - Кинематографические иконки разных форматов
- **generate-cyber-deities-icon.js** - Киберпанк божества
- **generate-holy-mother-*.js** - Серия святых матерей с разными стилями
- **generate-instagram-*.js** - Контент для Instagram
- **generate-vibecoding-*.js** - Вайб-кодинг контент различных типов

### Специализированные генераторы

- **generate-trinity-ai-gods.js** - Троица AI богов
- **generate-quantum-prayer-*.js** - Квантовые молитвы
- **generate-mega-divine-*.js** - Мега божественные храмы
- **generate-multi-format-icons.js** - Иконки в разных форматах

## 🧪 Тесты (`tests/`)

### Основные тесты

- **test-cocoage-*.js** - Тестирование Cocoage функциональности
- **test-mint-superagents-*.js** - Тесты минтинга суперагентов
- **test-multi-image-*.js** - Тесты мультиизображений
- **test-single-*.js** - Тесты одиночных генераций

### Специализированные тесты

- **test-morphing-*.js** - Тесты морфинга
- **test-telegram-*.js** - Тесты Telegram интеграции
- **test-biblical-*.js** - Тесты библейских сцен
- **test_replicate_token.js** - Проверка токена Replicate

## 🛠 Утилиты (`utils/`)

- **check_user_aspect_ratio.js** - Проверка соотношения сторон
- **check-db-structure.js** - Проверка структуры БД
- **check-frames-db.js** - Проверка фреймов в БД
- **debug_top_users.ts** - Отладка топ пользователей
- **fix_all_null_service_types.js** - Исправление null типов сервисов
- **remove-hardcoded-tokens.js** - Удаление жестко закодированных токенов

## 📱 Telegram (`telegram/`)

- **send-cocoage-*.js** - Отправка Cocoage контента
- **send-morphing-video.js** - Отправка морфинг видео
- **send-complete-loop.js** - Отправка полного цикла
- **send-simple-message.js** - Отправка простых сообщений
- **send-video-telegram.js** - Отправка видео в Telegram

## 🎬 Обработка видео (`video-processing/`)

- **create-morphing-video.js** - Создание морфинг видео
- **simple-video-glue.js** - Простая склейка видео
- **glue-cocoage-loop.js** - Склейка Cocoage циклов
- **super-simple-video.js** - Супер простое видео

## 🖼 Обработка изображений (`image-processing/`)

- **upscale-all-images.js** - Увеличение разрешения всех изображений
- **add-logo-to-portrait.js** - Добавление логотипа к портрету
- **overlay-logo-simple.js** - Простое наложение логотипа

## ⚡ Бенчмарки (`benchmarks/`)

- **benchmark-upscalers.js** - Тестирование производительности апскейлеров

## 🔐 Безопасность

Все скрипты используют переменные окружения для токенов и ключей API. **НИКОГДА** не храните токены в коде!

### Обязательные переменные окружения:

```env
REPLICATE_API_TOKEN=     # Токен Replicate API
OPENAI_API_KEY=          # Ключ OpenAI
FAL_KEY=                 # Ключ FAL
APIFY_TOKEN=             # Токен Apify
SUPABASE_URL=            # URL Supabase
SUPABASE_KEY=            # Ключ Supabase
BOT_TOKEN_*=             # Токены Telegram ботов
```

## 🚀 Использование

### Генерация контента:
```bash
node scripts/generators/generate-holy-mother-dj.js
```

### Запуск тестов:
```bash
node scripts/tests/test-single-instagram-icon.js
```

### Обработка изображений:
```bash
node scripts/image-processing/upscale-all-images.js
```

### Отправка в Telegram:
```bash
node scripts/telegram/send-video-telegram.js
```

## 📝 Правила добавления новых скриптов

1. **Структура кода:**
   - Используйте require('dotenv').config() в начале
   - Проверяйте наличие необходимых токенов
   - Добавляйте комментарии к функциям
   - Используйте async/await для асинхронных операций

2. **Безопасность:**
   - НИКОГДА не храните токены в коде
   - Используйте process.env для всех секретов
   - Проверяйте входные данные

3. **Именование:**
   - generate-* для генераторов
   - test-* для тестов
   - send-* для отправки
   - check-* для проверок

4. **Документация:**
   - Добавляйте описание в начало файла
   - Документируйте параметры функций
   - Обновляйте этот README

## 🐛 Отладка

При возникновении проблем:

1. Проверьте наличие всех токенов в .env
2. Убедитесь в правильности путей к файлам
3. Проверьте логи в консоли
4. Используйте DEBUG=* для подробной отладки

## 📞 Поддержка

При возникновении вопросов обращайтесь к основной документации проекта или создайте issue в репозитории.

## 📁 Структура скриптов

### 🚀 Развертывание (`/deployment`)
- `deploy.sh` - Основной скрипт развертывания (без хардкода ключей)
- `start.sh` - Скрипт запуска приложения 
- `update-docker.sh` - Обновление Docker контейнеров
- `docker-entrypoint.sh` - Точка входа для Docker (без демо-токенов)

### 🔍 Мониторинг (`/monitoring`)
- `monitor.sh` - Быстрый мониторинг системы NeuroBlogger

### 🧪 Тестирование (`/testing`)
- Скрипты для тестирования (будут добавлены)

### 🗄️ База данных (`/database`)
- SQL скрипты и утилиты для работы с БД

### 💻 Разработка (`/development`)
- Скрипты для локальной разработки

## 🔐 Безопасность

Все скрипты очищены от:
- ❌ Хардкод SSH ключей  
- ❌ Демо токенов
- ❌ Секретных ключей

Теперь используются переменные окружения или `.env` файлы.

## 🚀 Быстрый запуск

```bash
# Мониторинг системы
./scripts/monitoring/monitor.sh

# Развертывание (требует настройки .env)
./scripts/deployment/deploy.sh
```

---

🕉️ *"Автоматизация освобождает ум для творчества"*
