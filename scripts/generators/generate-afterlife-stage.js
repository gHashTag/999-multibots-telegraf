#!/usr/bin/env node

/**
 * 🎵 AFTERLIFE FESTIVAL - ДИДЖЕИ НА СЦЕНЕ
 * 
 * Создает масштабные сцены фестиваля Afterlife с двумя диджеями на сцене
 * Использует multi-image подход для размещения наших диджеев на грандиозной сцене
 */

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

const Replicate = require('replicate');
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Пути к фотографиям диджеев
const DJ_PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg';
const DJ_PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

// Количество изображений для генерации
const numImages = 10;

// Мощный промпт для Afterlife с диджеями КРУПНО НА ЭКРАНАХ
const afterlifeStagePrompt = `EPIC AFTERLIFE FESTIVAL MAIN STAGE: GIGANTIC LED SCREENS DISPLAYING THE FACES OF TWO DJS IN LARGE SCALE - their faces are prominently shown on MASSIVE LED VIDEO WALLS behind the stage. The DJs themselves are visible on the stage below the screens, but the MAIN FOCUS is on their LARGE FACES displayed on the ENORMOUS LED SCREENS. CAMERA VIEW from the crowd looking up at the stage showing: HUGE LED SCREENS with DJ faces taking up most of the screen space, PROFESSIONAL STAGE LIGHTING illuminating the DJs, MASSIVE CROWD of thousands looking up at the screens, TOWERING STAGE ARCHITECTURE with GIGANTIC SPEAKER STACKS, EPIC AFTERLIFE PRODUCTION with laser beams cutting through fog, MELODIC TECHNO ATMOSPHERE with strobes and spotlights. The LED screens show the DJs clearly and prominently - this is the main visual element. WIDE ANGLE CONCERT PHOTOGRAPHY capturing the scale and power of Afterlife festival. DRAMATIC FESTIVAL LIGHTING with deep shadows and bright LED illumination. The scene captures the spiritual transcendent melodic techno experience.`;

