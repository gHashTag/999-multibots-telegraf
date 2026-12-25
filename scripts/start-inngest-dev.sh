#!/bin/bash

# 🎯 Inngest Dev Server Launcher
# Официальная документация: https://www.inngest.com/docs/dev-server

echo "🚀 Запуск Inngest Dev Server..."

# Проверяем доступность API бота
echo "🔍 Проверка доступности API бота..."
for i in {1..30}; do
    if curl -s http://localhost:2999/api/health > /dev/null 2>&1; then
        echo "✅ API бота доступен на порту 2999"
        break
    else
        echo "⏳ Ожидание API бота... (попытка $i/30)"
        sleep 2
    fi
    
    if [ $i -eq 30 ]; then
        echo "❌ API бота недоступен после 60 секунд ожидания"
        exit 1
    fi
done

# Проверяем эндпоинт /api/inngest
echo "🔍 Проверка эндпоинта /api/inngest..."
if curl -s http://localhost:2999/api/inngest > /dev/null 2>&1; then
    echo "✅ Эндпоинт /api/inngest доступен"
else
    echo "❌ Эндпоинт /api/inngest недоступен"
    exit 1
fi

# Запуск Inngest Dev Server согласно официальной документации
# Стандартный порт: 8288 (не 8295!)
# Environment variables для development режима
echo "🎯 Запуск Inngest Dev Server на стандартном порту 8288..."

export INNGEST_DEV=1
export NODE_ENV=development

exec npx inngest-cli@latest dev \
    --port 8288 \
    --no-discovery \
    -u http://localhost:2999/api/inngest 