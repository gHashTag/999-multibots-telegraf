#!/bin/bash

# 🕉️ Bot Guardian - Хранитель Ботов
# Автоматически перезапускает бота при падении

set -e

# Конфигурация
BOT_SCRIPT="src/bot.ts"
BOT_NAME="ai_koshey_bot"
LOG_FILE="logs/bot-guardian.log"
PID_FILE="/tmp/bot-guardian.pid"
MAX_RESTARTS=10
RESTART_DELAY=5
CHECK_INTERVAL=10

# Цвета для логов
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функция логирования
log() {
    local level=$1
    shift
    local message="$@"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    case $level in
        "INFO")
            echo -e "${GREEN}[${timestamp}] INFO: ${message}${NC}" | tee -a "$LOG_FILE"
            ;;
        "WARN")
            echo -e "${YELLOW}[${timestamp}] WARN: ${message}${NC}" | tee -a "$LOG_FILE"
            ;;
        "ERROR")
            echo -e "${RED}[${timestamp}] ERROR: ${message}${NC}" | tee -a "$LOG_FILE"
            ;;
        "DEBUG")
            echo -e "${BLUE}[${timestamp}] DEBUG: ${message}${NC}" | tee -a "$LOG_FILE"
            ;;
    esac
}

# Создаем директорию для логов
mkdir -p logs

# Функция для убийства всех экземпляров бота
kill_all_bots() {
    log "INFO" "🔪 Убиваем все экземпляры бота..."
    
    # Убиваем по имени процесса
    pkill -f "$BOT_SCRIPT" 2>/dev/null || true
    pkill -f "node.*bot" 2>/dev/null || true
    pkill -f "bun.*bot" 2>/dev/null || true
    
    # Убиваем по портам (если бот использует порты)
    lsof -ti:2999 2>/dev/null | xargs kill -9 2>/dev/null || true
    
    sleep 2
    log "INFO" "✅ Все экземпляры бота остановлены"
}

# Функция для проверки, запущен ли бот
is_bot_running() {
    pgrep -f "$BOT_SCRIPT" > /dev/null 2>&1
}

# Функция для запуска бота
start_bot() {
    log "INFO" "🚀 Запускаем бота..."
    
    # Убиваем старые экземпляры
    kill_all_bots
    
    # Запускаем новый экземпляр
    cd /Users/playra/999-multibots-telegraf
    nohup bun run "$BOT_SCRIPT" > logs/bot-output.log 2>&1 &
    local bot_pid=$!
    
    # Ждем немного и проверяем, что процесс запустился
    sleep 3
    
    if kill -0 $bot_pid 2>/dev/null; then
        log "INFO" "✅ Бот успешно запущен (PID: $bot_pid)"
        echo $bot_pid > /tmp/bot.pid
        return 0
    else
        log "ERROR" "❌ Не удалось запустить бота"
        return 1
    fi
}

# Функция для проверки здоровья бота
check_bot_health() {
    # Проверяем, что процесс запущен
    if ! is_bot_running; then
        log "WARN" "❌ Процесс бота не найден"
        return 1
    fi
    
    # Проверяем, что API отвечает
    if curl -s --max-time 5 http://localhost:2999/api/health > /dev/null 2>&1; then
        log "DEBUG" "💚 Бот здоров"
        return 0
    else
        log "WARN" "⚠️ API бота не отвечает"
        return 1
    fi
}

# Функция для обработки сигналов
cleanup() {
    log "INFO" "🛑 Получен сигнал завершения, останавливаем guardian..."
    kill_all_bots
    rm -f "$PID_FILE"
    exit 0
}

# Устанавливаем обработчики сигналов
trap cleanup SIGTERM SIGINT

# Основная функция guardian
main() {
    log "INFO" "🛡️ Bot Guardian запущен"
    
    # Записываем PID guardian'а
    echo $$ > "$PID_FILE"
    
    local restart_count=0
    
    while true; do
        if check_bot_health; then
            # Бот здоров, сбрасываем счетчик перезапусков
            restart_count=0
        else
            # Бот нездоров, перезапускаем
            log "WARN" "🔄 Бот нездоров, перезапускаем... (попытка $((restart_count + 1))/$MAX_RESTARTS)"
            
            if [ $restart_count -ge $MAX_RESTARTS ]; then
                log "ERROR" "💀 Достигнуто максимальное количество перезапусков ($MAX_RESTARTS)"
                log "ERROR" "🚨 Guardian останавливается. Требуется ручное вмешательство!"
                exit 1
            fi
            
            if start_bot; then
                restart_count=$((restart_count + 1))
                log "INFO" "✅ Бот перезапущен (перезапуск #$restart_count)"
                
                # Увеличиваем задержку после каждого перезапуска
                local delay=$((RESTART_DELAY * restart_count))
                log "INFO" "⏳ Ждем $delay секунд перед следующей проверкой..."
                sleep $delay
            else
                log "ERROR" "❌ Не удалось перезапустить бота"
                restart_count=$((restart_count + 1))
                sleep $RESTART_DELAY
            fi
        fi
        
        sleep $CHECK_INTERVAL
    done
}

# Проверяем аргументы командной строки
case "${1:-}" in
    "start")
        if [ -f "$PID_FILE" ] && kill -0 $(cat "$PID_FILE") 2>/dev/null; then
            log "WARN" "Guardian уже запущен (PID: $(cat $PID_FILE))"
            exit 1
        fi
        main
        ;;
    "stop")
        if [ -f "$PID_FILE" ]; then
            local guardian_pid=$(cat "$PID_FILE")
            log "INFO" "🛑 Останавливаем Guardian (PID: $guardian_pid)..."
            kill $guardian_pid 2>/dev/null || true
            rm -f "$PID_FILE"
            kill_all_bots
            log "INFO" "✅ Guardian остановлен"
        else
            log "WARN" "Guardian не запущен"
        fi
        ;;
    "status")
        if [ -f "$PID_FILE" ] && kill -0 $(cat "$PID_FILE") 2>/dev/null; then
            log "INFO" "🛡️ Guardian запущен (PID: $(cat $PID_FILE))"
            if is_bot_running; then
                log "INFO" "🤖 Бот запущен"
            else
                log "WARN" "🤖 Бот не запущен"
            fi
        else
            log "INFO" "🛡️ Guardian не запущен"
        fi
        ;;
    "restart")
        $0 stop
        sleep 2
        $0 start
        ;;
    *)
        echo "Использование: $0 {start|stop|status|restart}"
        echo ""
        echo "🛡️ Bot Guardian - Автоматический перезапуск бота"
        echo ""
        echo "Команды:"
        echo "  start   - Запустить guardian"
        echo "  stop    - Остановить guardian и бота"
        echo "  status  - Показать статус"
        echo "  restart - Перезапустить guardian"
        exit 1
        ;;
esac 