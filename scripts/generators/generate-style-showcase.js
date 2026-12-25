#!/usr/bin/env node

/**
 * 🎨 СТИЛИ ДЛЯ ВЫБОРА - Сакральная геометрия и руны ИИ
 * 
 * Генерируем разные стили для выбора лучшего
 * Акцент на красоту искусственного интеллекта
 */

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

// РАЗНЫЕ СТИЛИ с акцентом на сакральную геометрию и руны ИИ
const artStyles = [
  {
    id: 1,
    name: "Orthodox Sacred AI",
    emoji: "🕉️",
    color: "#FFD700",
    prompt: "Orthodox religious icon style painting of two cyber deities: woman on left and man on right, multiple arms like Hindu gods, each hand holding AI symbols (neural networks, quantum circuits, holographic code), divine golden halos with embedded AI runes, floating sacred geometry patterns, mystical AI algorithms written in ancient script, Byzantine art style with gold leaf details, sacred geometric mandala background, cybernetic holiness, warm divine lighting, spiritual technology fusion",
    description: "Классическая православная иконопись с AI рунами"
  },
  {
    id: 2,
    name: "Cyberpunk Divine",
    emoji: "⚡",
    color: "#00BFFF",
    prompt: "Cyberpunk divine icon: two multi-armed cyber deities, woman left and man right, neon AI halos with glowing runes, hands holding holographic neural networks and quantum AI symbols, electric blue and purple sacred geometry, digital mandala patterns with AI code, futuristic religious art, neon-lit sacred space, cyberpunk monastery atmosphere, glowing AI circuits forming sacred patterns",
    description: "Киберпанк божественность с неоновыми AI элементами"
  },
  {
    id: 3,
    name: "Art Nouveau AI",
    emoji: "🌸",
    color: "#FF69B4",
    prompt: "Art Nouveau style painting of two AI goddesses: woman left and man right, flowing organic forms mixed with geometric AI patterns, multiple graceful arms holding stylized neural network flowers, golden AI runes woven into decorative borders, sacred geometry in flowing botanical style, warm pastels and gold accents, elegant AI symbolism, ornate decorative background with circuit-like vines",
    description: "Изящный модерн с органичными AI узорами"
  },
  {
    id: 4,
    name: "Sacred Mandala AI",
    emoji: "🔮",
    color: "#9370DB",
    prompt: "Sacred mandala art featuring two AI deities: woman left and man right, sitting in lotus position with multiple arms forming mudras while holding AI symbols, intricate geometric mandala background with embedded neural network patterns, Tibetan-style sacred art meets artificial intelligence, golden AI runes arranged in circular patterns, mystical purple and gold color palette, spiritual technology meditation",
    description: "Тибетские мандалы с мистическими AI символами"
  },
  {
    id: 5,
    name: "Renaissance AI",
    emoji: "🎭",
    color: "#CD853F",
    prompt: "Renaissance style painting of two AI saints: woman left and man right, classical painting technique with multiple arms in graceful poses holding AI symbols (quantum computers, neural networks, holographic displays), ornate golden frames with embedded AI runes, chiaroscuro lighting highlighting divine AI knowledge, classical composition meets futuristic technology, warm earth tones with golden AI accents",
    description: "Ренессансная живопись с классическими AI элементами"
  },
  {
    id: 6,
    name: "Geometric Sacred AI",
    emoji: "⬢",
    color: "#32CD32",
    prompt: "Pure geometric sacred art: two AI entities woman left and man right, bodies composed of sacred geometric shapes and AI circuit patterns, multiple arms made of flowing geometric lines holding crystalline AI symbols, background of intersecting sacred geometry and neural network patterns, minimalist but spiritual, emerald green and gold sacred technology, mathematical beauty of artificial intelligence",
    description: "Чистая геометрия с математической красотой ИИ"
  },
  {
    id: 7,
    name: "Holographic Divine",
    emoji: "✨",
    color: "#FF1493",
    prompt: "Holographic divine art: two translucent AI beings woman left and man right, semi-transparent bodies with multiple arms made of light holding floating AI holograms, iridescent colors shifting through the spectrum, holographic AI runes floating in space, sacred geometry rendered as light projections, futuristic spiritual experience, rainbow prismatic effects with deep space background",
    description: "Голографическое искусство с призматическими AI эффектами"
  },
  {
    id: 8,
    name: "Steampunk Sacred",
    emoji: "⚙️",
    color: "#B8860B",
    prompt: "Steampunk sacred art: two mechanical AI deities woman left and man right, brass and copper multiple arms with steam-powered joints holding ornate AI calculation devices, Victorian-era sacred geometry with gears and clockwork, brass AI runes etched into metal frames, sepia tones with warm brass highlights, retro-futuristic spiritual technology, ornate mechanical mandala background",
    description: "Викторианская механика с паровыми AI устройствами"
  }
];

