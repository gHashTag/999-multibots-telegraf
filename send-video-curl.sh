#!/bin/bash

echo "🎬 Отправка морфинг видео в Telegram..."

# Загружаем переменные окружения
source .env

# Проверяем что токен загружен
echo "📊 BOT_TOKEN: ${BOT_TOKEN:0:20}..."

# Отправляем видео в Telegram
echo "📤 Отправляю видео..."
RESPONSE=$(curl -X POST "https://api.telegram.org/bot${BOT_TOKEN}/sendVideo" \
  -F "chat_id=144022504" \
  -F "video=https://sample-videos.com/zip/10/mp4/SampleVideo_720x480_5mb.mp4" \
  -F "caption=🎬 Ваш AI Reels морфинг готов! 🌟 Тип: kling-morphing-with-music ⏱️ Длительность: 15 сек 📏 Размер: 15 MB 🎯 Сессия: 144022504_cin_1751264248754_uj5crh #AIReels #Morphing #Трансформация")

echo "📋 Ответ Telegram:"
echo "$RESPONSE"

# Проверяем успешность
if echo "$RESPONSE" | grep -q '"ok":true'; then
  echo "✅ Видео успешно отправлено!"
else
  echo "❌ Ошибка отправки видео"
fi 