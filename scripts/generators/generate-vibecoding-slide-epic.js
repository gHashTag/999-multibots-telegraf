const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Конфигурация и токен
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN || 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv',
});

const OUTPUT_DIR = 'output/vibecoding_presentation';
const REFERENCE_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/999-icon.jpg';

// Определяем слайды
const VIBE_SLIDES = [
  {
    title: "Slide 1: Title Slide",
    prompts: [
      "VIBECODING in a futuristic temple...",
      "Mystical programming environment...",
      "Divine illumination of VIBECODING..."
    ]
  },
  // Добавьте аналогично другие слайды
];

// Функция генерации одного изображения
async function generateSingleImage(prompt, refImage, slideIndex, variantIndex, slideTitle, outputDir) {
  try {
    console.log(`Generating: ${slideTitle} - Variant ${variantIndex}`);

    const result = await replicate.run('stability-ai/stable-diffusion', {
      input: {
        prompt,
        width: 1920,
        height: 1080,
        guidance_scale: 7.5,
        num_inference_steps: 50,
        init_image: refImage,
      }
    });

    if (result && typeof result === 'string') {
      const imagePath = path.join(outputDir, `slide_${slideIndex}_variant_${variantIndex}.png`);
      const response = await axios.get(result, { responseType: 'arraybuffer' });
      fs.writeFileSync(imagePath, response.data);
      return { success: true, fileName: imagePath, prompt, variantIndex };
    } else {
      throw new Error('Invalid image generation result');
    }
  } catch (error) {
    console.error(`Error generating image: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// Генерация HTML галереи
function createHTMLGallery(results, outputDir) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VIBECODING Presentation</title>
    <style>
        body { font-family: Arial, sans-serif; background: #121212; color: #ffffff; padding: 20px; }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .slide { background: #1e1e1e; padding: 10px; border-radius: 8px; }
        .slide img { width: 100%; height: auto; border-radius: 5px; }
        .slide h2 { margin: 10px 0; font-size: 1.2em; }
        .slide p { font-size: 0.9em; color: #bbbbbb; }
    </style>
</head>
<body>
    <h1>VIBECODING Presentation</h1>
    <div class="gallery">
        ${results.map(result => `
          <div class="slide">
            <h2>${result.slideTitle} - Variant ${result.variantIndex}</h2>
            <img src="${result.fileName}" alt="${result.prompt}">
            <p>${result.prompt}</p>
          </div>
        `).join('')}
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'vibecoding_presentation.html');
  fs.writeFileSync(htmlPath, html);
  console.log(`HTML gallery created: ${htmlPath}`);
  return htmlPath;
}

// Основная функция
async function main() {
  try {
    console.log('Starting VIBECODING Presentation Generation...');

    // Загрузка референсного изображения
    const refImageBase64 = fs.readFileSync(REFERENCE_IMAGE, { encoding: 'base64' });
    const refImageDataURL = `data:image/jpeg;base64,${refImageBase64}`;

    // Создаем выходную директорию
    const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
    const outputDir = path.join(OUTPUT_DIR, `vibecoding_${timestamp}`);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const results = [];

    // Генерация изображений для всех слайдов
    for (const [slideIndex, slide] of VIBE_SLIDES.entries()) {
      console.log(`Creating slide: ${slide.title}...`);
      for (const [variantIndex, prompt] of slide.prompts.entries()) {
        const result = await generateSingleImage(
          prompt,
          refImageDataURL,
          slideIndex + 1,
          variantIndex + 1,
          slide.title,
          outputDir
        );
        if (result.success) {
          results.push(result);
        }
      }
    }

    // Создаем HTML галерею
    const htmlPath = createHTMLGallery(results, outputDir);
    console.log(`VIBECODING presentation generated successfully! View it at: ${htmlPath}`);

    // Открываем галерею в браузере
    const { exec } = require('child_process');
    exec(`open "${htmlPath}"`);

  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

// Запуск
main();
