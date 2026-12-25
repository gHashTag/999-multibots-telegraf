#!/usr/bin/env node

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

const Replicate = require('replicate');
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const IMAGE_DIR = "/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/Три Закона";

const UPSCALER_MODEL = 'black-forest-labs/flux-kontext-max';

// Различные промпты для разнообразия
const PROMPTS = [
  "photorealistic detail upscaling, keep person's face unchanged, enhance texture quality while preserving all original features",
  "ultra HD 4K enhancement, maintain facial identity, improve clarity and sharpness, professional cinematic quality",
  "enhance image to photorealistic quality, preserve original composition, boost details while keeping natural look",
  "upscale with maximum detail preservation, keep facial features intact, improve lighting and color depth",
  "professional quality enhancement, maintain person's identity, add subtle improvements to overall image quality"
];

async function upscaleImage(imagePath, prompt, index, outputDir) {
  try {
    const imageName = path.basename(imagePath, path.extname(imagePath));
    const imageExt = path.extname(imagePath);

    console.log(`🚀 Апскейлинг с промптом: "${prompt.substring(0, 60)}..."`);
    
    const startTime = Date.now();

    // Читаем изображение и конвертируем в base64
    const imageBuffer = await fs.readFile(path.join(IMAGE_DIR, imagePath));
    const imageBase64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;

    // Запускаем FLUX Kontext Max
    const output = await replicate.run(
      UPSCALER_MODEL,
      {
        input: {
          prompt: prompt,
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
    const outputFileName = `${imageName}_upscaled_flux_${index + 1}${imageExt}`;
    const outputPath = path.join(outputDir, outputFileName);

    await fs.writeFile(outputPath, Buffer.from(upscaledBuffer));
    
    const endTime = Date.now();
    const processingTime = Math.round((endTime - startTime) / 1000);

    console.log(`✅ Апскейлинг завершен!`);
    console.log(`⏱️ Время: ${processingTime} секунд`);
    console.log(`💾 Сохранено: ${outputFileName}`);
  } catch (error) {
    console.error(`❌ Ошибка апскейлинга ${path.basename(imagePath)}:`, error.message);
  }
}

async function getAllImages() {
  const files = await fs.readdir(IMAGE_DIR);
  return files.filter(file => 
    file.toLowerCase().match(/\.(jpg|jpeg|png)$/) && 
    !file.includes('_upscaled_')
  );
}

async function run() {
  console.log(`🚀 Начало массовой генерации с различными промптами`);
  console.log(`🔧 Модель: FLUX Kontext Max`);
  console.log(`📋 Количество промптов: ${PROMPTS.length}\n`);
  
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const globalOutputDir = path.join(process.cwd(), 'flux_upscaled', `upscaled_batch_${timestamp}`);
  await fs.mkdir(globalOutputDir, { recursive: true });
  
  // Получаем все изображения из папки
  const allImages = await getAllImages();
  console.log(`📷 Найдено изображений: ${allImages.length}\n`);
  
  let totalCount = 0;
  const totalOperations = allImages.length * PROMPTS.length;
  
  for (const imagePath of allImages) {
    console.log(`\n📁 Обработка изображения: ${imagePath}`);
    console.log(`${'='.repeat(60)}`);
    
    const imageOutputDir = path.join(globalOutputDir, path.basename(imagePath, path.extname(imagePath)));
    await fs.mkdir(imageOutputDir, { recursive: true });

    for (let i = 0; i < PROMPTS.length; i++) {
      totalCount++;
      console.log(`\n[🎯 ${totalCount}/${totalOperations}] Промпт ${i + 1} из ${PROMPTS.length}`);
      await upscaleImage(imagePath, PROMPTS[i], i, imageOutputDir);

      // Пауза между запросами
      if (totalCount < totalOperations) {
        console.log('\n⏳ Пауза 5 секунд...');
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }
  
  console.log(`\n\n🎆 Генерация завершена!`);
  console.log(`📊 Всего создано: ${totalOperations} изображений`);
  console.log(`📁 Результаты сохранены в папке: ${globalOutputDir}`);
}

run().catch(console.error);