async function generateAfterlifeStage(prompt, dj1Base64, dj2Base64, imageIndex) {
  try {
    console.log(`🎵 Генерация Afterlife сцены ${imageIndex + 1}/${numImages}...`);
    console.log('📺 Показываем диджеев КРУПНО НА ГИГАНТСКИХ LED ЭКРАНАХ!');
    
    const startTime = Date.now();
    
    // Используем Multi-Image Kontext Max для размещения ДВУХ диджеев на сцене
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: prompt,
        input_image_1: dj1Base64,
        input_image_2: dj2Base64,
        width: 1920,
        height: 1080,
        aspect_ratio: "16:9",
        num_inference_steps: 35, // Высокое качество для эпичных сцен
        guidance_scale: 7.5, // Сильное следование промпту
        num_outputs: 1
      }
    });
    
    const endTime = Date.now();
    const generationTime = Math.round((endTime - startTime) / 1000);
    
    console.log(`⏱️ Время создания сцены: ${generationTime}с`);
    console.log('🔥 Afterlife магия создана!');
    
    if (Array.isArray(output) && output.length > 0) {
      return {
        success: true,
        image_url: output[0],
        generation_time: generationTime,
      };
    } else if (typeof output === 'string') {
      return {
        success: true,
        image_url: output,
        generation_time: generationTime,
      };
    } else {
      throw new Error('Unexpected API response format');
    }
  } catch (error) {
    console.error(`❌ Ошибка создания Afterlife сцены ${imageIndex + 1}:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

async function createAfterlifeStageScenes() {
  console.log('🎵 AFTERLIFE FESTIVAL - ДИДЖЕИ КРУПНО НА ЭКРАНАХ!\n');
  console.log('📺 Показываем лица диджеев на ГИГАНТСКИХ LED экранах Afterlife');
  console.log('🎪 Масштабная melodic techno атмосфера с тысячами фанатов');
  console.log('📹 Камера с толпы - все смотрят на экраны!\n');

  // Проверяем наличие фотографий диджеев
  try {
    await fs.access(DJ_PHOTO_1_PATH);
    await fs.access(DJ_PHOTO_2_PATH);
    console.log(`✅ Диджей 1 найден: ${DJ_PHOTO_1_PATH}`);
    console.log(`✅ Диджей 2 найден: ${DJ_PHOTO_2_PATH}`);
  } catch (error) {
    console.error(`❌ Фото диджеев не найдены`);
    return;
  }

  // Читаем и конвертируем изображения диджеев в base64
  console.log('\n📖 Подготавливаем диджеев для выступления...');
  const dj1Buffer = await fs.readFile(DJ_PHOTO_1_PATH);
  const dj2Buffer = await fs.readFile(DJ_PHOTO_2_PATH);
  
  const dj1Base64 = `data:image/jpeg;base64,${dj1Buffer.toString('base64')}`;
  const dj2Base64 = `data:image/jpeg;base64,${dj2Buffer.toString('base64')}`;
  
  console.log(`✅ Диджей 1: ${Math.round(dj1Buffer.length / 1024)}KB`);
  console.log(`✅ Диджей 2: ${Math.round(dj2Buffer.length / 1024)}KB`);

  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'afterlife-stage', `afterlife_festival_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });

  console.log(`\n🎪 Создана сцена Afterlife: ${outputDir}\n`);

  // Копируем исходные фото диджеев
  await fs.copyFile(DJ_PHOTO_1_PATH, path.join(outputDir, 'original_dj1.jpg'));
  await fs.copyFile(DJ_PHOTO_2_PATH, path.join(outputDir, 'original_dj2.jpg'));
  console.log('📋 Исходные фото диджеев сохранены\n');

  const results = [];
  let successCount = 0;
  const totalStartTime = Date.now();

  for (let i = 0; i < numImages; i++) {
    console.log(`\n${'📺'.repeat(50)}`);
    console.log(`🎪 AFTERLIFE СЦЕНА [${i + 1}/${numImages}] - ДИДЖЕИ НА ГИГАНТСКИХ ЭКРАНАХ`);
    console.log(`📺 Показываем диджеев КРУПНО на LED video walls`);
    console.log(`${'📺'.repeat(50)}`);

    const result = await generateAfterlifeStage(
      afterlifeStagePrompt,
      dj1Base64,
      dj2Base64,
      i
    );

    if (result.success && result.image_url) {
      // Скачиваем эпичное изображение
      console.log('📥 Скачиваем Afterlife эпик...');
      const response = await axios.get(result.image_url, {
        responseType: 'arraybuffer',
      });

      const imageBuffer = response.data;
      const fileName = `afterlife_stage_${(i + 1).toString().padStart(2, '0')}.jpg`;
      const filePath = path.join(outputDir, fileName);

      await fs.writeFile(filePath, Buffer.from(imageBuffer));

      result.id = i + 1;
      result.local_path = filePath;
      result.file_size = Math.round(imageBuffer.length / 1024);

      results.push(result);
      successCount++;

      console.log(`🎪 Afterlife сцена создана: ${fileName}`);
      console.log(`📊 Размер эпика: ${result.file_size}KB`);
      console.log(`🔗 Ссылка: ${result.image_url}`);

      // Пауза между созданием сцен
      if (i < numImages - 1) {
        console.log('🎵 Мелодичная пауза 2 секунды...');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } else {
      console.log(`❌ Afterlife сцена не создалась: ${result.error}`);
      result.id = i + 1;
      results.push(result);
    }
  }

  const totalEndTime = Date.now();
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000);

  // Создаем HTML галерею Afterlife
  await createAfterlifeHTML(results, outputDir, totalTime);

  // Выводим итоговую статистику фестиваля
  console.log(`\n${'🎵'.repeat(30)}`);
  console.log(`🎪 AFTERLIFE FESTIVAL СЦЕНЫ СОЗДАНЫ!`);
  console.log(`📊 Эпичных сцен создано: ${successCount}/${numImages}`);
  console.log(`⏱️ Время фестиваля: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`);
  console.log(`🎪 Результаты: ${outputDir}`);
  console.log(`🌐 Afterlife галерея: ${path.join(outputDir, 'afterlife_gallery.html')}`);
  console.log(`${'🎵'.repeat(30)}`);

  return results;
}

