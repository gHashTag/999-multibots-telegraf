#!/bin/bash

# 🕉️ Универсальный скрипт запуска всей системы NeuroBlogger
# Мудрость: "Одна команда управляет всей вселенной" - Веды

set -e

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функция для цветного вывода
print_status() {
    echo -e "${GREEN}[$(date '+%H:%M:%S')]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[$(date '+%H:%M:%S')]${NC} $1"
}

print_error() {
    echo -e "${RED}[$(date '+%H:%M:%S')]${NC} $1"
}

print_info() {
    echo -e "${BLUE}[$(date '+%H:%M:%S')]${NC} $1"
}

# Определяем режим работы
if [[ "${NODE_ENV:-development}" == "production" ]]; then
    MODE="production"
    print_info "🏭 Режим: PRODUCTION"
else
    MODE="development"
    print_info "🛠️  Режим: DEVELOPMENT"
fi

print_status "🕉️ Запуск системы NeuroBlogger..."

# Функция очистки процессов
cleanup_processes() {
    print_warning "🧹 Очистка существующих процессов..."
    
    # Останавливаем процессы по портам (тихо)
    for port in 2999 8288; do
        if lsof -i :$port >/dev/null 2>&1; then
            print_warning "🔄 Освобождаем порт $port..."
            lsof -ti :$port | xargs kill -9 2>/dev/null || true
            sleep 1
        fi
    done
    
    # Останавливаем процессы по имени (тихо)
    pkill -f "bun.*src/bot.ts" 2>/dev/null || true
    pkill -f "inngest.*8288" 2>/dev/null || true
    
    sleep 2
    print_status "✅ Процессы очищены"
}


# Функция проверки здоровья (тихая)
health_check() {
    local service_name="$1"
    local url="$2"
    local max_attempts=15
    local attempt=1
    
    print_info "🏥 Ожидание готовности $service_name..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s "$url" >/dev/null 2>&1; then
            print_status "✅ $service_name готов!"
            return 0
        fi
        
        # Показываем прогресс каждые 5 попыток
        if [ $((attempt % 5)) -eq 0 ]; then
            print_info "⏳ Ждем $service_name... ($attempt/$max_attempts)"
        fi
        
        sleep 2
        ((attempt++))
    done
    
    print_warning "⚠️  $service_name не отвечает, но продолжаем..."
    return 1
}

# Основная логика
main() {
    cleanup_processes
  
    
    print_status "🚀 Запуск компонентов системы..."
    
    # Проверяем, запущено ли из bun dev (интерактивный режим)
    INTERACTIVE_MODE="false"
    if [[ "${SHOW_LOGS:-}" == "true" ]] || [[ -t 0 && -t 1 ]]; then
        INTERACTIVE_MODE="true"
        print_info "📺 Интерактивный режим - логи будут показаны в консоли"
    fi
    
    if [[ "$MODE" == "production" ]]; then
        # Production режим
        print_info "🏭 Запуск в production режиме..."
        NODE_ENV=production bun src/bot.ts &
        BOT_PID=$!
        print_status "✅ Bot запущен (PID: $BOT_PID)"
        
    else
        # Development режим
        print_info "🛠️  Запуск в development режиме..."
        
        if [[ "$INTERACTIVE_MODE" == "true" ]]; then
            print_info "🤖 Запуск NeuroBlogger Bot (логи в консоли)..."
            # В интерактивном режиме показываем логи и в консоли, и сохраняем в файл
            bun src/bot.ts 2>&1 | tee logs/bot.log &
            BOT_PID=$!
        else
            print_info "🤖 Запуск NeuroBlogger Bot (логи в файл)..."
            # В фоновом режиме только в файл
            bun src/bot.ts > logs/bot.log 2>&1 &
            BOT_PID=$!
        fi
        print_status "✅ Bot запущен (PID: $BOT_PID)"
        
        # Ждем запуска бота
        sleep 8
        
        # Запускаем Inngest Dev Server в фоне
        print_info "⚡ Запуск Inngest Dev Server..."
        if [[ "$INTERACTIVE_MODE" == "true" ]]; then
            # В интерактивном режиме показываем логи Inngest тоже
            ./scripts/start-inngest-dev.sh 2>&1 | sed 's/^/[INNGEST] /' &
            INNGEST_PID=$!
        else
            ./scripts/start-inngest-dev.sh &
            INNGEST_PID=$!
        fi
        print_status "✅ Inngest запущен (PID: $INNGEST_PID)"
        
        # Даем время Inngest'у подключиться
        sleep 5
        
        # Проверки здоровья (тихие)
        health_check "Bot API" "http://localhost:2999/api/health"
        health_check "Inngest Dashboard" "http://localhost:8288"
        
        print_status "🎉 Вся система запущена успешно!"
        
        # Тест системы (тихий)
        print_info "🧪 Тестирование AI Reels..."
        sleep 2
        if curl -s http://localhost:2999/api/test-reels-simple 2>/dev/null | grep -q "success" >/dev/null 2>&1; then
            print_status "🎉 AI Reels работает!"
        else
            print_warning "⚠️  AI Reels тест не прошел (возможно еще не готов)"
        fi
        
        echo ""
        print_status "🌐 === СИСТЕМА ГОТОВА К РАБОТЕ ==="
        print_info "🤖 Bot API:           http://localhost:2999"
        print_info "⚡ Inngest Dashboard: http://localhost:8288" 
        print_info "🧪 Test AI Reels:    curl http://localhost:2999/api/test-reels-simple"
        if [[ "$INTERACTIVE_MODE" == "false" ]]; then
            print_info "📝 Bot Logs:         tail -f logs/bot.log"
            print_info "📝 Inngest Logs:     tail -f logs/inngest-detailed.log"
        fi
        echo ""
        print_info "🛑 Для остановки: Ctrl+C"
        echo ""
    fi
    
    # Ожидание завершения в development режиме
    if [[ "$MODE" == "development" ]]; then
        print_info "👀 Мониторинг системы... (Ctrl+C для остановки)"
        
        # Показываем статус каждые 30 секунд
        while true; do
            sleep 30
            if kill -0 $BOT_PID 2>/dev/null && kill -0 $INNGEST_PID 2>/dev/null; then
                print_info "💚 Система стабильна (Bot: $BOT_PID, Inngest: $INNGEST_PID)"
            else
                print_error "❌ Один из процессов завершился!"
                break
            fi
        done
    else
        wait $BOT_PID
    fi
}

# Обработка сигналов завершения
trap 'print_warning "🛑 Получен сигнал завершения..."; cleanup_processes; exit 0' INT TERM

# Создаем директорию для логов
mkdir -p logs

# Запуск
main "$@" 