#!/bin/bash

# 🕉️ NeuroBlogger Development Server
# Красивый запуск как в Padel World Club

set -e

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# Функции для красивого вывода
print_header() {
    echo -e "${BOLD}${CYAN}$1${NC}"
}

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

# Главная функция
main() {
    print_header "🚀 Запуск NeuroBlogger в dev режиме..."
    
    # Проверка портов
    echo "[$(date '+%H:%M:%S')] Проверяем доступность портов..."
    
    # Переменные окружения
    MAIN_PORT=${PORT:-2999}
    INNGEST_PORT=${INNGEST_DEV_PORT:-8288}
    NODE_ENV=${NODE_ENV:-development}
    INNGEST_DEV_SERVER_URL=${INNGEST_DEV_SERVER_URL:-http://localhost:8288}
    
    echo "[$(date '+%H:%M:%S')] Переменные окружения:"
    echo "[$(date '+%H:%M:%S')]   MAIN_PORT: $MAIN_PORT"
    echo "[$(date '+%H:%M:%S')]   NODE_ENV: $NODE_ENV"
    echo "[$(date '+%H:%M:%S')]   INNGEST_DEV_SERVER_URL: $INNGEST_DEV_SERVER_URL"
    
    # Проверка Inngest Dev Server
    echo "[$(date '+%H:%M:%S')] Проверка общего Inngest Dev Server на порту $INNGEST_PORT..."
    if curl -s http://localhost:$INNGEST_PORT >/dev/null 2>&1; then
        print_success "Inngest Dev Server уже запущен на порту $INNGEST_PORT"
    else
        print_warning "Inngest Dev Server не найден, запускаем..."
        # Запускаем Inngest в фоне
        npx inngest-cli@latest dev &
        INNGEST_PID=$!
        echo "[$(date '+%H:%M:%S')] Inngest Dev Server запущен (PID: $INNGEST_PID)"
        sleep 5
    fi
    
    # Запуск основного сервера
    echo "[$(date '+%H:%M:%S')] Запуск основного сервера на порту $MAIN_PORT..."
    
    # Очистка старых процессов
    pkill -f "bun.*src/bot.ts" 2>/dev/null || true
    lsof -ti :$MAIN_PORT | xargs kill -9 2>/dev/null || true
    sleep 2
    
    # Запуск приложения
    INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL bun src/bot.ts &
    MAIN_PID=$!
    echo "[$(date '+%H:%M:%S')] Основной сервер запущен (PID: $MAIN_PID)"
    
    # Ждем запуска
    sleep 8
    
    # Проверка состояния сервисов
    echo "[$(date '+%H:%M:%S')] Проверка состояния сервисов:"
    
    if curl -s http://localhost:$MAIN_PORT/api/health >/dev/null 2>&1; then
        print_success "Основной сервер: http://localhost:$MAIN_PORT"
    else
        print_error "Основной сервер не отвечает"
        exit 1
    fi
    
    if curl -s http://localhost:$INNGEST_PORT >/dev/null 2>&1; then
        print_success "Inngest Dev Server: http://localhost:$INNGEST_PORT"
    else
        print_error "Inngest Dev Server не отвечает"
        exit 1
    fi
    
    # 🔄 Автоматическая регистрация Inngest функций
    echo "[$(date '+%H:%M:%S')] 🔄 Регистрация AI Reels функций в Inngest..."
    sleep 2  # Даем серверу время стабилизироваться
    
    if curl -X PUT http://localhost:$MAIN_PORT/api/inngest -s --max-time 10 >/dev/null 2>&1; then
        print_success "AI Reels функции зарегистрированы в Inngest дашборде"
    else
        print_warning "Не удалось зарегистрировать функции (будет повторена попытка позже)"
    fi
    
    # Красивый финальный вывод
    echo ""
    print_header "🚀 ================================="
    print_header "🕉️  NEUROBLOGGER ЗАПУЩЕН!"
    print_header "🚀 ================================="
    echo -e "${BLUE}📍 URL: http://localhost:$MAIN_PORT${NC}"
    echo -e "${BLUE}🏥 Health: http://localhost:$MAIN_PORT/api/health${NC}"
    echo -e "${BLUE}🔄 Inngest: http://localhost:$MAIN_PORT/api/inngest${NC}"
    echo -e "${BLUE}🤖 Telegram: http://localhost:$MAIN_PORT/webhook/telegram${NC}"
    echo -e "${BLUE}🎛️  Inngest Dev Dashboard: http://localhost:$INNGEST_PORT${NC}"
    print_header "🚀 ================================="
    
    echo ""
    echo "[$(date '+%H:%M:%S')] === СЕРВИСЫ ЗАПУЩЕНЫ ==="
    echo "[$(date '+%H:%M:%S')] 📍 Главная страница: http://localhost:$MAIN_PORT"
    echo "[$(date '+%H:%M:%S')] 🏥 Health Check: http://localhost:$MAIN_PORT/api/health"
    echo "[$(date '+%H:%M:%S')] 🔄 Inngest API: http://localhost:$MAIN_PORT/api/inngest"
    echo "[$(date '+%H:%M:%S')] 🎛️  Inngest Dashboard: http://localhost:$INNGEST_PORT (ОБЩИЙ ДЛЯ ВСЕХ АГЕНТОВ)"
    echo "[$(date '+%H:%M:%S')] 🤖 Telegram Webhook: http://localhost:$MAIN_PORT/webhook/telegram"
    echo "[$(date '+%H:%M:%S')] =========================="
    echo "[$(date '+%H:%M:%S')] Для остановки нажмите Ctrl+C"
    echo ""
    
    # Мониторинг с автоперезапуском
    local restart_count=0
    local max_restarts=5
    
    while true; do
        sleep 10
        
        # Проверяем, что процесс запущен
        if kill -0 $MAIN_PID 2>/dev/null; then
            # Проверяем, что API отвечает
            if curl -s --max-time 5 http://localhost:$MAIN_PORT/api/health >/dev/null 2>&1; then
                echo "[$(date '+%H:%M:%S')] 💚 Система стабильна (PID: $MAIN_PID)"
                restart_count=0  # Сбрасываем счетчик при успешной работе
                
                # 🔄 Периодическая проверка регистрации Inngest функций (каждые 60 секунд)
                if [ $(($(date +%s) % 60)) -eq 0 ]; then
                    if ! curl -s --max-time 3 http://localhost:$MAIN_PORT/api/inngest >/dev/null 2>&1; then
                        echo "[$(date '+%H:%M:%S')] 🔄 Перерегистрация Inngest функций..."
                        curl -X PUT http://localhost:$MAIN_PORT/api/inngest -s --max-time 5 >/dev/null 2>&1 || true
                    fi
                fi
            else
                print_warning "API не отвечает, перезапускаем..."
                kill $MAIN_PID 2>/dev/null || true
                sleep 2
            fi
        else
            print_warning "Основной процесс завершился!"
            
            if [ $restart_count -ge $max_restarts ]; then
                print_error "Достигнуто максимальное количество перезапусков ($max_restarts)"
                print_error "Завершение работы. Требуется ручное вмешательство!"
                break
            fi
            
            restart_count=$((restart_count + 1))
            print_info "Перезапуск #$restart_count из $max_restarts..."
            
            # Очистка ТОЛЬКО наших процессов (НЕ трогаем общий Inngest Dashboard!)
            pkill -f "bun.*src/bot.ts" 2>/dev/null || true
            # Убиваем только процессы на НАШЕМ порту, НЕ трогаем 8288!
            lsof -ti :$MAIN_PORT | xargs kill -9 2>/dev/null || true
            sleep 3
            
            # Перезапуск
            INNGEST_DEV_SERVER_URL=$INNGEST_DEV_SERVER_URL bun src/bot.ts &
            MAIN_PID=$!
            print_success "Бот перезапущен (PID: $MAIN_PID)"
            
            # 🔄 Регистрация функций после перезапуска
            sleep 5  # Даем серверу время запуститься
            if curl -s --max-time 5 http://localhost:$MAIN_PORT/api/health >/dev/null 2>&1; then
                echo "[$(date '+%H:%M:%S')] 🔄 Регистрация AI Reels функций после перезапуска..."
                curl -X PUT http://localhost:$MAIN_PORT/api/inngest -s --max-time 10 >/dev/null 2>&1 || true
            fi
            
            # Увеличиваем задержку после каждого перезапуска
            local delay=$((5 * restart_count))
            print_info "Ждем $delay секунд перед следующей проверкой..."
            sleep $delay
        fi
    done
}

# Обработка сигналов - НЕ убиваем общий Inngest Dashboard!
trap 'echo ""; print_warning "Завершение работы..."; pkill -f "bun.*src/bot.ts" 2>/dev/null || true; echo "🛡️  Общий Inngest Dashboard НЕ тронут - другие агенты продолжают работать"; exit 0' INT TERM

# Запуск
main "$@" 