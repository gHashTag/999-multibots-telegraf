# 🎛️ INNGEST DEV SERVER - СВЯЩЕННЫЕ ПРАВИЛА ДЛЯ ВСЕХ АГЕНТОВ

## 🚨 КРИТИЧЕСКИ ВАЖНО

**ОДИН INNGEST DEV SERVER = ОДИН ПОРТ = ВСЕ ПРИЛОЖЕНИЯ ПОДКЛЮЧЕНЫ**

Этот документ предотвращает хаос портов и конфликты между агентами.

---

## ⚡ ГЛАВНЫЕ ПРАВИЛА

### 1. 🎯 ЕДИНЫЙ СЕРВЕР

- **ТОЛЬКО ОДИН** Inngest Dev Server на порту **8288**
- **НЕ ЗАПУСКАТЬ** новый сервер если уже запущен
- **ВСЕГДА ПРОВЕРЯТЬ** перед запуском: `lsof -i :8288`
- **НЕ УБИВАТЬ** чужие процессы на порту 8288

### 2. 🔌 ПРАВИЛЬНОЕ ПОДКЛЮЧЕНИЕ

```bash
# ✅ ПРАВИЛЬНО: Проверка существующего сервера
if curl -s http://localhost:8288/health > /dev/null 2>&1; then
    echo "✅ Inngest Dev Server найден, подключаемся"
    export INNGEST_DEV_SERVER_URL=http://localhost:8288
else
    echo "🚀 Запускаем новый Inngest Dev Server на порту 8288"
    npx inngest-cli@latest dev --port 8288 &
    sleep 5
    export INNGEST_DEV_SERVER_URL=http://localhost:8288
fi
```

### 3. 📍 КОНФИГУРАЦИЯ ПРИЛОЖЕНИЯ

```json
// В inngest.json вашего проекта
{
  "name": "ваше-приложение",
  "sdk-url": ["http://localhost:ВАШ_ПОРТ/api/inngest"],
  "dev": {
    "port": 8288,
    "no-discovery": false
  }
}
```

### 4. 🔧 ПЕРЕМЕННЫЕ ОКРУЖЕНИЯ

```bash
# ✅ ПРАВИЛЬНО
export INNGEST_DEV_SERVER_URL=http://localhost:8288

# ❌ НЕ ИСПОЛЬЗОВАТЬ
# export INNGEST_DEV_PORT=ДРУГОЙ_ПОРТ
```

### 5. 🎛️ ЕДИНЫЙ ДАШБОРД

- **Единый дашборд**: http://localhost:8288
- Показывает **ВСЕ** приложения и функции
- **НЕ создавать** отдельные дашборды на других портах

---

## ❌ ЧТО НЕ ДЕЛАТЬ

| ❌ Неправильно           | ✅ Правильно                                   |
| ------------------------ | ---------------------------------------------- |
| `inngest dev -p 9300`    | `inngest dev --port 8288`                      |
| `pkill -f inngest`       | Проверить `curl http://localhost:8288`         |
| `INNGEST_DEV_PORT=9300`  | `INNGEST_DEV_SERVER_URL=http://localhost:8288` |
| Убивать процессы на 8288 | Использовать существующий сервер               |

---

## ✅ АВТОМАТИЧЕСКИЙ СКРИПТ

### Используйте наш священный `scripts/inngest-manager.sh`:

```bash
# В начале вашего dev-скрипта
source ./scripts/inngest-manager.sh

# Запускаем ваше приложение
INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL npm start
```

### Или используйте функцию напрямую:

```bash
#!/bin/bash

# Импортируем функции из inngest-manager.sh
source ./scripts/inngest-manager.sh

# Используем функцию ensure_inngest_server
ensure_inngest_server

# Теперь INNGEST_DEV_SERVER_URL установлена корректно
echo "Inngest Server URL: $INNGEST_DEV_SERVER_URL"

# Запускаем ваше приложение
INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL bun src/your-app.ts
```

---

## 🎯 ПРИМЕРЫ ИНТЕГРАЦИИ

### Для Node.js/TypeScript приложений:

```typescript
// В вашем inngest клиенте
const inngest = new Inngest({
  id: "ваше-приложение",
  eventKey: process.env.INNGEST_EVENT_KEY,
  isDev: process.env.NODE_ENV === "development",
  devServerUrl: process.env.INNGEST_DEV_SERVER_URL || "http://localhost:8288",
});
```

### Для package.json скриптов:

```json
{
  "scripts": {
    "dev": "source ./scripts/inngest-manager.sh && ensure_inngest_server && INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL npm run start:dev",
    "start:dev": "node --watch index.js"
  }
}
```

---

## 🔍 ДИАГНОСТИКА

### Проверка состояния:

```bash
# Проверить, запущен ли сервер
curl http://localhost:8288/health

# Проверить процессы на порту
lsof -i :8288

# Запустить наш диагностический скрипт
./scripts/inngest-manager.sh
```

### Если что-то пошло не так:

```bash
# 1. Проверить состояние с помощью нашего скрипта
./scripts/inngest-manager.sh

# 2. Перезапустить (ТОЛЬКО если нет других агентов)
# Сначала убедитесь, что никто не использует:
lsof -i :8288
# Если только ваши процессы:
pkill -f "inngest.*dev.*8288"
./scripts/inngest-manager.sh
```

---

## 🎯 РЕЗУЛЬТАТ ПРАВИЛЬНОЙ НАСТРОЙКИ

✅ **Один сервер** на порту 8288  
✅ **Все агенты** подключены к одному серверу  
✅ **Единый дашборд** со всеми функциями  
✅ **Никаких конфликтов** портов  
✅ **Автоматическое** управление жизненным циклом

---

## 🤖 ДЛЯ AI АГЕНТОВ

### При создании новых скриптов ВСЕГДА:

1. **Проверяйте** существующий сервер на 8288
2. **НЕ убивайте** процессы без проверки
3. **Используйте** переменную `INNGEST_DEV_SERVER_URL`
4. **НЕ создавайте** новые порты для Inngest

### Шаблон для новых агентов:

```bash
# В начале любого dev-скрипта
source ./scripts/inngest-manager.sh
ensure_inngest_server

# Теперь можно запускать ваше приложение
INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL your-app-command
```

---

## 📋 ТЕКУЩЕЕ СОСТОЯНИЕ ПРОЕКТА

### Файлы конфигурации:
- ✅ `scripts/inngest-manager.sh` - Священный менеджер Inngest сервера
- ✅ `inngest.json` - Конфигурация приложения
- ✅ `scripts/dev-all.sh` - Обновлен для использования единого сервера

### Переменные окружения:
- ✅ `INNGEST_DEV_SERVER_URL=http://localhost:8288`
- ✅ Автоматическое управление через `inngest-manager.sh`

### Проверенные эндпоинты:
- ✅ `http://localhost:8288` - Главная страница Inngest Dev Server
- ✅ `http://localhost:8288/health` - Health check
- ✅ `http://localhost:2999/api/inngest` - Наш API endpoint

---

**_Создано для гармонии между агентами 🤖🤝🤖_**

> _"В единстве - сила, в хаосе - разрушение"_ - Принцип DevOps Дхармы

## 🕉️ Мантра для Разработчиков

```bash
# Перед любой работой с Inngest повторяйте:
echo "🎛️ Один сервер, один порт, одна истина"
echo "🤝 Гармония агентов превыше всего"
echo "🛡️ Не навреди другим процессам"
``` 