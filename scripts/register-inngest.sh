#!/bin/bash

# 🔄 Регистрация AI Reels функций в Inngest Dashboard
# Утилитарный скрипт для ручного запуска

set -e

# Цвета для вывода
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функции для красивого вывода
print_success() {
    echo -e "[$(date '+%H:%M:%S')] ${GREEN}✅ $1${NC}"
}

print_info() {
    echo -e "[$(date '+%H:%M:%S')] ${BLUE}🔧 $1${NC}"
}

print_warning() {
    echo -e "[$(date '+%H:%M:%S')] ${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "[$(date '+%H:%M:%S')] ${RED}❌ $1${NC}"
}

# Переменные окружения
MAIN_PORT=${PORT:-2999}
INNGEST_PORT=${INNGEST_DEV_PORT:-8288}

print_info "🔄 Регистрация AI Reels функций в Inngest Dashboard..."

# Проверяем, что основной сервер работает
if ! curl -s --max-time 5 http://localhost:$MAIN_PORT/api/health >/dev/null 2>&1; then
    print_error "Основной сервер не отвечает на порту $MAIN_PORT"
    print_info "Запустите сервер командой: bun dev"
    exit 1
fi

# Проверяем, что Inngest Dashboard работает
if ! curl -s --max-time 5 http://localhost:$INNGEST_PORT >/dev/null 2>&1; then
    print_error "Inngest Dashboard не отвечает на порту $INNGEST_PORT"
    print_info "Запустите Inngest Dev Server командой: npx inngest-cli@latest dev"
    exit 1
fi

print_success "Сервисы доступны"

# Регистрируем функции
print_info "Отправляем PUT запрос для регистрации функций..."

if response=$(curl -X PUT http://localhost:$MAIN_PORT/api/inngest -s --max-time 10 2>&1); then
    print_success "AI Reels функции успешно зарегистрированы!"
    echo "$response" | grep -E '(message|functions|registered)' || echo "$response"
    
    print_info "🎛️  Проверьте Inngest Dashboard: http://localhost:$INNGEST_PORT"
    print_info "📋 Должны быть видны функции:"
    echo "    • generateReelsPromptsFunction"
    echo "    • generateReelsImagesFunction" 
    echo "    • generateReelsVideosFunction"
    echo "    • combineReelsVideosFunction"
    echo "    • generateReelsMorphingFunction"
    echo "    • generateCocoageAiReelsFunction"
    
else
    print_error "Ошибка при регистрации функций: $response"
    exit 1
fi

print_success "Регистрация завершена! 🎉" 