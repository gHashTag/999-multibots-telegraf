#!/usr/bin/env node

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

const Replicate = require('replicate');
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg';
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

// ОДИН промпт для ДВУХ размеров
const basePrompt = "Orthodox religious icon style painting of two cyber deities: woman on left, man on right, multiple arms like Hindu gods, each hand holding vibe coding symbols (keyboards, code brackets, AI chips, neural networks), divine golden halos, floating Telegram cloud head with AI runes, soft pastel divine circle background, light colors, gentle tones, Byzantine art style with pastel palette, gold leaf details, sacred geometry, cybernetic holiness, warm lighting";

const formats = [
  {
    id: 1,
    title: "Портретная",
    prompt: basePrompt + ", PORTRAIT ORIENTATION",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Ландшафтная", 
    prompt: basePrompt + ", LANDSCAPE ORIENTATION",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  }
];

async function generateIcon(config, image1Base64, image2Base64) {
  try {
    console.log(`📱 Генерация ${config.title} (${config.aspect_ratio})...`);
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: config.width,
        height: config.height,
        aspect_ratio: config.aspect_ratio,
        num_inference_steps: 30,
        guidance_scale: 6.5,
        num_outputs: 1
      }
    });
    
    if (Array.isArray(output) && output.length > 0) {
      return { success: true, image_url: output[0], config: config };
    } else if (typeof output === 'string') {
      return { success: true, image_url: output, config: config };
    } else {
      throw new Error('Unexpected API response');
    }
    
  } catch (error) {
    console.error(`❌ Ошибка ${config.title}:`, error.message);
    return { success: false, error: error.message, config: config };
  }
}

async function createTwoFormats() {
  console.log('🎯 ОДИН ПРОМПТ - ДВА РАЗМЕРА\n');
  
  // Читаем фото
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH);
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH);
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`;
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`;
  
  // Создаем директорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'two-formats', `two_formats_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Генерируем
  const results = [];
  for (const config of formats) {
    const result = await generateIcon(config, photo1Base64, photo2Base64);
    
    if (result.success) {
      const response = await axios.get(result.image_url, { responseType: 'arraybuffer' });
      const fileName = `${config.title.toLowerCase()}_${config.aspect_ratio.replace(':', 'x')}.jpg`;
      const filePath = path.join(outputDir, fileName);
      await fs.writeFile(filePath, Buffer.from(response.data));
      
      result.local_path = filePath;
      result.file_size = Math.round(response.data.length / 1024);
      console.log(`✅ ${config.title}: ${fileName} (${result.file_size}KB)`);
    }
    
    results.push(result);
  }
  
  // HTML с ФИКСИРОВАННОЙ версткой
  const html = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Два Формата - Один Промпт</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background: #000000;
            color: #ffffff;
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
        }
        .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 40px;
            align-items: start;
        }
        .card {
            background: #111;
            border-radius: 15px;
            padding: 20px;
            border: 2px solid #333;
        }
        .image-container {
            position: relative;
            margin-bottom: 20px;
        }
        .portrait-img {
            width: 100%;
            max-height: 600px;
            object-fit: contain;
            border-radius: 10px;
        }
        .landscape-img {
            width: 100%;
            max-height: 400px;
            object-fit: contain;
            border-radius: 10px;
        }
        .title {
            font-size: 1.5em;
            font-weight: bold;
            color: #FFD700;
            margin-bottom: 15px;
        }
        .badge {
            display: inline-block;
            background: #333;
            padding: 5px 10px;
            border-radius: 10px;
            margin: 5px;
            font-size: 0.9em;
        }
        .info {
            background: #222;
            padding: 15px;
            border-radius: 10px;
            margin-top: 15px;
            font-family: monospace;
            font-size: 0.9em;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎯 ОДИН ПРОМПТ - ДВА РАЗМЕРА</h1>
            <p>Один и тот же промпт в двух разных форматах</p>
        </div>
        
        <div class="grid">
            ${results.map(result => {
              if (result.success) {
                const isPortrait = result.config.aspect_ratio === '9:16';
                const imgClass = isPortrait ? 'portrait-img' : 'landscape-img';
                
                return `
                    <div class="card">
                        <div class="title">${result.config.title}</div>
                        <div class="image-container">
                            <img src="${path.basename(result.local_path)}" class="${imgClass}" alt="${result.config.title}">
                        </div>
                        <div class="badge">${result.config.aspect_ratio}</div>
                        <div class="badge">${result.config.width}x${result.config.height}</div>
                        <div class="badge">${result.file_size}KB</div>
                        <div class="info">
                            📐 Формат: ${result.config.aspect_ratio}<br>
                            📏 Размер: ${result.config.width}x${result.config.height}<br>
                            💾 Файл: ${result.file_size}KB<br>
                            🎨 Промпт: Тот же самый базовый промпт
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="card">
                        <div class="title">❌ ${result.config.title}</div>
                        <div style="color: #ff6b6b;">Ошибка: ${result.error}</div>
                    </div>
                `;
              }
            }).join('')}
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'preview.html');
  await fs.writeFile(htmlPath, html);
  
  console.log(`\n🌐 Превью: ${htmlPath}`);
  
  // Открываем
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, () => {
    console.log('✅ Открыто в браузере!');
  });
}

createTwoFormats().catch(console.error);