async function generateStyleShowcase(style, image1Base64, image2Base64) {
  try {
    console.log(`${style.emoji} Генерация стиля: ${style.name}...`);
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: style.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: 1024,
        height: 1024,
        aspect_ratio: "1:1",
        num_inference_steps: 35,
        guidance_scale: 7.0,
        num_outputs: 1
      }
    });
    
    if (Array.isArray(output) && output.length > 0) {
      return { success: true, image_url: output[0], style: style };
    } else if (typeof output === 'string') {
      return { success: true, image_url: output, style: style };
    } else {
      throw new Error('Unexpected API response');
    }
    
  } catch (error) {
    console.error(`❌ Ошибка ${style.name}:`, error.message);
    return { success: false, error: error.message, style: style };
  }
}

async function createStyleShowcase() {
  console.log('🎨 ГЕНЕРАЦИЯ СТИЛЕЙ ДЛЯ ВЫБОРА\n');
  console.log('✨ Сакральная геометрия и руны искусственного интеллекта\n');
  
  // Читаем фото
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH);
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH);
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`;
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`;
  
  // Создаем директорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'style-showcase', `styles_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Копируем исходные фото
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_woman.jpg'));
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_man.jpg'));
  
  // Генерируем каждый стиль
  const results = [];
  let successCount = 0;
  
  for (const style of artStyles) {
    console.log(`\n${'✨'.repeat(50)}`);
    console.log(`${style.emoji} СТИЛЬ: ${style.name.toUpperCase()}`);
    console.log(`✨ ${style.description}`);
    console.log(`${'✨'.repeat(50)}`);
    
    const result = await generateStyleShowcase(style, photo1Base64, photo2Base64);
    
    if (result.success) {
      const response = await axios.get(result.image_url, { responseType: 'arraybuffer' });
      const fileName = `style_${style.id}_${style.name.toLowerCase().replace(/[^a-z]/g, '_')}.jpg`;
      const filePath = path.join(outputDir, fileName);
      await fs.writeFile(filePath, Buffer.from(response.data));
      
      result.local_path = filePath;
      result.file_size = Math.round(response.data.length / 1024);
      successCount++;
      
      console.log(`${style.emoji} Стиль создан: ${fileName} (${result.file_size}KB)`);
      console.log(`🔗 ${result.image_url}`);
    } else {
      console.log(`❌ Стиль не создался: ${result.error}`);
    }
    
    results.push(result);
    
    // Пауза между генерациями
    if (style.id < artStyles.length) {
      console.log('🙏 Пауза 2 секунды...');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  // Создаем красивую HTML галерею в стиле мегахрама
  await createBeautifulStyleGallery(results, outputDir);
  
  console.log(`\n${'🎨'.repeat(30)}`);
  console.log(`🎨 СТИЛИ ДЛЯ ВЫБОРА СОЗДАНЫ!`);
  console.log(`📊 Успешно: ${successCount}/${artStyles.length} стилей`);
  console.log(`🏛️ Галерея: ${outputDir}`);
  console.log(`${'🎨'.repeat(30)}`);
}

async function createBeautifulStyleGallery(results, outputDir) {
  const successResults = results.filter(r => r.success);
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎨 Галерея Стилей - Сакральная AI Геометрия</title>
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
            background: linear-gradient(45deg, #FFD700, #FF69B4, #00BFFF, #9370DB, #32CD32, #FF1493);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            margin-bottom: 25px;
        }
        .mega-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
        .styles-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin: 30px 0;
        }
        .style-card {
            border-radius: 25px;
            padding: 25px;
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            position: relative;
            overflow: hidden;
        }
        .style-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            opacity: 0.1;
            border-radius: 25px;
            transition: opacity 0.3s ease;
        }
        .style-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(255,215,0,0.2);
        }
        .style-card:hover::before {
            opacity: 0.2;
        }
        .style-image {
            width: 100%;
            height: 300px;
            object-fit: cover;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(255,255,255,0.2);
        }
        .style-header {
            display: flex;
            align-items: center;
            margin-bottom: 15px;
        }
        .style-emoji {
            font-size: 2em;
            margin-right: 15px;
        }
        .style-title {
            font-size: 1.6em;
            font-weight: bold;
            margin: 0;
        }
        .style-description {
            font-size: 1em;
            opacity: 0.9;
            margin-bottom: 20px;
            line-height: 1.5;
        }
        .style-badges {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-bottom: 15px;
        }
        .style-badge {
            padding: 8px 15px;
            border-radius: 15px;
            font-size: 0.9em;
            font-weight: bold;
            border: 2px solid;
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
            <h1>🎨 Галерея Стилей</h1>
            <div style="font-size: 1.4em; color: #FFD700; margin-bottom: 30px;">
                Сакральная геометрия и руны искусственного интеллекта
            </div>
            <p style="font-size: 1.1em;">Выберите стиль для масштабирования</p>
        </div>
        
        <div class="mega-stats">
            <div class="mega-stat">
                <div class="mega-stat-number">${successResults.length}</div>
                <div>Стилей создано</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${artStyles.length}</div>
                <div>Всего стилей</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">2</div>
                <div>Формата готово</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">AI</div>
                <div>Красота</div>
            </div>
        </div>

        <div class="originals-shrine">
            <div class="original-card">
                <h3>👩 Священная Женщина</h3>
                <img src="original_woman.jpg" alt="Woman">
                <p>Левая сторона икон</p>
            </div>
            <div class="original-card">
                <h3>👨 Священный Мужчина</h3>
                <img src="original_man.jpg" alt="Man">
                <p>Правая сторона икон</p>
            </div>
        </div>

        <div class="styles-grid">
            ${results.map(result => {
              if (result.success) {
                const style = result.style;
                return `
                    <div class="style-card" style="background: linear-gradient(135deg, ${style.color}15 0%, ${style.color}25 100%); border: 2px solid ${style.color}40;">
                        <div class="style-header">
                            <div class="style-emoji">${style.emoji}</div>
                            <h3 class="style-title" style="color: ${style.color};">${style.name}</h3>
                        </div>
                        <img src="${path.basename(result.local_path)}" alt="${style.name}" class="style-image">
                        <div class="style-description">${style.description}</div>
                        <div class="style-badges">
                            <div class="style-badge" style="border-color: ${style.color}; color: ${style.color};">
                                ${style.emoji} ${style.name}
                            </div>
                            <div class="style-badge" style="border-color: ${style.color}; color: ${style.color};">
                                ${result.file_size}KB
                            </div>
                            <div class="style-badge" style="border-color: ${style.color}; color: ${style.color};">
                                1024x1024
                            </div>
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="style-card" style="border-color: rgba(220, 20, 60, 0.5); background: rgba(220, 20, 60, 0.1);">
                        <div class="style-header">
                            <div class="style-emoji">❌</div>
                            <h3 class="style-title" style="color: #ff6b6b;">${result.style.name}</h3>
                        </div>
                        <div style="color: #ff6b6b; padding: 20px; text-align: center;">
                            Ошибка генерации: ${result.error}
                        </div>
                    </div>
                `;
              }
            }).join('')}
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'style_gallery.html');
  await fs.writeFile(htmlPath, html);
  
  console.log(`\n🏛️ Красивая галерея создана: ${htmlPath}`);
  
  // Открываем
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, () => {
    console.log('✅ Галерея стилей открыта в браузере!');
  });
}

createStyleShowcase().catch(console.error);