// Создание HTML галереи Afterlife
async function createAfterlifeHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success);
  const avgTime = successResults.length > 0 ? 
    Math.round(successResults.reduce((sum, r) => sum + r.generation_time, 0) / successResults.length) : 0;

  const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎵 Afterlife Festival - Epic Stage Scenes</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #000000 0%, #1a0033 30%, #330066 60%, #000000 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .festival-container {
            max-width: 1800px;
            margin: 0 auto;
        }
        .main-stage {
            text-align: center;
            margin-bottom: 50px;
            background: linear-gradient(135deg, rgba(153, 50, 204, 0.2) 0%, rgba(255, 20, 147, 0.2) 50%, rgba(138, 43, 226, 0.2) 100%);
            padding: 60px;
            border-radius: 30px;
            border: 3px solid rgba(153, 50, 204, 0.5);
            box-shadow: 0 0 60px rgba(153, 50, 204, 0.4);
        }
        .main-stage h1 {
            margin: 0;
            font-size: 4.5em;
            background: linear-gradient(45deg, #9932CC, #FF1493, #8A2BE2, #9400D3, #4B0082);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            margin-bottom: 25px;
        }
        .festival-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 25px;
            margin-bottom: 50px;
        }
        .festival-stat {
            background: rgba(153, 50, 204, 0.15);
            padding: 30px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(153, 50, 204, 0.4);
            box-shadow: 0 5px 20px rgba(153, 50, 204, 0.2);
        }
        .festival-stat-number {
            font-size: 3em;
            font-weight: bold;
            color: #9932CC;
            text-shadow: 0 0 15px rgba(153, 50, 204, 0.8);
        }
        .djs-showcase {
            display: flex;
            gap: 30px;
            margin-bottom: 50px;
            justify-content: center;
        }
        .dj-card {
            background: rgba(255, 255, 255, 0.1);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(153, 50, 204, 0.4);
        }
        .dj-card img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 15px;
            object-fit: cover;
            border: 3px solid rgba(153, 50, 204, 0.6);
        }
        .scenes-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(450px, 1fr));
            gap: 30px;
            margin: 30px 0;
        }
        .scene-card {
            background: linear-gradient(135deg, rgba(153, 50, 204, 0.1) 0%, rgba(138, 43, 226, 0.1) 100%);
            border-radius: 25px;
            padding: 25px;
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            border: 2px solid rgba(153, 50, 204, 0.3);
        }
        .scene-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(153, 50, 204, 0.3);
            border-color: rgba(153, 50, 204, 0.7);
        }
        .scene-image {
            width: 100%;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(255,255,255,0.2);
        }
        .scene-title {
            font-size: 1.4em;
            font-weight: bold;
            margin-bottom: 15px;
            text-align: center;
            color: #9932CC;
        }
        .scene-details {
            background: rgba(0,0,0,0.5);
            padding: 15px;
            border-radius: 15px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
            border-left: 4px solid #9932CC;
        }
        .afterlife-badge {
            display: inline-block;
            padding: 6px 12px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: bold;
            margin: 5px 3px 0 0;
            background: rgba(153, 50, 204, 0.3);
            border: 1px solid rgba(153, 50, 204, 0.5);
            color: #9932CC;
        }
    </style>
