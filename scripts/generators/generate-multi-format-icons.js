#!/usr/bin/env node

/**
 * 🕉️✨ МУЛЬТИ-ФОРМАТ БОЖЕСТВЕННЫЕ ИКОНЫ
 * 
 * Тестовая версия: 3 иконы в разных размерах
 * - 9:16 (портретные)
 * - 16:9 (ландшафтные) 
 * Использует невероятно красивый мега-темплейт дизайн!
 */

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

const Replicate = require('replicate');
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg';
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

// Один промпт в трех разных форматах
const basePrompt = "Orthodox religious icon style painting of two cyber deities: woman on left, man on right, multiple arms like Hindu gods, each hand holding vibe coding symbols (keyboards, code brackets, AI chips, neural networks), divine golden halos, floating Telegram cloud head with AI runes, soft pastel divine circle background, light colors, gentle tones, Byzantine art style with pastel palette, gold leaf details, sacred geometry, cybernetic holiness, warm lighting";

const testIconPrompts = [
  {
    id: 1,
    title: "Квадратная Икона",
    prompt: basePrompt + ", SQUARE COMPOSITION",
    style: "classical",
    format: "square", // 1:1
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1"
  },
  {
    id: 2,
    title: "Портретная Икона",
    prompt: basePrompt + ", PORTRAIT ORIENTATION with vertical emphasis",
    style: "classical",
    format: "portrait", // 9:16
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 3,
    title: "Ландшафтная Икона",
    prompt: basePrompt + ", LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "classical",
    format: "landscape", // 16:9
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  }
];

async function generateMultiFormatIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmoji = config.style === 'classical' ? '📿' : '⚡';
    const formatEmoji = config.format === 'portrait' ? '📱' : config.format === 'landscape' ? '🖥️' : '⬜';
    console.log(`${styleEmoji}${formatEmoji} Создаю ${config.format} икону ${config.id}: ${config.title}`);
    console.log(`🎨 Стиль: ${config.style === 'classical' ? 'Классическая пастельная' : 'Неон-божественная'}`);
    console.log(`📐 Формат: ${config.aspect_ratio} (${config.width}x${config.height})`);
    
    const startTime = Date.now();
    
    // Используем Multi-Image Kontext Max для разных форматов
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
    
    const endTime = Date.now();
    const generationTime = Math.round((endTime - startTime) / 1000);
    
    console.log(`⏱️ Время создания: ${generationTime}с`);
    console.log('✨ Мульти-формат икона освящена!');
    
    if (Array.isArray(output) && output.length > 0) {
      return { 
        success: true, 
        image_url: output[0],
        generation_time: generationTime,
        config: config
      };
    } else if (typeof output === 'string') {
      return { 
        success: true, 
        image_url: output,
        generation_time: generationTime,
        config: config
      };
    } else {
      throw new Error('Неожиданный формат ответа от API');
    }
    
  } catch (error) {
    console.error(`❌ Ошибка создания мульти-формат иконы ${config.id}:`, error.message);
    return {
      success: false,
      error: error.message,
      config: config
    };
  }
}

