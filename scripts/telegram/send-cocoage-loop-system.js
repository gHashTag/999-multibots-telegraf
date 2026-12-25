#!/usr/bin/env node

/**
 * 📤 Отправка COCOAGE LOOP SYSTEM через Telegram
 *
 * Логика замкнутого цикла:
 * Video 1: coco01.jpeg → coco02.jpeg (Девушка 1 → Девушка 2)
 * Video 2: coco02.jpeg → coco01.jpeg (Девушка 2 → Девушка 1)
 * Результат: Video 1 → Video 2 → Video 1 → ∞ LOOP!
 */

const fs = require('fs')
const path = require('path')

// Конфигурация
const OUTPUT_DIR = 'temp/cocoage-loop-system'
const TELEGRAM_ID = '144022504'

// LOOP видео
const LOOP_VIDEOS = [
  {
    file: 'loop_1_with_music.mp4',
    title: '🔄 LOOP Video 1: Девушка 1 → Девушка 2',
    description:
      'Трансформация: coco01.jpeg → coco02.jpeg\n🎬 Переход от естественной красоты к элегантности',
    caption:
      '🌟 COCOAGE LOOP Video 1\n🔄 coco01 → coco02\n\n🎬 Первая половина замкнутого цикла!\nДевушка 1 плавно трансформируется в Девушку 2',
  },
  {
    file: 'loop_2_with_music.mp4',
    title: '🔄 LOOP Video 2: Девушка 2 → Девушка 1',
    description:
      'Трансформация: coco02.jpeg → coco01.jpeg\n🎬 Возвращение к первоначальному образу',
    caption:
      '🌟 COCOAGE LOOP Video 2\n🔄 coco02 → coco01\n\n🎬 Замыкающая часть цикла!\nДевушка 2 возвращается к образу Девушки 1\n\n✨ РЕЗУЛЬТАТ: Бесконечный LOOP без разрывов!',
  },
]

// Функция для отправки видео через прямой Telegram API
async function sendVideoDirectly(videoPath, caption, title) {
  try {
    console.log(`📤 Отправляю: ${title}`)

    // Проверяем существование файла
    if (!fs.existsSync(videoPath)) {
      console.error(`❌ Файл не найден: ${videoPath}`)
      return false
    }

    // Получаем размер файла
    const stats = fs.statSync(videoPath)
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)
    console.log(`📊 Размер файла: ${fileSizeMB}MB`)

    // Загружаем переменные окружения
    require('dotenv').config()

    // Используем прямую отправку через Telegram API
    const { Telegraf } = require('telegraf')
    const bot = new Telegraf(process.env.AI_KOSHEY_BOT_TOKEN)

    // Читаем видео как Buffer
    const videoBuffer = fs.readFileSync(videoPath)
    console.log(
      `📦 Видео загружено в память: ${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB`
    )

    // Отправляем видео
    const startTime = Date.now()

    await bot.telegram.sendVideo(
      TELEGRAM_ID,
      {
        source: videoBuffer,
        filename: `cocoage-loop-${Date.now()}.mp4`,
      },
      {
        caption: caption,
        parse_mode: 'HTML',
      }
    )

    const duration = Date.now() - startTime
    console.log(`✅ ${title} успешно отправлено за ${duration}ms!`)
    return true
  } catch (error) {
    console.error(`❌ Ошибка в sendVideoDirectly:`, error)
    return false
  }
}

// Основная функция
async function sendCocoageLoopSystem() {
  console.log('📤 ОТПРАВКА COCOAGE LOOP SYSTEM')
  console.log('════════════════════════════════════════════════')

  try {
    // Отправляем вступительное сообщение
    console.log('📝 Отправляю объяснение концепции LOOP...')

    const introMessage = `🔄 COCOAGE LOOP SYSTEM готов!

🎯 КОНЦЕПЦИЯ ЗАМКНУТОГО ЦИКЛА:

Video 1: coco01.jpeg → coco02.jpeg
Video 2: coco02.jpeg → coco01.jpeg

РЕЗУЛЬТАТ: Video 1 → Video 2 → Video 1 → ∞ LOOP!

🌟 Бесконечный цикл трансформации без разрывов!
🎬 Каждое видео - 5 секунд AI-анимации через Kling v1.6 Pro
🎵 Синхронизированная музыка The Weeknd - Low Life

📤 Отправляю видео...`

    // Отправляем каждое LOOP видео
    for (let i = 0; i < LOOP_VIDEOS.length; i++) {
      const video = LOOP_VIDEOS[i]
      const videoPath = path.join(OUTPUT_DIR, video.file)

      console.log(`\n📤 ${i + 1}/${LOOP_VIDEOS.length}: ${video.title}`)
      console.log(`📝 ${video.description}`)

      const success = await sendVideoDirectly(
        videoPath,
        video.caption,
        video.title
      )

      if (!success) {
        console.error(`❌ Не удалось отправить ${video.title}`)
      }

      // Пауза между отправками
      if (i < LOOP_VIDEOS.length - 1) {
        console.log('⏳ Пауза 2 секунды...')
        await new Promise(resolve => setTimeout(resolve, 2000))
      }
    }

    console.log('\n🎉 COCOAGE LOOP SYSTEM успешно отправлен!')
    console.log('🔄 Теперь у вас есть замкнутый цикл AI-видео!')
    console.log('✨ Video 1 → Video 2 → Video 1 → ∞ LOOP!')
  } catch (error) {
    console.error('❌ Ошибка в sendCocoageLoopSystem:', error)
  }
}

// Запускаем отправку
sendCocoageLoopSystem()