</head>
<body>
    <div class="festival-container">
        <div class="main-stage">
            <h1>🎵 AFTERLIFE FESTIVAL</h1>
            <div style="font-size: 1.4em; color: #9932CC; margin-bottom: 30px;">
                Epic Melodic Techno Festival Stage Scenes
            </div>
            <p style="font-size: 1.1em;">Massive stage production with our DJs performing live</p>
        </div>
        
        <div class="festival-stats">
            <div class="festival-stat">
                <div class="festival-stat-number">${results.filter(r => r.success).length}</div>
                <div>Epic Scenes</div>
            </div>
            <div class="festival-stat">
                <div class="festival-stat-number">${avgTime}s</div>
                <div>Avg Generation</div>
            </div>
            <div class="festival-stat">
                <div class="festival-stat-number">${Math.round(totalTime / 60)}m</div>
                <div>Total Time</div>
            </div>
            <div class="festival-stat">
                <div class="festival-stat-number">2</div>
                <div>DJs on Stage</div>
            </div>
        </div>

        <div class="djs-showcase">
            <div class="dj-card">
                <h3>🎧 DJ #1</h3>
                <img src="original_dj1.jpg" alt="DJ 1">
                <p>Main Stage Left</p>
            </div>
            <div class="dj-card">
                <h3>🎧 DJ #2</h3>
                <img src="original_dj2.jpg" alt="DJ 2">
                <p>Main Stage Right</p>
            </div>
        </div>

        <div class="scenes-grid">
            ${results.map(result => {
              if (result.success) {
                let speedBadge = '';
                if (result.generation_time <= 20) speedBadge = '<span class="afterlife-badge">⚡ Fast</span>';
                else if (result.generation_time <= 35) speedBadge = '<span class="afterlife-badge">🕐 Medium</span>';
                else speedBadge = '<span class="afterlife-badge">🧘 Slow</span>';
                
                return `
                    <div class="scene-card">
                        <div class="scene-title">🎪 Afterlife Scene #${result.id}</div>
                        <img src="${path.basename(result.local_path)}" alt="Afterlife Scene #${result.id}" class="scene-image">
                        ${speedBadge}
                        <span class="afterlife-badge">${result.generation_time}s</span>
                        <span class="afterlife-badge">${result.file_size}KB</span>
                        <div class="scene-details">
🎵 Event: Afterlife Melodic Techno Festival
🎭 Stage: Main Stage with massive LED screens
👥 DJs: Two performers live on stage
🎪 Scale: Thousands of dancing festival-goers
📹 View: Eye-level showing epic festival power
🔊 Sound: Pulsing melodic techno beats
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="scene-card" style="border-color: rgba(220, 20, 60, 0.5);">
                        <div class="scene-title">❌ Failed Scene #${result.id}</div>
                        <div style="color: #ff6b6b; font-style: italic; padding: 12px; background: rgba(220, 20, 60, 0.1); border-radius: 6px;">
                            Error: ${result.error}
                        </div>
                    </div>
                `;
              }
            }).join('')}
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'afterlife_gallery.html');
  await fs.writeFile(htmlPath, html);
  
  console.log(`\n🎪 Afterlife галерея создана: ${htmlPath}`);
  
  // Автоматическое открытие галереи
  console.log(`\n🌐 Открываем Afterlife галерею: ${htmlPath}`);
  
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...');
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте галерею вручную:');
              console.log(`🎪 ${htmlPath}`);
            } else {
              console.log('✅ Afterlife галерея открыта в Safari');
            }
          });
        } else {
          console.log('✅ Afterlife галерея открыта в Chrome');
        }
      });
    } else {
      console.log('✅ Добро пожаловать на Afterlife festival!');
    }
  });
}

// Запуск создания Afterlife сцен
createAfterlifeStageScenes()
  .then(results => {
    const successCount = results.filter(r => r.success).length;
    if (successCount > 0) {
      console.log('\n🎉 Afterlife festival эпично завершен!');
      console.log(`🎵 Создано ${successCount} эпичных сцен`);
      console.log('🎪 Melodic techno навсегда!');
      
      setTimeout(() => {
        process.exit(0);
      }, 5000);
    } else {
      console.log('\n💥 Afterlife техно-кризис');
      process.exit(0);
    }
  })
  .catch(error => {
    console.error('💥 Afterlife краш:', error);
    process.exit(1);
  });