async function createMultiFormatIcons() {
  console.log('🕉️✨ Создаём МУЛЬТИ-ФОРМАТ божественные иконы...\n');
  console.log('⬜ Квадратные (1:1) + 📱 Портретные (9:16) + 🖥️ Ландшафтные (16:9)');
  console.log('🎭 Один промпт в трех разных форматах\n');
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH);
    await fs.access(PHOTO_2_PATH);
    console.log(`✅ Богиня найдена: ${PHOTO_1_PATH}`);
    console.log(`✅ Бог найден: ${PHOTO_2_PATH}`);
  } catch (error) {
    console.error(`❌ Божественные образы не найдены:`, error.message);
    return;
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем священные образы...');
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH);
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH);
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`;
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`;
  
  console.log(`✅ Богиня: ${Math.round(photo1Buffer.length / 1024)}KB`);
  console.log(`✅ Бог: ${Math.round(photo2Buffer.length / 1024)}KB`);
  
  // Создаем священную директорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'multi-format-icons', `multi_format_test_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  console.log(`\n🏛️ Создан мульти-формат храм: ${outputDir}\n`);
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_goddess.jpg'));
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_god.jpg'));
  console.log('📋 Божественные образы сохранены\n');
  
  // Создаём каждую икону
  const results = [];
  let successCount = 0;
  const totalStartTime = Date.now();
  
  for (let i = 0; i < testIconPrompts.length; i++) {
    const config = testIconPrompts[i];
    const styleSymbol = config.style === 'classical' ? '📿🌟' : '⚡🔮';
    const formatSymbol = config.format === 'portrait' ? '📱' : '🖥️';
    const styleText = config.style === 'classical' ? 'КЛАССИЧЕСКАЯ ПАСТЕЛЬНАЯ' : 'НЕОН-БОЖЕСТВЕННАЯ';
    const formatText = config.format === 'portrait' ? 'ПОРТРЕТНАЯ' : 'ЛАНДШАФТНАЯ';
    
    console.log(`\n${'✨'.repeat(70)}`);
    console.log(`${styleSymbol}${formatSymbol} ИКОНА [${i + 1}/3] - ${styleText} ${formatText}`);
    console.log(`✨ ${config.title.toUpperCase()}`);
    console.log(`📐 Размер: ${config.aspect_ratio} (${config.width}x${config.height})`);
    console.log(`${'✨'.repeat(70)}`);
    
    try {
      const result = await generateMultiFormatIcon(
        config,
        photo1Base64,
        photo2Base64
      );
      
      if (result.success && result.image_url) {
        // Скачиваем священное изображение
        console.log('📥 Скачиваем мульти-формат икону...');
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        });
        
        const imageBuffer = response.data;
        
        const fileName = `icon_${config.id.toString().padStart(2, '0')}_${config.format}_${config.style}_${config.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`;
        const filePath = path.join(outputDir, fileName);
        
        // Сохраняем священное изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer));
        
        result.local_path = filePath;
        result.file_size = Math.round(imageBuffer.length / 1024);
        
        results.push(result);
        successCount++;
        
        console.log(`🏛️ Мульти-формат икона освящена: ${fileName}`);
        console.log(`📊 Размер святыни: ${result.file_size}KB`);
        console.log(`🔗 Божественная ссылка: ${result.image_url}`);
        
        // Молитвенная пауза между созданием икон
        if (i < testIconPrompts.length - 1) {
          console.log('🙏 Молитвенная пауза 2 секунды...');
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
        
      } else {
        console.log(`❌ Икона не освятилась: ${result.error}`);
        results.push(result);
      }
    } catch (error) {
      console.log(`❌ Божественная ошибка: ${error.message}`);
      results.push({
        success: false,
        error: error.message,
        config: config
      });
    }
  }
  
  const totalEndTime = Date.now();
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000);
  
  // Создаем мульти-формат мегахрам HTML
  await createMultiFormatMegaTempleHTML(results, outputDir, totalTime);
  
  // Выводим итоговую священную статистику
  const classicalSuccess = results.filter(r => r.success && r.config.style === 'classical').length;
  const neonSuccess = results.filter(r => r.success && r.config.style === 'neon').length;
  const portraitSuccess = results.filter(r => r.success && r.config.format === 'portrait').length;
  const landscapeSuccess = results.filter(r => r.success && r.config.format === 'landscape').length;
  const squareSuccess = results.filter(r => r.success && r.config.format === 'square').length;
  
  console.log(`\n${'🕉️'.repeat(30)}`);
  console.log(`🕉️✨ МУЛЬТИ-ФОРМАТ БОЖЕСТВЕННЫЕ ИКОНЫ СОЗДАНЫ!`);
  console.log(`📊 Всего освящено: ${successCount}/3 икон`);
  console.log(`📿 Классических: ${classicalSuccess}`);
  console.log(`⚡ Неон-божественных: ${neonSuccess}`);
  console.log(`⬜ Квадратных (1:1): ${squareSuccess}`);
  console.log(`📱 Портретных (9:16): ${portraitSuccess}`);
  console.log(`🖥️ Ландшафтных (16:9): ${landscapeSuccess}`);
  console.log(`⏱️ Время священного теста: ${totalTime} секунд`);
  console.log(`🏛️ Мульти-формат храм: ${outputDir}`);
  console.log(`🌐 Виртуальная галерея: ${path.join(outputDir, 'multi_format_mega_temple.html')}`);
  console.log(`${'🕉️'.repeat(30)}`);
  
  return results;
}

