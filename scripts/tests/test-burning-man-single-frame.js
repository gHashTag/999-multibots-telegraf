#!/usr/bin/env node

/**
 * 🧪 TDD ТЕСТ - ОДИН КАДР BURNING MAN SINGER
 * 
 * Простой тест для проверки что Replicate API работает
 * Генерируем только 1 кадр для быстрой проверки
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Проверяем наличие Replicate API токена
if (!process.env.REPLICATE_API_TOKEN) {
  console.error('❌ REPLICATE_API_TOKEN не настроен в .env файле')
  process.exit(1)
}

console.log('✅ Replicate токен найден:', process.env.REPLICATE_API_TOKEN.substring(0, 10) + '...')

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// ОДИН тестовый кадр
const testFrame = {
  id: 1,
  title: "Тест - Глаза в отражении",
  prompt: "extreme close-up shot at Burning Man festival, singer's eyes reflecting glowing Tiffany blue runes from Tesla Cybertruck, Black Rock Desert, emotional singing performance, vintage silver microphone, Tiffany blue color palette (#0ABAB5), professional cinematography, night desert atmosphere, playa dust in air"
}

// Функция для генерации одного тестового кадра
async function testSingleFrame() {
  try {
    console.log('🧪 ТЕСТ: Генерируем один кадр для проверки API...')
    
    // Проверяем наличие референсного фото
    const referencePhotoPath = './playom.jpg'
    try {
      await fs.access(referencePhotoPath)
      console.log(`✅ Референсное фото найдено: ${referencePhotoPath}`)
    } catch (error) {
      console.error(`❌ Референсное фото не найдено: ${referencePhotoPath}`)
      return false
    }
    
    // Читаем и конвертируем в base64
    const photoBuffer = await fs.readFile(referencePhotoPath)
    const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
    console.log('✅ Фото конвертировано в base64, размер:', photoBuffer.length, 'байт')
    
    // Генерируем кадр через Replicate API
    console.log(`🎭 Генерирую тестовый кадр: ${testFrame.title}`)
    console.log(`📝 Промпт: ${testFrame.prompt.substring(0, 100)}...`)
    
    const output = await replicate.run(
      "black-forest-labs/flux-pro",
      {
        input: {
          prompt: testFrame.prompt,
          width: 1280,
          height: 720,
          aspect_ratio: "16:9"
        }
      }
    )
    
    console.log('🔄 API ответ получен, тип:', typeof output)
    console.log('📦 Содержимое ответа:', output)
    
    // Обрабатываем результат
    let imageUrl = null
    if (Array.isArray(output) && output.length > 0) {
      imageUrl = output[0]
    } else if (typeof output === 'string') {
      imageUrl = output
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
    if (!imageUrl) {
      throw new Error('Не получили URL изображения')
    }
    
    console.log('✅ Изображение сгенерировано:', imageUrl)
    
    // Скачиваем изображение для проверки
    console.log('📥 Скачиваем изображение...')
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer'
    })
    
    const imageBuffer = response.data
    console.log('✅ Изображение скачано, размер:', imageBuffer.length, 'байт')
    
    // Сохраняем в папку test
    const outputDir = path.join(process.cwd(), 'test-output')
    await fs.mkdir(outputDir, { recursive: true })
    
    const fileName = `test_burning_man_frame.jpg`
    const filePath = path.join(outputDir, fileName)
    
    await fs.writeFile(filePath, Buffer.from(imageBuffer))
    console.log(`✅ Тестовый кадр сохранен: ${filePath}`)
    
    // Также копируем референс для сравнения
    await fs.copyFile(referencePhotoPath, path.join(outputDir, 'reference_playom.jpg'))
    console.log('✅ Референсное фото скопировано для сравнения')
    
    console.log('\n🎉 ТЕСТ ПРОЙДЕН УСПЕШНО!')
    console.log('📁 Результаты в папке:', outputDir)
    console.log('🌐 URL сгенерированного изображения:', imageUrl)
    
    return true
    
  } catch (error) {
    console.error('\n💥 ТЕСТ ПРОВАЛЕН!')
    console.error('❌ Ошибка:', error.message)
    if (error.response) {
      console.error('📋 Статус ответа:', error.response.status)
      console.error('📋 Данные ответа:', error.response.data)
    }
    return false
  }
}

// Запуск теста
console.log('🧪 ЗАПУСК TDD ТЕСТА BURNING MAN SINGER')
console.log('🎯 Цель: Проверить работу Replicate API с одним кадром\n')

testSingleFrame()
  .then(success => {
    if (success) {
      console.log('\n✅ TDD ТЕСТ ЗАВЕРШЕН УСПЕШНО')
      console.log('🚀 Можно запускать полную генерацию!')
    } else {
      console.log('\n❌ TDD ТЕСТ ПРОВАЛЕН')
      console.log('🔧 Нужно исправить проблемы перед полной генерацией')
      process.exit(1)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА ТЕСТА:', error.message)
    process.exit(1)
  })
