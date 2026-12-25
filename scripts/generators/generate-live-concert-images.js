#!/usr/bin/env node

/**
 * 📸 Генерация сцен живого концерта
 * 
 * Создает несколько изображений живого концерта с ярким освещением и энергичной атмосферой
 */

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

const Replicate = require('replicate');
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const PHOTO_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

// Промпт для живого концерта
const liveConcertPrompt = `This is a vibrant photograph capturing a live concert scene. Two djs play music in Afterlife. The central figure is a performer mid-air, silhouetted against a pastel mint and white sky, surrounded by intense beams of light. The background features a large, illuminated crowd, with many fans holding up their phones, capturing the moment. The stage is bathed in bright, multicolored laser lights, creating a dynamic and energetic atmosphere. The image exudes a sense of excitement and awe, with a focus on the performer's daring stunt and the collective enthusiasm of the audience.`;

const numImages = 10;

async function generateLiveConcertImage(prompt, imageBase64, imageIndex) {
  try {
    console.log(`🎸 Создание изображения концерта ${imageIndex + 1}/${numImages}: ${prompt.substring(0, 100)}...`);
    
    const output = await replicate.run("black-forest-labs/flux-kontext-max", {
      input: {
        prompt,
        input_image: imageBase64,
        width: 1280,
        height: 720,
        aspect_ratio: "16:9"
      }
    });
    
    if (Array.isArray(output) && output.length > 0) {
      return {
        success: true,
        image_url: output[0],
      };
    } else if (typeof output === 'string') {
      return {
        success: true,
        image_url: output,
      };
    } else {
      throw new Error('Unexpected API response format');
    }
  } catch (error) {
    console.error(`❌ Ошибка создания изображения концерта ${imageIndex + 1}:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

async function createLiveConcertImages() {
  console.log('🎸 Начало создания изображения живого концерта...\n');

  try {
    await fs.access(PHOTO_PATH);
    console.log(`✅ Фото диджея найдено: ${PHOTO_PATH}`);
  } catch (error) {
    console.error(`❌ Фото диджея не найдено: ${PHOTO_PATH}`);
    return;
  }

  const photoBuffer = await fs.readFile(PHOTO_PATH);
  const photoBase64 = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`;

  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'live-concert', `live_concert_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });

  console.log(`📁 Создана директория: ${outputDir}\n`);

  const results = [];
  let successCount = 0;

  for (let i = 0; i < numImages; i++) {
    const result = await generateLiveConcertImage(liveConcertPrompt, photoBase64, i);

    if (result.success && result.image_url) {
      const response = await axios.get(result.image_url, {
        responseType: 'arraybuffer',
      });

      const imageBuffer = response.data;
      const fileName = `concert_image_${i + 1}.jpg`;
      const filePath = path.join(outputDir, fileName);

      await fs.writeFile(filePath, Buffer.from(imageBuffer));

      results.push({
        id: i + 1,
        image_url: result.image_url,
        local_path: filePath,
        success: true,
      });

      successCount++;
      console.log(`✅ Изображение концерта ${i + 1} сохранено: ${fileName}`);
    } else {
      console.error(`❌ Ошибка при создании изображения концерта ${i + 1}`);
      results.push(result);
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  // Создаем HTML-превью
  await createHTMLPreview(results, outputDir);
  
  console.log(`\n🎸 Все изображения концерта созданы! Успешно: ${successCount}/${numImages}`);
  console.log(`📁 Результаты: ${outputDir}`);
  console.log(`🌐 HTML превью: ${path.join(outputDir, 'concert_preview.html')}`);
}

// Создание HTML превью
async function createHTMLPreview(results, outputDir) {
  const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎸 Live Concert Images - Afterlife</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1600px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #ff6b6b 0%, #4ecdc4 30%, #45b7d1 60%, #96ceb4 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(255, 107, 107, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #ff6b6b);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .stats {
            text-align: center;
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(255, 107, 107, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(255, 107, 107, 0.3);
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 25px;
            margin-top: 30px;
        }
        .frame-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 25px rgba(0,0,0,0.6);
            transition: all 0.3s ease;
            border: 1px solid rgba(255, 107, 107, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(255, 107, 107, 0.4);
            border-color: #ff6b6b;
        }
        .frame-image {
            width: 100%;
            height: 250px;
            object-fit: cover;
        }
        .frame-info {
            padding: 20px;
        }
        .frame-number {
            color: #ff6b6b;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .concert-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(255, 107, 107, 0.2);
            color: #ff6b6b;
            margin-bottom: 10px;
            display: inline-block;
        }
        .error-card {
            background: linear-gradient(135deg, rgba(139, 69, 19, 0.3), rgba(220, 20, 60, 0.3));
            border-color: rgba(220, 20, 60, 0.5);
        }
        .error-message {
            color: #ff6b6b;
            font-style: italic;
            padding: 12px;
            background: rgba(220, 20, 60, 0.1);
            border-radius: 6px;
            border-left: 3px solid #ff6b6b;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎸 Live Concert Images</h1>
            <div class="subtitle">Afterlife - Vibrant Concert Photography</div>
            <div class="subtitle">Dynamic Energy × Laser Lights × Crowd Euphoria</div>
        </div>
        
        <div class="stats">
            <h3>📊 Generation Statistics</h3>
            <p><strong>Total Images:</strong> ${results.length}</p>
            <p><strong>Successful:</strong> <span style="color: #4CAF50;">${results.filter(r => r.success).length}</span></p>
            <p><strong>Failed:</strong> <span style="color: #f44336;">${results.filter(r => !r.success).length}</span></p>
            <p><strong>Success Rate:</strong> ${((results.filter(r => r.success).length / results.length) * 100).toFixed(1)}%</p>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Concert Image #${result.id}" class="frame-image">
                        <div class="frame-info">
                            <span class="frame-number">#${result.id}</span>
                            <span class="frame-title">Live Concert Scene</span>
                            <div class="concert-indicator">🎸 Afterlife Concert</div>
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <span class="frame-number">#${result.id || 'Unknown'}</span>
                            <span class="frame-title">Failed Generation</span>
                            <div class="error-message">Error: ${result.error}</div>
                        </div>
                    </div>
                `;
              }
            }).join('')}
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'concert_preview.html');
  await fs.writeFile(htmlPath, html);
  
  console.log(`📝 HTML превью создан: ${htmlPath}`);
  
  // Автоматическое открытие в браузере
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...');
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте превью вручную:');
              console.log(`🌐 ${htmlPath}`);
            } else {
              console.log('✅ Превью открыто в Safari');
            }
          });
        } else {
          console.log('✅ Превью открыто в Chrome');
        }
      });
    } else {
      console.log('✅ Превью открыто в браузере!');
    }
  });
}

createLiveConcertImages().catch(console.error);
