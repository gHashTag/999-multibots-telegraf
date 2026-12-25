#!/usr/bin/env node

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

const Replicate = require('replicate');
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const IMAGE_PATHS = [
  "/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/Три Закона/horizontal_19_scene.jpg",
  "/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/Три Закона/horizontal_38_scene.jpg",
  "/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/Три Закона/horizontal_35_scene.jpg"
];

const UPSCALER_MODEL = 'black-forest-labs/flux-kontext-max';
const PROMPT = "photorealistic detail upscaling, keep person's face unchanged, enhance texture quality while preserving all original features";

async function upscaleImage(imagePath, index, total) {
  try {
    const imageName = path.basename(imagePath, path.extname(imagePath));
    const imageExt = path.extname(imagePath);

    console.log(`\n🚀 Апскейлинг [${index}/${total}]: ${path.basename(imagePath)}`);
    console.log(`🔧 Модель: FLUX Kontext Max`);
    console.log(`📝 Промпт: ${PROMPT}`);
    
    const startTime = Date.now();

    // Читаем изображение и конвертируем в base64
    const imageBuffer = await fs.readFile(imagePath);
    const imageBase64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;

    // Запускаем FLUX Kontext Max
    const output = await replicate.run(
      UPSCALER_MODEL,
      {
        input: {
          prompt: PROMPT,
          input_image: imageBase64,
          width: 1920,
          height: 1080,
          aspect_ratio: "16:9"
        }
      }
    );

    // Скачиваем апскейленное изображение
    console.log('📥 Скачиваем апскейленное изображение...');
    const response = await axios.get(output, {
      responseType: 'arraybuffer'
    });

    const upscaledBuffer = response.data;
    const outputFileName = `${imageName}_upscaled_flux${imageExt}`;
    const outputPath = path.join(path.dirname(imagePath), outputFileName);

    await fs.writeFile(outputPath, Buffer.from(upscaledBuffer));
    
    const endTime = Date.now();
    const processingTime = Math.round((endTime - startTime) / 1000);

    console.log(`✅ Апскейлинг завершен!`);
    console.log(`⏱️ Время обработки: ${processingTime} секунд`);
    console.log(`💾 Сохранено: ${outputFileName}`);
    console.log(`📁 Путь: ${outputPath}`);
  } catch (error) {
    console.error(`❌ Ошибка апскейлинга ${path.basename(imagePath)}:`, error.message);
  }
}

async function run() {
  console.log(`🚀 Тестирование FLUX Kontext Max для улучшения качества`);
  console.log(`🎯 Количество изображений: ${IMAGE_PATHS.length}`);
  console.log(`📦 Модель: ${UPSCALER_MODEL}\n`);
  
  for (let i = 0; i < IMAGE_PATHS.length; i++) {
    await upscaleImage(IMAGE_PATHS[i], i + 1, IMAGE_PATHS.length);
    
    // Пауза между запросами
    if (i < IMAGE_PATHS.length - 1) {
      console.log('\n⏳ Пауза 5 секунд...');
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
  
  console.log(`\n\n🎆 Тестирование завершено!`);
}

run().catch(console.error);
