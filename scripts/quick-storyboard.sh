#!/bin/bash

# Цвета для вывода
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🎬 Быстрый запуск генератора раскадровки${NC}"
echo ""

# Проверяем наличие параметров
if [ "$#" -lt 2 ]; then
    echo -e "${RED}Ошибка: Недостаточно параметров${NC}"
    echo "Использование: $0 <путь_к_фото> <путь_к_сценарию> [mock]"
    echo ""
    echo "Примеры:"
    echo "  $0 photo.jpg scenario.md       # Реальная генерация"
    echo "  $0 photo.jpg scenario.md mock  # Тестовый режим"
    exit 1
fi

PHOTO_PATH="$1"
SCENARIO_PATH="$2"
MODE="${3:-real}"

# Проверяем существование файлов
if [ ! -f "$PHOTO_PATH" ]; then
    echo -e "${RED}Ошибка: Фото не найдено: $PHOTO_PATH${NC}"
    exit 1
fi

if [ ! -f "$SCENARIO_PATH" ]; then
    echo -e "${RED}Ошибка: Сценарий не найден: $SCENARIO_PATH${NC}"
    exit 1
fi

# Устанавливаем переменные окружения
if [ "$MODE" = "mock" ]; then
    export MOCK_GENERATION=true
    echo -e "${YELLOW}🔧 Режим: ТЕСТОВЫЙ (без реальной генерации)${NC}"
else
    echo -e "${YELLOW}🔧 Режим: РЕАЛЬНАЯ ГЕНЕРАЦИЯ${NC}"
    
    # Проверяем наличие токена
    if [ -z "$REPLICATE_API_TOKEN" ]; then
        echo -e "${RED}Внимание: REPLICATE_API_TOKEN не установлен${NC}"
        echo "Установите переменную окружения или добавьте в .env файл"
        echo ""
        read -p "Хотите продолжить в тестовом режиме? (y/n) " -n 1 -r
        echo ""
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            export MOCK_GENERATION=true
            echo -e "${YELLOW}Переключено на тестовый режим${NC}"
        else
            exit 1
        fi
    fi
fi

echo ""
echo -e "${GREEN}📸 Фото:${NC} $PHOTO_PATH"
echo -e "${GREEN}📄 Сценарий:${NC} $SCENARIO_PATH"
echo ""

# Запускаем генератор
echo -e "${YELLOW}🚀 Запуск генератора...${NC}"
echo ""

node scripts/storyboard-generator.js "$PHOTO_PATH" "$SCENARIO_PATH"

# Проверяем результат
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ Готово!${NC}"
    
    # Находим последнюю созданную директорию
    LATEST_DIR=$(ls -td output/storyboard_* 2>/dev/null | head -1)
    
    if [ -n "$LATEST_DIR" ] && [ -d "$LATEST_DIR" ]; then
        echo ""
        echo -e "${GREEN}📁 Результаты в: $LATEST_DIR${NC}"
        
        # Открываем HTML в браузере (если macOS)
        if [[ "$OSTYPE" == "darwin"* ]]; then
            HTML_FILE="$LATEST_DIR/storyboard.html"
            if [ -f "$HTML_FILE" ]; then
                echo -e "${YELLOW}🌐 Открываю в браузере...${NC}"
                open "$HTML_FILE"
            fi
        fi
    fi
else
    echo ""
    echo -e "${RED}❌ Произошла ошибка при генерации${NC}"
    exit 1
fi
