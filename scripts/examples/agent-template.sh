#!/bin/bash

# 🤖 ШАБЛОН ДЛЯ НОВОГО АГЕНТА
# Демонстрирует правильное использование единого Inngest Dev Server
# "В единстве - сила, в хаосе - разрушение" - Принцип DevOps Дхармы

set -e

# Цвета для красивого вывода
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🤖 === НОВЫЙ АГЕНТ ЗАПУСКАЕТСЯ ===${NC}"
echo -e "${BLUE}🕉️ Следуем священным правилам единого Inngest Dev Server${NC}"

# 🎛️ СВЯЩЕННОЕ ПРАВИЛО #1: Используем inngest-manager.sh
echo -e "${BLUE}🔧 Инициализация единого Inngest Dev Server...${NC}"

# Проверяем наличие inngest-manager.sh
if [[ -f "./scripts/inngest-manager.sh" ]]; then
    echo -e "${GREEN}✅ Найден священный inngest-manager.sh${NC}"
    
    # Импортируем функции
    source ./scripts/inngest-manager.sh
    
    # Используем функцию ensure_inngest_server
    ensure_inngest_server
    
    echo -e "${GREEN}🎯 INNGEST_DEV_SERVER_URL установлена: $INNGEST_DEV_SERVER_URL${NC}"
    
else
    echo -e "${YELLOW}⚠️ inngest-manager.sh не найден, используем fallback логику${NC}"
    
    # Fallback логика согласно священным правилам
    INNGEST_PORT=8288
    INNGEST_URL="http://localhost:$INNGEST_PORT"
    
    if curl -s --max-time 3 "$INNGEST_URL" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Inngest Dev Server найден на $INNGEST_URL${NC}"
        export INNGEST_DEV_SERVER_URL=$INNGEST_URL
    else
        echo -e "${BLUE}🚀 Запускаем новый Inngest Dev Server на порту $INNGEST_PORT${NC}"
        npx inngest-cli@latest dev --port $INNGEST_PORT &
        sleep 5
        export INNGEST_DEV_SERVER_URL=$INNGEST_URL
    fi
fi

# 🎛️ СВЯЩЕННОЕ ПРАВИЛО #2: НЕ убиваем чужие процессы
echo -e "${BLUE}🛡️ Проверяем, что НЕ мешаем другим агентам...${NC}"

# Проверяем процессы на нашем порту (НЕ на 8288!)
YOUR_APP_PORT=3000  # Замените на ваш порт
if lsof -i :$YOUR_APP_PORT >/dev/null 2>&1; then
    echo -e "${YELLOW}⚠️ Порт $YOUR_APP_PORT занят, очищаем ТОЛЬКО наши процессы${NC}"
    # Убиваем ТОЛЬКО процессы на нашем порту
    lsof -ti :$YOUR_APP_PORT | xargs kill -9 2>/dev/null || true
fi

# 🎛️ СВЯЩЕННОЕ ПРАВИЛО #3: Правильные переменные окружения
echo -e "${BLUE}🔧 Настройка переменных окружения...${NC}"
export NODE_ENV=development
export YOUR_APP_PORT=$YOUR_APP_PORT

echo -e "${GREEN}📋 Переменные окружения:${NC}"
echo -e "${GREEN}   NODE_ENV: $NODE_ENV${NC}"
echo -e "${GREEN}   YOUR_APP_PORT: $YOUR_APP_PORT${NC}"
echo -e "${GREEN}   INNGEST_DEV_SERVER_URL: $INNGEST_DEV_SERVER_URL${NC}"

# 🎛️ СВЯЩЕННОЕ ПРАВИЛО #4: Запуск с правильной конфигурацией
echo -e "${BLUE}🚀 Запуск вашего агента...${NC}"

# Пример запуска (замените на ваш код)
# INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL node your-agent.js &
# YOUR_AGENT_PID=$!

echo -e "${GREEN}✅ Агент запущен!${NC}"
echo -e "${GREEN}📍 Ваше приложение: http://localhost:$YOUR_APP_PORT${NC}"
echo -e "${GREEN}🎛️ Общий Inngest Dashboard: $INNGEST_DEV_SERVER_URL${NC}"

# 🎛️ СВЯЩЕННОЕ ПРАВИЛО #5: Graceful shutdown
cleanup() {
    echo -e "\n${YELLOW}🚨 Завершение работы агента...${NC}"
    
    # Убиваем ТОЛЬКО наши процессы
    # pkill -f "ваш-процесс" 2>/dev/null || true
    # lsof -ti :$YOUR_APP_PORT | xargs kill -9 2>/dev/null || true
    
    echo -e "${GREEN}🛡️ Общий Inngest Dashboard НЕ тронут - другие агенты продолжают работать${NC}"
    echo -e "${GREEN}🕉️ Дхарма соблюдена. Намасте! 🙏${NC}"
    exit 0
}

trap cleanup INT TERM

# Мониторинг (если нужен)
echo -e "${BLUE}🔄 Мониторинг запущен. Нажмите Ctrl+C для остановки${NC}"

# Простой мониторинг (замените на свою логику)
while true; do
    sleep 10
    echo -e "${GREEN}💚 Агент работает стабильно${NC}"
    
    # Проверяем, что Inngest Dev Server все еще доступен
    if ! curl -s --max-time 3 "$INNGEST_DEV_SERVER_URL" > /dev/null 2>&1; then
        echo -e "${YELLOW}⚠️ Inngest Dev Server недоступен, переподключаемся...${NC}"
        
        # Используем функцию из inngest-manager.sh для переподключения
        if [[ -f "./scripts/inngest-manager.sh" ]]; then
            source ./scripts/inngest-manager.sh
            ensure_inngest_server
        fi
    fi
done 