// Создание мульти-формат мегахрама HTML с невероятно красивым дизайном!
async function createMultiFormatMegaTempleHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success);
  const classicalResults = results.filter(r => r.success && r.config.style === 'classical');
  const neonResults = results.filter(r => r.success && r.config.style === 'neon');
  const portraitResults = results.filter(r => r.success && r.config.format === 'portrait');
  const landscapeResults = results.filter(r => r.success && r.config.format === 'landscape');
  const squareResults = results.filter(r => r.success && r.config.format === 'square');
  const avgTime = successResults.length > 0 ?
    Math.round(successResults.reduce((sum, r) => sum + r.generation_time, 0) / successResults.length) : 0;
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕉️✨ Мульти-Формат Мегахрам Божественных Икон</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #000000;
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .mega-temple {
            max-width: 1800px;
            margin: 0 auto;
        }
        .main-altar {
            text-align: center;
            margin-bottom: 50px;
            background: linear-gradient(135deg, rgba(255,215,0,0.15) 0%, rgba(138,43,226,0.15) 50%, rgba(0,191,255,0.15) 100%);
            padding: 60px;
            border-radius: 30px;
            border: 3px solid rgba(255,215,0,0.4);
            box-shadow: 0 0 60px rgba(255,215,0,0.3);
        }
        .main-altar h1 {
            margin: 0;
            font-size: 4.5em;
            background: linear-gradient(45deg, #FFD700, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4, #00BFFF);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            margin-bottom: 25px;
        }
        .mega-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 25px;
            margin-bottom: 50px;
        }
        .mega-stat {
            background: rgba(255,215,0,0.1);
            padding: 30px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
            box-shadow: 0 5px 20px rgba(255,215,0,0.15);
        }
        .mega-stat-number {
            font-size: 3em;
            font-weight: bold;
            color: #FFD700;
            text-shadow: 0 0 15px rgba(255,215,0,0.6);
        }
        .format-showcase {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 30px;
            margin-bottom: 50px;
        }
        .format-demo {
            background: rgba(255,255,255,0.05);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
        }
        .format-demo h3 {
            color: #FFD700;
            margin: 15px 0 5px 0;
        }
        .portrait-demo {
            border: 2px solid rgba(255,20,147,0.4);
        }
        .landscape-demo {
            border: 2px solid rgba(0,191,255,0.4);
        }
        .masonry-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 30px;
            margin: 30px 0;
            align-items: start;
        }
        .icon-card {
            border-radius: 25px;
            padding: 25px;
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .classical-card {
            background: linear-gradient(135deg, rgba(255,215,0,0.1) 0%, rgba(255,182,193,0.1) 100%);
            border: 2px solid rgba(255,215,0,0.3);
        }
        .neon-card {
            background: linear-gradient(135deg, rgba(0,191,255,0.1) 0%, rgba(138,43,226,0.1) 100%);
            border: 2px solid rgba(0,191,255,0.3);
        }
        .icon-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(255,215,0,0.2);
        }
        .classical-card:hover { border-color: rgba(255,215,0,0.6); }
        .neon-card:hover { border-color: rgba(0,191,255,0.6); }
        .icon-image {
            width: 100%;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(255,255,255,0.2);
        }
        .portrait-image {
            max-height: 400px;
            object-fit: cover;
        }
        .landscape-image {
            max-height: 250px;
            object-fit: cover;
        }
        .icon-title {
            font-size: 1.4em;
            font-weight: bold;
            margin-bottom: 15px;
            text-align: center;
        }
        .classical-title { color: #FFD700; }
        .neon-title { color: #00BFFF; }
        .icon-details {
            background: rgba(0,0,0,0.4);
            padding: 15px;
            border-radius: 15px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
        }
        .classical-details { border-left: 4px solid #FFD700; }
        .neon-details { border-left: 4px solid #00BFFF; }
        .divine-badge {
            display: inline-block;
            padding: 6px 12px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: bold;
            margin: 5px 3px 0 0;
        }
        .classical-badge {
            background: rgba(255,215,0,0.2);
            border: 1px solid rgba(255,215,0,0.4);
            color: #FFD700;
        }
        .neon-badge {
            background: rgba(0,191,255,0.2);
            border: 1px solid rgba(0,191,255,0.4);
            color: #00BFFF;
        }
        .format-badge {
            padding: 8px 15px;
            border-radius: 20px;
            font-weight: bold;
            margin: 10px 0;
            display: inline-block;
        }
        .portrait-badge {
            background: rgba(255,20,147,0.2);
            border: 2px solid rgba(255,20,147,0.4);
            color: #FF1493;
        }
        .landscape-badge {
            background: rgba(0,191,255,0.2);
            border: 2px solid rgba(0,191,255,0.4);
            color: #00BFFF;
        }
        .originals-shrine {
            display: flex;
            gap: 30px;
            margin-bottom: 50px;
            justify-content: center;
        }
        .original-card {
            background: rgba(255,255,255,0.05);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
        }
        .original-card img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 15px;
            object-fit: cover;
            border: 3px solid rgba(255,215,0,0.5);
        }
        .original-card h3 {
            color: #FFD700;
            margin: 15px 0 5px 0;
        }
    </style>
</head>
<body>
    <div class="mega-temple">
        <div class="main-altar">
            <h1>🕉️✨ Мульти-Формат Мегахрам</h1>
            <div style="font-size: 1.4em; color: #FFD700; margin-bottom: 30px;">
                Один промпт - три разных формата
            </div>
            <p style="font-size: 1.1em;">⬜ Квадратные (1:1) + 📱 Портретные (9:16) + 🖥️ Ландшафтные (16:9)</p>
        </div>
        
        <div class="mega-stats">
            <div class="mega-stat">
                <div class="mega-stat-number">${results.filter(r => r.success).length}</div>
                <div>Освящённых икон</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${classicalResults.length}</div>
                <div>Классических</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${neonResults.length}</div>
                <div>Неон-божественных</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${squareResults.length}</div>
                <div>Квадратных</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${portraitResults.length}</div>
                <div>Портретных</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${landscapeResults.length}</div>
                <div>Ландшафтных</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${avgTime}с</div>
                <div>Среднее время</div>
            </div>
        </div>

        <div class="format-showcase">
            <div class="format-demo">
                <h3>⬜ Квадратный формат</h3>
                <div style="color: #FFD700;">1:1 - Квадратная композиция</div>
                <div style="font-size: 0.9em; margin-top: 10px;">Идеально для Instagram постов и аватаров</div>
            </div>
            <div class="format-demo portrait-demo">
                <h3>📱 Портретный формат</h3>
                <div style="color: #FF1493;">9:16 - Вертикальная ориентация</div>
                <div style="font-size: 0.9em; margin-top: 10px;">Идеально для мобильных экранов и Instagram Stories</div>
            </div>
            <div class="format-demo landscape-demo">
                <h3>🖥️ Ландшафтный формат</h3>
                <div style="color: #00BFFF;">16:9 - Горизонтальная ориентация</div>
                <div style="font-size: 0.9em; margin-top: 10px;">Идеально для десктопов и YouTube превью</div>
            </div>
        </div>

        <div class="originals-shrine">
            <div class="original-card">
                <h3>👩 Божественная Богиня</h3>
                <img src="original_goddess.jpg" alt="Goddess">
                <p>Левая сторона икон</p>
            </div>
            <div class="original-card">
                <h3>👨 Священный Бог</h3>
                <img src="original_god.jpg" alt="God">
                <p>Правая сторона икон</p>
            </div>
        </div>

        <div class="masonry-grid">
            ${results.map(result => {
              if (result.success) {
                const config = result.config;
                let speedBadge = '';
                if (result.generation_time <= 15) speedBadge = '<span class="divine-badge classical-badge">⚡ Быстрое</span>';
                else if (result.generation_time <= 25) speedBadge = '<span class="divine-badge classical-badge">🕐 Среднее</span>';
                else speedBadge = '<span class="divine-badge classical-badge">🧘 Медленное</span>';
                
                const cardClass = config.style === 'classical' ? 'classical-card' : 'neon-card';
                const titleClass = config.style === 'classical' ? 'classical-title' : 'neon-title';
                const detailsClass = config.style === 'classical' ? 'classical-details' : 'neon-details';
                const imageClass = config.format === 'portrait' ? 'portrait-image' : config.format === 'landscape' ? 'landscape-image' : 'portrait-image';
                const formatBadgeClass = config.format === 'portrait' ? 'portrait-badge' : config.format === 'landscape' ? 'landscape-badge' : 'classical-badge';
                const formatIcon = config.format === 'portrait' ? '📱' : config.format === 'landscape' ? '🖥️' : '⬜';
                const styleIcon = config.style === 'classical' ? '📿' : '⚡';
                
                return `
                    <div class="icon-card ${cardClass}">
                        <div class="icon-title ${titleClass}">${styleIcon} ${config.title}</div>
                        <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image ${imageClass}">
                        <div class="format-badge ${formatBadgeClass}">${formatIcon} ${config.aspect_ratio}</div>
                        ${speedBadge}
                        <span class="divine-badge ${config.style === 'classical' ? 'classical-badge' : 'neon-badge'}">${result.generation_time}с</span>
                        <span class="divine-badge ${config.style === 'classical' ? 'classical-badge' : 'neon-badge'}">${result.file_size}KB</span>
                        <div class="icon-details ${detailsClass}">
🎨 Стиль: ${config.style === 'classical' ? 'Православная икона с пастельными тонами' : 'Киберпанк с неоновыми элементами'}
📛 Формат: ${config.format === 'portrait' ? 'Портретный 9:16 (768x1344)' : config.format === 'landscape' ? 'Ландшафтный 16:9 (1344x768)' : 'Квадратный 1:1 (1024x1024)'}
👥 Композиция: Женщина слева, мужчина справа
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="icon-card" style="border-color: rgba(220, 20, 60, 0.5);">
                        <div class="icon-title" style="color: #ff6b6b;">❌ Failed Icon #${result.config.id}</div>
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

  const htmlPath = path.join(outputDir, 'multi_format_mega_temple.html');
  await fs.writeFile(htmlPath, html);
  
  console.log(`\n🏛️ Мульти-формат мегахрам HTML создан: ${htmlPath}`);
  
  // Автоматическое открытие мегахрама
  console.log(`\n🌐 Открываем врата мульти-формат мегахрама: ${htmlPath}`);
  
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...');
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте мегахрам вручную:');
              console.log(`🏛️ ${htmlPath}`);
            } else {
              console.log('✅ Мульти-формат мегахрам открыт в Safari');
            }
          });
        } else {
          console.log('✅ Мульти-формат мегахрам открыт в Chrome');
        }
      });
    } else {
      console.log('✅ Врата мульти-формат мегахрама открыты!');
    }
  });
}

// Запуск создания мульти-формат божественных икон
createMultiFormatIcons()
  .then(results => {
    const successCount = results.filter(r => r.success).length;
    if (successCount > 0) {
      console.log('\n🎉 Мульти-формат священный тест завершён!');
      console.log(`🕉️ Создано ${successCount} мульти-формат икон`);
      console.log('📱🖥️ Божества благословляют все форматы!');
      
      setTimeout(() => {
        process.exit(0);
      }, 5000);
    } else {
      console.log('\n💥 Мульти-формат кризис');
      process.exit(0);
    }
  })
  .catch(error => {
    console.error('💥 Мульти-формат краш:', error);
    process.exit(1);
  });
