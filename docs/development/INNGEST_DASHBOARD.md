# 🎯 Inngest Dashboard - Полное Руководство

## 🎉 **ПРОБЛЕМА РЕШЕНА!**

**🕉️ "Переменные окружения - ключи к правильному миру. Без них Inngest блуждает в production иллюзии."**

---

## 🔍 **Что было не так:**

### ❌ **Проблема:**
Inngest Dev Server запускался **БЕЗ** переменных окружения `NODE_ENV=development INNGEST_DEV=1`, поэтому он думал что работает в **production** режиме и показывал ошибку:
```
❌ "Cannot deploy localhost functions to production"
```

### ✅ **Решение:**
1. **Исправлен скрипт** `scripts/start-inngest-dev.sh` - теперь передает переменные правильно
2. **Создан скрипт синхронизации** `scripts/sync-inngest.sh` - автоматическая синхронизация
3. **Добавлена проверка статуса** - мониторинг всей системы

---

## 🚀 **Как запустить систему:**

### 1️⃣ **Простой запуск (Рекомендуется)**
```bash
# Запуск всей системы одной командой
bun dev
```

### 2️⃣ **Раздельный запуск**
```bash
# 1. Запуск бота
bun src/bot.ts

# 2. В новом терминале - Inngest Dashboard  
./scripts/start-inngest-dev.sh
```

### 3️⃣ **Принудительная синхронизация**
```bash
# Если Dashboard показывает "Not Synced"
./scripts/sync-inngest.sh
```

---

## 🎯 **Проверка работы:**

### 📊 **Мониторинг системы**
```bash
# Быстрая проверка статуса
./monitor.sh

# Или через npm
npm run status
```

### 🧪 **Тест AI Reels**
```bash
curl http://localhost:2999/api/test-reels-simple
```

**Ожидаемый результат:**
```json
{
  "status": "success",
  "message": "Simple AI Reels generation started successfully",
  "timestamp": "2025-01-27T20:05:08.655Z"
}
```

---

## 🌐 **URL-ы системы:**

| Сервис | URL | Описание |
|--------|-----|----------|
| **🤖 NeuroBlogger Bot** | `http://localhost:2999` | API + Telegram Bot |
| **⚡ Inngest Dashboard** | `http://localhost:8295` | Мониторинг AI Reels |
| **📋 Bot Health** | `http://localhost:2999/api/health` | Проверка здоровья |
| **🔧 Inngest Functions** | `http://localhost:2999/api/inngest` | Список функций |

---

## 🎬 **Работа с Dashboard:**

### 1️⃣ **Откройте Dashboard**
```
http://localhost:8295
```

### 2️⃣ **Обновите страницу**
- **Ctrl+F5** (Windows/Linux) 
- **Cmd+Shift+R** (Mac)

### 3️⃣ **Проверьте статус**
- Должно появиться приложение **"neuro-blogger"**
- Статус должен быть **"Synced"** (зеленый цвет)
- Должно показывать **2 функции**

### 4️⃣ **Если не синхронизируется:**
1. Нажмите зеленую кнопку **"+ Sync new app"**
2. Введите URL: `http://localhost:2999/api/inngest`
3. Нажмите **"Sync"**

---

## 🔧 **Troubleshooting:**

### ❌ **"Cannot deploy localhost functions to production"**
```bash
# Перезапуск с правильными переменными
pkill -f "inngest.*8295"
./scripts/start-inngest-dev.sh
```

### ❌ **"Not Synced" в Dashboard**
```bash
# Принудительная синхронизация
./scripts/sync-inngest.sh
```

### ❌ **Порт 8295 занят**
```bash
# Освобождение порта
pkill -f "inngest.*8295"
lsof -i :8295  # Проверка
```

### ❌ **Функции не отображаются**
```bash
# Проверка endpoint
curl http://localhost:2999/api/inngest

# Должно показать: "functionsFound": 2
```

---

## 🎯 **Архитектура системы:**

```
🤖 NeuroBlogger Bot (Port 2999)
├── 📡 Telegram Bot Interface  
├── 🌐 API Server (/api/*)
├── 🔧 Inngest Endpoint (/api/inngest)
└── 🎬 AI Reels Functions (2 шт.)
    │
    └── ⚡ Inngest Dashboard (Port 8295)
        ├── 📊 Functions Monitor
        ├── 🔍 Event Tracking  
        └── 🎬 AI Reels Debug
```

---

## 📝 **Логи и мониторинг:**

### 🔍 **Просмотр логов**
```bash
# Логи бота (если запущен через systemd/pm2)
tail -f logs/bot.log

# Логи Inngest (если перенаправлены)  
tail -f logs/inngest.log

# Все логи
tail -f logs/*.log
```

### 📊 **Мониторинг в реальном времени**
```bash
# Статус каждые 30 секунд
watch -n 30 ./monitor.sh
```

---

## 🎉 **Итоговый статус:**

### ✅ **Что работает:**
- ✅ **NeuroBlogger Bot**: Порт 2999 
- ✅ **Inngest Dashboard**: Порт 8295
- ✅ **AI Reels Functions**: 2 функции найдены
- ✅ **Синхронизация**: Автоматическая через API
- ✅ **Переменные окружения**: NODE_ENV=development
- ✅ **Тестирование**: `/api/test-reels-simple` работает

### 🎯 **Следующие шаги:**
1. **Обновите браузер** на `http://localhost:8295`
2. **Проверьте статус "Synced"** в Apps разделе  
3. **Тестируйте AI Reels** через API или Telegram
4. **Мониторьте выполнение** в Dashboard → Runs

**🕉️ "Система восстановлена. Все пути открыты для творчества AI Reels."** 🎬✨ 