#!/bin/bash
# 🔍 Быстрый мониторинг системы NeuroBlogger

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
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

clear
echo "🕉️ Статус системы NeuroBlogger"
echo "================================"

# Проверка Bot API
if curl -s http://localhost:2999/api/health >/dev/null 2>&1; then
    print_status "NeuroBlogger Bot       (Port 2999)"
else
    print_error "NeuroBlogger Bot       (Не запущен)"
fi

# Проверка Inngest Dashboard  
if curl -s http://localhost:8295/health >/dev/null 2>&1; then
    print_status "Inngest Dashboard      (Port 8295)"
else
    print_error "Inngest Dashboard      (Не запущен)"
fi

# Проверка AI Reels Test
echo -n "Тестирование AI Reels... "
if curl -s http://localhost:2999/api/test-reels-simple 2>/dev/null | grep -q "success" >/dev/null 2>&1; then
    echo -e "${GREEN}✅ Работает${NC}"
else
    echo -e "${RED}❌ Недоступен${NC}"
fi

echo ""
echo "🌐 Полезные ссылки:"
echo "Bot API:           http://localhost:2999"
echo "Inngest Dashboard: http://localhost:8295"
echo ""
echo "📝 Логи:"
echo "tail -f logs/bot.log"
echo "tail -f logs/inngest-detailed.log" 