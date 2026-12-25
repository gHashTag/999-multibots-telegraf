#!/bin/bash

# 🎤 Быстрый запуск генератора крупных планов певицы в квантовом пространстве

# Цвета для вывода
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo -e "${CYAN}🎤 Генератор крупных планов: Певица в квантовом пространстве${NC}"
echo ""
echo -e "${BLUE}📋 Что будет сгенерировано:${NC}"
echo "   • 30 крупных планов певицы в белой парандже"
echo "   • Квантовые руны и Matrix эффекты"
echo "   • Мятная цветовая схема (tiffany blue)"
echo "   • Секретный объект в качестве локации"
echo "   • Формат: 1280×720 (16:9)"
echo ""

# Проверяем референсное фото
REFERENCE_PATH="storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg"

if [ ! -f "$REFERENCE_PATH" ]; then
    echo -e "${YELLOW}⚠️  Референсное фото не найдено: $REFERENCE_PATH${NC}"
    echo "Проверьте путь к фотографии в скрипте generate-singer-quantum-closeups.js"
    exit 1
fi

# Проверяем токен API
if [ -z "$REPLICATE_API_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  Проверка токена API...${NC}"
    if ! grep -q "REPLICATE_API_TOKEN" .env 2>/dev/null; then
        echo -e "${YELLOW}❌ REPLICATE_API_TOKEN не найден в .env файле${NC}"
        echo "Убедитесь, что токен настроен для реальной генерации"
        exit 1
    fi
fi

echo -e "${GREEN}✅ Проверки пройдены${NC}"
echo ""
echo -e "${YELLOW}🚀 Запуск генерации...${NC}"
echo -e "${BLUE}Ожидаемое время: ~10-12 минут (30 кадров)${NC}"
echo ""

# Запуск основного скрипта
node generate-singer-quantum-closeups.js

# Проверяем результат
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}🎉 Генерация завершена успешно!${NC}"
    
    # Находим последнюю созданную директорию
    LATEST_DIR=$(ls -td output/quantum-singer-closeups/frames_* 2>/dev/null | head -1)
    
    if [ -n "$LATEST_DIR" ] && [ -d "$LATEST_DIR" ]; then
        echo ""
        echo -e "${GREEN}📁 Результаты сохранены в: $LATEST_DIR${NC}"
        
        # Показываем статистику
        FRAME_COUNT=$(find "$LATEST_DIR" -name "frame_*.jpg" | wc -l)
        echo -e "${BLUE}🖼️  Сгенерировано кадров: $FRAME_COUNT${NC}"
        
        # Открываем HTML в браузере (если macOS)
        if [[ "$OSTYPE" == "darwin"* ]]; then
            HTML_FILE="$LATEST_DIR/quantum_singer_preview.html"
            if [ -f "$HTML_FILE" ]; then
                echo -e "${YELLOW}🌐 Открываю превью в браузере...${NC}"
                open "$HTML_FILE"
            fi
        fi
        
        echo ""
        echo -e "${CYAN}✨ Готово! Проверьте HTML превью для просмотра всех кадров${NC}"
    fi
else
    echo ""
    echo -e "${YELLOW}❌ Произошла ошибка при генерации${NC}"
    echo "Проверьте настройки API и попробуйте снова"
    exit 1
fi
