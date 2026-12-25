const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN || 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv'
});

// Конфигурация
const OUTPUT_DIR = 'output/vibecoding_presentation';
const REFERENCE_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/999-icon.jpg';

// Определение слайдов
const VIBE_SLIDES = [
  {
    title: "Slide 1: Title Slide",
    prompts: [
      "VIBECODING in a futuristic temple...",
      "Mystical programming environment...",
      "Divine illumination of VIBECODING..."
    ]
  } // Добавьте дополнительные слайды при необходимости
];

// Функция для создания директории
async function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// Функция для загрузки и кодирования изображения
async function loadImageAsBase64(imagePath) {
  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64String = imageBuffer.toString('base64');
    const mimeType = imagePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${base64String}`;
  } catch (error) {
    console.error('❌ Ошибка загрузки изображения:', error);
    return null;
  }
}

// Функция для загрузки изображения по URL
async function downloadImage(url, filePath) {
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });

    const writer = fs.createWriteStream(filePath);
    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
  } catch (error) {
    console.error('❌ Ошибка загрузки изображения:', error);
    throw error;
  }
}

// Функция для генерации одного изображения
async function generateSingleImage(prompt, referenceImageBase64, slideIndex, variantIndex, slideTitle, outputDir) {
  try {
    const prediction = await replicate.run(
      "black-forest-labs/flux-kontext-max",
      {
        input: {
          prompt: prompt,
          input_image: referenceImageBase64,
          aspect_ratio: "16:9",
          output_format: "jpg",
          safety_tolerance: 5,
          prompt_upsampling: true
        }
      }
    );

    // Сохранение изображения
    const fileName = `slide_${slideIndex.toString().padStart(2, '0')}_variant_${variantIndex}.jpg`;
    const filePath = path.join(outputDir, fileName);
    
    await ensureDirectoryExists(path.dirname(filePath));
    await downloadImage(prediction, filePath);

    return {
      slideIndex,
      variantIndex,
      slideTitle,
      fileName,
      filePath,
      prompt
    };
  } catch (error) {
    console.error(`❌ Ошибка генерации изображения для слайда ${slideIndex}, вариант ${variantIndex}:`, error);
    throw error;
  }
}

// Функция для создания HTML галереи
function createHTMLGallery(results, outputDir) {
  const groupedResults = {};
  
  results.forEach(result => {
    if (!groupedResults[result.slideIndex]) {
      groupedResults[result.slideIndex] = [];
    }
    groupedResults[result.slideIndex].push(result);
  });

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VIBECODING Presentation Gallery</title>
    <style>
        /* Add your styles here */
    </style>
</head>
<body>
    <div class="container">
        ${Object.keys(groupedResults).map(slideIndex => {
          const slideResults = groupedResults[slideIndex];
          const firstResult = slideResults[0];
          
          return `
            <div class="slide-container">
                <div class="slide-header">
                    <div class="slide-number">${slideIndex}</div>
                    <div class="slide-title">${firstResult.slideTitle}</div>
                </div>
                
                <div class="variants-grid">
                    ${slideResults.map(result => `
                        <div class="variant-card">
                            <div class="variant-header">
                                <div class="variant-badge">Variant ${result.variantIndex}</div>
                            </div>
                            <img src="${result.fileName}" alt="${result.slideTitle} - Variant ${result.variantIndex}" class="variant-image">
                            <div class="variant-prompt">${result.prompt}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
          `;
        }).join('')}

        <div class="footer">
            <p>Created with VIBECODING Philosophy</p>
            <div class="generation-info">
                <p>Creation Date: ${new Date().toLocaleDateString('ru-RU')}</p>
                <p>Generation Time: ${new Date().toLocaleTimeString('ru-RU')}</p>
            </div>
        </div>
    </div>
</body>
</html>
  `;

  const htmlPath = path.join(outputDir, 'vibecoding_gallery.html');
  fs.writeFileSync(htmlPath, html);
  return htmlPath;
}

// Основная функция
async function main() {
  try {
    console.log('Starting VIBECODING Presentation Generation...');
    console.log('Generating slides with VIBECODING style...');

    // Загрузка референсного изображения
    console.log('Loading reference image...');
    const referenceImageBase64 = await loadImageAsBase64(REFERENCE_IMAGE);
    
    if (!referenceImageBase64) {
      throw new Error('Не удалось загрузить референсное изображение');
    }

    // Создание выходной директории
    const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
    const outputDir = path.join(OUTPUT_DIR, `vibecoding_${timestamp}`);
    await ensureDirectoryExists(outputDir);

    const results = [];
    
    // Генерация всех слайдов
    for (let slideIndex = 0; slideIndex < VIBE_SLIDES.length; slideIndex++) {
      const slide = VIBE_SLIDES[slideIndex];
      console.log(`Generating slide: ${slide.title}...`);
      
      // Генерация вариантов для каждого слайда
      for (let variantIndex = 0; variantIndex < slide.prompts.length; variantIndex++) {
        const prompt = slide.prompts[variantIndex];
        console.log(`   Variant ${variantIndex + 1}...`);

        try {
          const result = await generateSingleImage(
            prompt,
            referenceImageBase64,
            slideIndex + 1,
            variantIndex + 1,
            slide.title,
            outputDir
          );

          results.push(result);
          console.log(`   ✅ Variant ${variantIndex + 1} saved`);

          // Пауза между генерациями
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          console.error(`   ❌ Error for variant ${variantIndex + 1}:`, error);
        }
      }
    }

    // Создание HTML галереи
    console.log('Creating VIBECODING HTML gallery...');
    const htmlPath = createHTMLGallery(results, outputDir);

    console.log('✨ VIBECODING presentation created!');
    console.log(`📁 Results folder: ${path.resolve(outputDir)}`);
    console.log(`🌐 HTML gallery: ${path.resolve(htmlPath)}`);

    // Открытие галереи в браузере
    const { exec } = require('child_process');
    exec(`open "${htmlPath}"`);

  } catch (error) {
    console.error('❌ Error creating VIBECODING presentation:', error);
  }
}

// Запуск программы
main();

