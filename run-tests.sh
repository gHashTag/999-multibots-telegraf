#!/bin/bash

# Эмодзи для логирования
INFO="ℹ️"
SUCCESS="✅"
ERROR="❌"
START="🚀"
END="🏁"
CLEAN="🧹"
BUILD="🔨"
TEST="🧪"
LOG="📋"

# Создание директории для логов если она не существует
mkdir -p logs
echo "${INFO} Директория для логов создана (если не существовала)"

# Остановка и удаление существующих контейнеров
echo "${CLEAN} Останавливаю и удаляю существующие контейнеры..."
docker-compose -f docker-compose.test.yml down -v

# Сборка и запуск тестового окружения
echo "${BUILD} Собираю и запускаю тестовое окружение..."
docker-compose -f docker-compose.test.yml up --build -d

# Проверка, что контейнеры успешно запустились
if [ $? -ne 0 ]; then
    echo "${ERROR} Не удалось запустить тестовое окружение"
    exit 1
fi

# Ждем инициализации контейнеров
echo "${INFO} Ожидание инициализации контейнеров (10 секунд)..."
sleep 10

# Вывод логов тестового контейнера
echo "${LOG} Вывод логов тестового контейнера:"
docker logs -f neuro-blogger-telegram-bot-test | tee logs/tests-$(date +%Y%m%d-%H%M%S).log

# Получаем статус контейнера
TEST_EXIT_CODE=$(docker inspect --format='{{.State.ExitCode}}' neuro-blogger-telegram-bot-test)

# Останавливаем тестовое окружение
echo "${CLEAN} Останавливаю тестовое окружение..."
docker-compose -f docker-compose.test.yml down

# Проверяем результат тестов
if [ "$TEST_EXIT_CODE" = "0" ]; then
    echo "${SUCCESS} Все тесты успешно выполнены! Код выхода: ${TEST_EXIT_CODE}"
    exit 0
else
    echo "${ERROR} Тесты завершились с ошибкой. Код выхода: ${TEST_EXIT_CODE}"
    echo "${INFO} Подробные логи доступны в директории logs/"
    exit 1
fi 