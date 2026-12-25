#!/bin/bash

# Цвета для вывода
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${GREEN}🎬 Генератор полной раскадровки клипа (33 сцены)${NC}"
echo -e "${YELLOW}⚠️  Внимание: Генерация 33 кадров может занять 15-20 минут${NC}"
echo ""

# Параметры
PHOTO_PATH="/Users/playra/bible_vibecoder/assets/ai-stars/playom.jpg"
SCENARIO_PATH="/Users/playra/999-multibots-telegraf/storyboard-full-clip/full-clip-scenario.md"
BATCH_SIZE=5  # Количество кадров в пакете
PAUSE_TIME=10 # Пауза между пакетами в секундах

# Проверяем файлы
if [ ! -f "$PHOTO_PATH" ]; then
    echo -e "${RED}Ошибка: Фото не найдено${NC}"
    exit 1
fi

if [ ! -f "$SCENARIO_PATH" ]; then
    echo -e "${RED}Ошибка: Сценарий не найден${NC}"
    exit 1
fi

# Проверяем токен
if [ -z "$REPLICATE_API_TOKEN" ]; then
    echo -e "${YELLOW}Загружаю токен из .env...${NC}"
    export $(grep REPLICATE_API_TOKEN .env | xargs)
fi

echo -e "${BLUE}📸 Референс: $PHOTO_PATH${NC}"
echo -e "${BLUE}📄 Сценарий: $SCENARIO_PATH${NC}"
echo -e "${BLUE}⚙️  Настройки: ${BATCH_SIZE} кадров за раз, пауза ${PAUSE_TIME}с${NC}"
echo ""

# Спрашиваем подтверждение
read -p "Начать генерацию? (y/n) " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Отменено пользователем${NC}"
    exit 0
fi

echo ""
echo -e "${GREEN}🚀 Начинаю генерацию...${NC}"
echo -e "${YELLOW}💡 Совет: Можно открыть папку storyboard-full-clip для наблюдения за прогрессом${NC}"
echo ""

# Запускаем генерацию
node scripts/storyboard-generator.js "$PHOTO_PATH" "$SCENARIO_PATH"

# Проверяем результат
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ Полная раскадровка успешно создана!${NC}"
    
    # Находим созданную директорию
    LATEST_DIR=$(ls -td storyboard-full-clip/storyboard_* 2>/dev/null | head -1)
    
    if [ -n "$LATEST_DIR" ] && [ -d "$LATEST_DIR" ]; then
        echo ""
        echo -e "${GREEN}📁 Результаты:${NC} $LATEST_DIR"
        
        # Считаем файлы
        FRAME_COUNT=$(ls -1 "$LATEST_DIR"/frame_*.jpg 2>/dev/null | wc -l)
        echo -e "${GREEN}🖼️  Сгенерировано кадров:${NC} $FRAME_COUNT из 33"
        
        # Открываем HTML
        HTML_FILE="$LATEST_DIR/storyboard.html"
        if [ -f "$HTML_FILE" ]; then
            echo -e "${YELLOW}🌐 Открываю презентацию...${NC}"
            open "$HTML_FILE"
        fi
        
        # Информация о размере
        TOTAL_SIZE=$(du -sh "$LATEST_DIR" | cut -f1)
        echo -e "${BLUE}💾 Общий размер:${NC} $TOTAL_SIZE"
    fi
else
    echo ""
    echo -e "${RED}❌ Произошла ошибка при генерации${NC}"
    exit 1
fi
