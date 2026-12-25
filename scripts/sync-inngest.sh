#!/bin/bash
# 🔄 Принудительная синхронизация Inngest Dashboard

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_status() {
    echo -e "${GREEN}✅${NC} $1"
}

print_error() {
    echo -e "${RED}❌${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠️${NC} $1"
}

print_info() {
    echo -e "${BLUE}🔍${NC} $1"
}

echo "🔄 Синхронизация Inngest Dashboard..."
echo "=================================="

# Проверяем что оба сервиса работают
print_info "Проверка сервисов..."

# Проверка бота
if ! curl -s http://localhost:2999/api/health > /dev/null; then
    print_error "Bot не запущен на порту 2999"
    echo "Запустите: bun dev"
    exit 1
fi
print_status "NeuroBlogger Bot работает (Port 2999)"

# Проверка Inngest
if ! curl -s http://localhost:8295/health > /dev/null; then
    print_error "Inngest не запущен на порту 8295"
    echo "Запустите: ./scripts/start-inngest-dev.sh"
    exit 1
fi
print_status "Inngest Dev Server работает (Port 8295)"

# Проверяем Inngest endpoint
print_info "Проверка функций..."
FUNCTIONS=$(curl -s http://localhost:2999/api/inngest | jq -r '.functionsFound' 2>/dev/null || echo "unknown")
print_status "Функций найдено: $FUNCTIONS"

# Принудительная синхронизация
print_info "Выполняем принудительную синхронизацию..."

SYNC_RESULT=$(curl -X PUT "http://localhost:8295/dev/sync" \
    -H "Content-Type: application/json" \
    -d '{"url": "http://localhost:2999/api/inngest"}' \
    -s)

if echo "$SYNC_RESULT" | grep -q "NEXT_REDIRECT.*runs"; then
    print_status "Синхронизация успешна! Перенаправление на /runs"
    echo ""
    echo "🎯 Следующие шаги:"
    echo "1. Откройте http://localhost:8295 в браузере"
    echo "2. Нажмите Ctrl+F5 (принудительное обновление)"
    echo "3. Должно появиться приложение 'neuro-blogger' со статусом 'Synced'"
    echo ""
    echo "🧪 Тест AI Reels:"
    echo "curl http://localhost:2999/api/test-reels-simple"
else
    print_warning "Синхронизация может потребовать ручного обновления браузера"
    echo ""
    echo "🔧 Ручная синхронизация:"
    echo "1. Откройте http://localhost:8295"
    echo "2. Нажмите зеленую кнопку '+ Sync new app'"
    echo "3. Введите URL: http://localhost:2999/api/inngest"
fi

echo ""
print_status "Система готова к работе!" 