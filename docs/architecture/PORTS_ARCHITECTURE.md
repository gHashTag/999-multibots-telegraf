# 🌐 Архитектура Портов - Система NeuroBlogger

## 🎯 Обзор Системы

Наша система состоит из **трех независимых серверов**, каждый со своими функциями и портами:

```
┌─────────────────────────────────────────────────────────────┐
│                    🕉️ СИСТЕМА NEUROBLOGGER                   │
├─────────────────────────────────────────────────────────────┤
│  📱 Telegram Bot + API Server     │  ⚡ Inngest Dashboard    │
│  🔗 Port 2999                     │  🔗 Port 8288           │
│  • AI Reels Generation            │  • Functions Monitor    │
│  • Telegram Bot Interface         │  • Event Tracking       │
│  • API Endpoints                  │  • Step-by-step Debug   │
├─────────────────────────────────────────────────────────────┤
│                    📊 ВНЕШНИЕ СИСТЕМЫ                        │
│  🤖 AI Training Server (Port 4000) - Другой проект          │
│  📈 NGS Dashboard (Port 8288) - Внешний сервис              │
└─────────────────────────────────────────────────────────────┘
```

## 📋 Детальная Карта Портов

### 🟢 Активные Порты NeuroBlogger

| Порт | Сервис | Описание | URL | Статус |
|------|--------|----------|-----|--------|
| **2999** | NeuroBlogger Bot | Telegram Bot + API Server | `http://localhost:2999` | ✅ Активный |
| **8288** | Inngest Dev Server | Dashboard для мониторинга AI Reels | `http://localhost:8288` | ✅ Стандартный |

### 🔴 Занятые Порты (Внешние)

| Порт | Сервис | Описание | Владелец |
|------|--------|----------|----------|
| **4000** | AI Training Server | Другой проект с 9 Inngest функциями | Внешний проект |
| **8288** | NGS Dashboard | Внешний сервис (не Inngest) | Внешняя система |
| **8289** | Неизвестный сервис | Занят другим процессом | Система |

## 🚀 Команды Запуска

### Универсальный запуск (Рекомендуется)
```bash
# Запуск всей системы одной командой
./scripts/start-all.sh

# Или через npm
pnpm start:all
```

### Раздельный запуск

#### 1. NeuroBlogger Bot (Порт 2999)
```bash
# Development
pnpm dev

# Production  
pnpm start
```

#### 2. Inngest Dev Server (Порт 8295)
```bash
# Отдельный запуск Inngest Dashboard
./scripts/start-inngest-dev.sh

# Или вручную
npx inngest-cli@latest dev --port 8295 --no-discovery -u http://localhost:2999/api/inngest
```

## 🔍 Мониторинг и Проверка

### Проверка статуса портов
```bash
# Проверка всех портов NeuroBlogger
lsof -i :2999,8295

# Проверка конкретного порта
lsof -i :8295
```

### Health Checks
```bash
# NeuroBlogger Bot API
curl http://localhost:2999/api/health

# Inngest Dev Server
curl http://localhost:8295

# Inngest Functions Info
curl http://localhost:2999/api/inngest
```

## 📊 Inngest Functions

### NeuroBlogger (Порт 2999 → Dashboard 8295)
- **Функций:** 2
- **Основная:** `generateReelsFunction` - AI Reels Generation
- **Вспомогательная:** Другие Inngest функции

### AI Training Server (Внешний - Порт 4000)
- **Функций:** 9 
- **Dashboard:** `http://localhost:8288` (занят NGS)
- **Примечание:** Независимая система

## 🛠️ Конфигурация Inngest

### Environment Variables
```bash
# Для NeuroBlogger
INNGEST_BASE_URL=http://localhost:8295  # Dashboard URL
INNGEST_DEV=1                           # Development mode

# Функции доступны через:
# http://localhost:2999/api/inngest
```

### Inngest Client Config
```typescript
// src/inngest_app/client.ts
const inngest = new Inngest({ 
  id: "neuro-blogger",
  eventKey: process.env.INNGEST_EVENT_KEY 
});
```

## 🔧 Troubleshooting

### Проблема: Порт 8295 занят
```bash
# Найти процесс
lsof -i :8295

# Освободить порт
pkill -f "inngest.*8295"

# Или убить по PID
kill -9 <PID>
```

### Проблема: Inngest не подключается
```bash
# Проверить доступность бота
curl http://localhost:2999/api/inngest

# Проверить логи
tail -f logs/inngest.log
tail -f logs/bot.log
```

### Проблема: Функции не отображаются
1. Убедитесь, что бот запущен на порту 2999
2. Проверьте, что Inngest Dev Server подключен к правильному URL
3. Перезапустите Inngest Dev Server

## 📝 Логи

### Местоположение логов
```bash
# Логи бота
tail -f logs/bot.log

# Логи Inngest
tail -f logs/inngest.log

# Все логи одновременно
tail -f logs/*.log
```

### Ключевые сообщения
- `✅ Inngest client created: true` - Клиент создан
- `generateReelsFunction` - AI Reels функция загружена
- `Connected to Inngest Dev Server` - Подключение к dashboard

## 🎯 Итоговая Архитектура

```
🤖 Telegram Bot ──┐
                  ├── 📡 Port 2999 (NeuroBlogger)
🌐 API Server ────┘
                  │
                  ├── /api/inngest (Functions Endpoint)
                  │
                  └── 📊 Port 8295 (Inngest Dashboard)
                      │
                      └── 🎬 AI Reels Monitoring
```

**Основные преимущества:**
- ✅ Изолированные порты для каждого сервиса
- ✅ Независимый Inngest Dashboard для NeuroBlogger
- ✅ Отсутствие конфликтов с внешними системами
- ✅ Простой мониторинг AI Reels генерации
- ✅ Универсальный скрипт запуска

---

**🕉️ "Понимание структуры - ключ к мастерству"** - *Архимед*

Архитектура настроена и готова к работе! 🎯 