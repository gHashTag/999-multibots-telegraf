#!/usr/bin/env node

/**
 * 🚀 АПСКЕЙЛИНГ ВСЕХ ИЗОБРАЖЕНИЙ ЧЕРЕЗ CLARITY UPSCALER v2.0
 * 
 * Апскейлит все изображения иконок через лучший апскейлер - Clarity Upscaler
 * - Обрабатывает все DJ иконки
 * - Создает упорядоченную папку с результатами  
 * - Генерирует HTML галерею для сравнения
 * - Автоматически открывает в браузере
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Папки с изображениями для апскейлинга
const IMAGE_FOLDERS = [
  "/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/Три Закона"
];

// Настройки Clarity Upscaler (лучший по результатам бенчмарка)
const UPSCALER_MODEL = 'philz1337x/clarity-upscaler';
const UPSCALER_VERSION = 'dfad41707589d68ecdccd1dfa600d55a208f9310748e44bfe35b4a6291453d5e';

// Функция апскейлинга одного изображения
async function upscaleImage(imagePath, outputDir) {
  try {
    const imageName = path.basename(imagePath, path.extname(imagePath));
    const imageExt = path.extname(imagePath);
    
    console.log(`\n🚀 Апскейлинг: ${path.basename(imagePath)}`);
    
    const startTime = Date.now();
    
    // Читаем изображение и конвертируем в base64
    const imageBuffer = await fs.readFile(imagePath);
    const imageBase64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    console.log(`📁 Размер оригинала: ${Math.round(imageBuffer.length / 1024)}KB`);
    
    // Запускаем Clarity Upscaler
    const output = await replicate.run(`${UPSCALER_MODEL}:${UPSCALER_VERSION}`, {
      input: {
        image: imageBase64,
        scale_factor: 4, // Увеличиваем в 4 раза
        dynamic: 6,
        creativity: 0.35,
        resemblance: 0.60,
        hdr: 0,
        sharpness: 2,
        clarity: 1.5,
        brightness: 0,
        contrast: 0,
        saturation: 0,
        gamma: 1,
        noise_reduction: 0.8
      }
    });
    
    const endTime = Date.now();
    const processingTime = Math.round((endTime - startTime) / 1000);
    
    console.log(`⏱️ Время обработки: ${processingTime}с`);
    
    if (output) {
      // Скачиваем апскейленное изображение
      console.log('📥 Скачиваем апскейленное изображение...');
      const response = await axios.get(output, {
        responseType: 'arraybuffer'
      });
      
      const upscaledBuffer = response.data;
      const upscaledSize = Math.round(upscaledBuffer.length / 1024);
      
      // Сохраняем результат
      const outputFileName = `${imageName}_upscaled_4x${imageExt}`;
      const outputPath = path.join(outputDir, outputFileName);
      
      await fs.writeFile(outputPath, Buffer.from(upscaledBuffer));
      
      // Копируем также оригинал для сравнения
      const originalFileName = `${imageName}_original${imageExt}`;
      const originalOutputPath = path.join(outputDir, originalFileName);
      await fs.copyFile(imagePath, originalOutputPath);
      
      console.log(`✅ Апскейлинг завершен!`);
      console.log(`📈 Размер после апскейлинга: ${upscaledSize}KB`);
      console.log(`💾 Сохранено: ${outputFileName}`);
      
      return {
        success: true,
        original_path: imagePath,
        upscaled_path: outputPath,
        original_local_path: originalOutputPath,
        original_size: Math.round(imageBuffer.length / 1024),
        upscaled_size: upscaledSize,
        processing_time: processingTime,
        upscaled_url: output,
        image_name: imageName
      };
    } else {
      throw new Error('Апскейлер не вернул результат');
    }
    
  } catch (error) {
    console.error(`❌ Ошибка апскейлинга ${path.basename(imagePath)}:`, error.message);
    return {
      success: false,
      original_path: imagePath,
      error: error.message,
      image_name: path.basename(imagePath, path.extname(imagePath))
    };
  }
}

// Функция поиска всех изображений
async function findAllImages() {
  const allImages = [];
  
  for (const folder of IMAGE_FOLDERS) {
    try {
      await fs.access(folder);
      const files = await fs.readdir(folder);
      
      for (const file of files) {
        if (file.toLowerCase().match(/\.(jpg|jpeg|png)$/)) {
          const fullPath = path.join(folder, file);
          allImages.push(fullPath);
        }
      }
      
      console.log(`📁 Найдено ${files.filter(f => f.toLowerCase().match(/\.(jpg|jpeg|png)$/)).length} изображений в ${folder}`);
    } catch (error) {
      console.log(`⚠️ Папка не найдена: ${folder}`);
    }
  }
  
  return allImages;
}

// Функция создания HTML галереи сравнения
async function createComparisonGallery(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success);
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🚀 Clarity Upscaler - Галерея сравнения</title>
    <style>
        body {
            font-family: 'Georgia', 'Times New Roman', serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            color: #f0f0f0;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .gallery {
            max-width: 2000px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(72, 209, 204, 0.1);
            padding: 40px;
            border-radius: 20px;
            border: 3px solid rgba(72, 209, 204, 0.3);
            box-shadow: 0 0 30px rgba(72, 209, 204, 0.2);
        }
        .header h1 {
            color: #48d1cc;
            font-size: 3em;
            margin: 0;
            text-shadow: 0 0 20px rgba(72, 209, 204, 0.5);
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin: 20px 0;
            flex-wrap: wrap;
        }
        .stat-box {
            background: rgba(72, 209, 204, 0.2);
            padding: 15px 25px;
            border-radius: 10px;
            border: 2px solid rgba(72, 209, 204, 0.4);
            text-align: center;
        }
        .comparison-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(600px, 1fr));
            gap: 30px;
            margin: 40px 0;
        }
        .comparison-card {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 15px;
            padding: 20px;
            border: 2px solid rgba(72, 209, 204, 0.3);
            box-shadow: 0 0 20px rgba(72, 209, 204, 0.1);
        }
        .image-comparison {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
        }
        .image-container {
            text-align: center;
        }
        .image-container h4 {
            color: #48d1cc;
            margin: 0 0 10px 0;
            font-size: 1.1em;
        }
        .image-container img {
            width: 100%;
            height: auto;
            border-radius: 10px;
            border: 2px solid rgba(72, 209, 204, 0.4);
            box-shadow: 0 0 15px rgba(72, 209, 204, 0.2);
            transition: transform 0.3s ease;
        }
        .image-container img:hover {
            transform: scale(1.05);
        }
        .image-info {
            margin-top: 10px;
            font-size: 0.9em;
            color: #b0b0b0;
        }
        .processing-info {
            margin-top: 15px;
            padding: 10px;
            background: rgba(72, 209, 204, 0.1);
            border-radius: 8px;
            border-left: 4px solid #48d1cc;
        }
        .comparison-title {
            text-align: center;
            margin-bottom: 15px;
            color: #ffffff;
            font-size: 1.2em;
            border-bottom: 2px solid rgba(72, 209, 204, 0.3);
            padding-bottom: 10px;
        }
    </style>
</head>
<body>
    <div class="gallery">
        <div class="header">
            <h1>🚀 Clarity Upscaler Gallery</h1>
            <p>Сравнение оригиналов и апскейленных изображений</p>
            <div class="stats">
                <div class="stat-box">
                    <div style="font-size: 1.5em; color: #48d1cc;">✅ ${successResults.length}</div>
                    <div>Успешно обработано</div>
                </div>
                <div class="stat-box">
                    <div style="font-size: 1.5em; color: #48d1cc;">⏱️ ${Math.round(totalTime / 60)}m ${totalTime % 60}s</div>
                    <div>Общее время</div>
                </div>
                <div class="stat-box">
                    <div style="font-size: 1.5em; color: #48d1cc;">🔍 4x</div>
                    <div>Увеличение</div>
                </div>
                <div class="stat-box">
                    <div style="font-size: 1.5em; color: #48d1cc;">${successResults.reduce((acc, r) => acc + r.upscaled_size, 0)} KB</div>
                    <div>Общий размер</div>
                </div>
            </div>
        </div>
        
        <div class="comparison-grid">
            ${successResults.map(result => `
                <div class="comparison-card">
                    <div class="comparison-title">${result.image_name}</div>
                    <div class="image-comparison">
                        <div class="image-container">
                            <h4>🖼️ Оригинал</h4>
                            <img src="${path.basename(result.original_local_path)}" alt="Оригинал">
                            <div class="image-info">
                                📏 Размер: ${result.original_size} KB
                            </div>
                        </div>
                        <div class="image-container">
                            <h4>🚀 Апскейленный (4x)</h4>
                            <img src="${path.basename(result.upscaled_path)}" alt="Апскейленный">
                            <div class="image-info">
                                📏 Размер: ${result.upscaled_size} KB<br>
                                📈 Увеличение: ${Math.round((result.upscaled_size / result.original_size) * 100) / 100}x
                            </div>
                        </div>
                    </div>
                    <div class="processing-info">
                        ⏱️ Время обработки: ${result.processing_time}с
                        • 🔗 <a href="${result.upscaled_url}" target="_blank" style="color: #48d1cc;">Скачать оригинальное разрешение</a>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'upscaled_gallery.html');
  await fs.writeFile(htmlPath, html);
  
  return htmlPath;
}

// Основная функция
async function upscaleAllImages() {
  console.log('🚀 Запуск массового апскейлинга через Clarity Upscaler...\n');
  
  // Находим все изображения
  console.log('🔍 Поиск изображений для апскейлинга...');
  const allImages = await findAllImages();
  
  if (allImages.length === 0) {
    console.log('❌ Изображения для апскейлинга не найдены!');
    return;
  }
  
  console.log(`\n📊 Найдено ${allImages.length} изображений для апскейлинга`);
  console.log('🎯 Модель: Clarity Upscaler (лучший по бенчмарку)');
  console.log('🔍 Увеличение: 4x');
  console.log('⚡ Качество: максимальное\n');
  
  // Создаем папку для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const outputDir = path.join(process.cwd(), 'upscaled_images', `clarity_upscaled_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  console.log(`📁 Папка для результатов: ${outputDir}\n`);
  
  // Апскейлим все изображения
  const results = [];
  let successCount = 0;
  const totalStartTime = Date.now();
  
  for (let i = 0; i < allImages.length; i++) {
    const imagePath = allImages[i];
    
    console.log(`\n${'🚀'.repeat(50)}`);
    console.log(`🚀 АПСКЕЙЛИНГ [${i + 1}/${allImages.length}]`);
    console.log(`📁 ${path.basename(imagePath)}`);
    console.log(`${'🚀'.repeat(50)}`);
    
    const result = await upscaleImage(imagePath, outputDir);
    results.push(result);
    
    if (result.success) {
      successCount++;
    }
    
    // Пауза между обработками
    if (i < allImages.length - 1) {
      console.log('⏳ Пауза 2 секунды...');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  const totalEndTime = Date.now();
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000);
  
  // Создаем галерею сравнения
  console.log('\n🎨 Создание галереи сравнения...');
  const htmlPath = await createComparisonGallery(results, outputDir, totalTime);
  
  // Открываем в браузере
  console.log(`\n🌐 Открываем галерею: ${htmlPath}`);
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`);
  
  // Финальная статистика
  console.log(`\n${'🚀'.repeat(50)}`);
  console.log(`🚀✨ МАССОВЫЙ АПСКЕЙЛИНГ ЗАВЕРШЕН!`);
  console.log(`✅ Успешно обработано: ${successCount}/${allImages.length}`);
  console.log(`⏱️ Общее время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`);
  console.log(`📁 Папка с результатами: ${outputDir}`);
  console.log(`🌐 HTML галерея: ${htmlPath}`);
  console.log(`🔍 Увеличение: 4x через Clarity Upscaler`);
  console.log(`${'🚀'.repeat(50)}`);
  
  const failedCount = allImages.length - successCount;
  if (failedCount > 0) {
    console.log(`\n⚠️ Не удалось обработать ${failedCount} изображений`);
    results.filter(r => !r.success).forEach(r => {
      console.log(`❌ ${r.image_name}: ${r.error}`);
    });
  }
  
  return results;
}

// Запускаем если скрипт вызван напрямую
if (require.main === module) {
  upscaleAllImages().catch(console.error);
}

module.exports = { upscaleAllImages };
