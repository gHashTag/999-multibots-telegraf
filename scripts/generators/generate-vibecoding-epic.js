const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Конфигурация
const REFERENCE_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/999-icon.jpg';
const OUTPUT_DIR = 'output/vibecoding-presentation';
const SCENES_TO_GENERATE = 50; // Количество сцен для генерации

// Определяем сцены VIBECODING из полной презентации
const VIBE_SCENES = [
  {
    title: "1. Титульный слайд - ВАЙБКОДИНГ",
    prompts: [
      "Divine programming temple with glowing code flowing like golden rivers from heaven to earth, programmer silhouette meditating in lotus position surrounded by holographic AI interfaces, biblical creation scene merged with futuristic technology, ethereal blue and gold lighting, sacred geometry patterns forming code structures, photorealistic religious art style, 16:9 cinematic composition",
      "Sacred coding sanctuary with programmer in meditation pose, streams of golden code descending from divine clouds, AI entities as angelic beings assisting in creation, merger of ancient wisdom and cutting-edge technology, majestic temple architecture with floating holograms, 16:9 format",
      "Celestial programming environment where divine light transforms into code, meditating developer surrounded by swirling data streams, biblical aesthetics meeting cyberpunk elements, golden ratio composition with sacred geometry, photorealistic spiritual technology fusion, horizontal 16:9"
    ]
  },
  {
    title: "2. В начале было Слово",
    prompts: [
      "Ancient biblical scroll transforming into modern code editor, divine light emanating from sacred text becoming programming syntax, God's hand typing 'Let there be light' command in cosmic IDE, golden letters floating in space forming universe, merger of religious iconography and programming interfaces, majestic creation scene, 16:9 format",
      "Divine creation moment with 'Let there be light' appearing as first line of code, ancient scroll morphing into futuristic holographic IDE, God's finger touching keyboard creating reality through programming, biblical manuscript merging with digital interfaces, 16:9 cinematic view",
      "Sacred text transforming into executable code, divine hand writing universal program, 'fiat lux' command executing in cosmic terminal, reality compiling from divine source code, merger of Torah scrolls and modern IDEs, photorealistic religious programming art, 16:9"
    ]
  },
  {
    title: "3. Что такое ВАЙБКОДИНГ?",
    prompts: [
      "Programmer speaking words that transform into glowing code structures in the air, natural language flowing like river becoming elegant algorithms, AI assistant as angelic figure translating human intentions into digital reality, no keyboards visible only voice and light, mystical programming environment, photorealistic, 16:9",
      "Voice-activated coding visualization with spoken words materializing as functioning applications, programmer surrounded by floating code that responds to intentions, AI partner manifesting as luminous being, sacred programming space without traditional tools, 16:9 format",
      "Natural language programming scene where thoughts become code, developer speaking and code writing itself in golden light, AI consciousness visible as ethereal presence, elimination of keyboards showing pure intention-based creation, mystical tech environment, 16:9"
    ]
  }
];

// Создаем директорию для вывода
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Сцены презентации VIBECODING
const SCENES = VIBE_SCENES;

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


// Функция для создания HTML галереи
function createHTMLGallery(results, outputDir) {
  const groupedResults = {};
  
results.forEach(result => {
    if (!groupedResults[result.sceneIndex]) {
      groupedResults[result.sceneIndex] = [];
    }
    groupedResults[result.sceneIndex].push(result);
  });

  const html = `
c!DOCTYPE htmle
chtml lang="ru"e
cheade
    cmeta charset="UTF-8"e
    cmeta name="viewport" content="width=device-width, initial-scale=1.0"e
    ctitlee🚀 VIBECODING Presentation - Epic Galleryc/titlee
    cstylee
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Georgia', serif;
            background-color: #000000;
            color: #fff;
            min-height: 100vh;
            overflow-x: hidden;
        }

        .container {
            max-width: 1400px;
            margin: 0 auto;
            padding: 20px;
        }

        .header {
            text-align: center;
            margin-bottom: 50px;
            padding: 60px 40px;
            background: #000;
            position: relative;
            overflow: hidden;
        }
        
        .header::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 200%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255, 215, 0, 0.1), transparent);
            animation: shimmer 3s infinite;
        }
        
        @keyframes shimmer {
            0% { left: -100%; }
            100% { left: 100%; }
        }

        .header h1 {
            font-size: 4rem;
            font-weight: 300;
            letter-spacing: 0.2rem;
            margin-bottom: 20px;
            color: #FFD700;
            text-transform: uppercase;
            position: relative;
            z-index: 1;
        }

        .header p {
            font-size: 1.1rem;
            color: #FFD700;
            opacity: 0.8;
            letter-spacing: 0.1rem;
            font-weight: 300;
            text-transform: uppercase;
            margin-bottom: 10px;
        }

        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin-top: 30px;
        }

        .stat-item {
            background: rgba(255, 223, 0, 0.2);
            padding: 15px 25px;
            border-radius: 15px;
            border: 1px solid #FFD700;
        }

        .stat-number {
            font-size: 2rem;
            font-weight: bold;
            color: #FFD700;
        }

        .stat-label {
            font-size: 0.9rem;
            color: #e0e0e0;
        }

        .scene-container {
            margin-bottom: 60px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 20px;
            padding: 30px;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .scene-header {
            display: flex;
            align-items: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid rgba(255, 215, 0, 0.3);
        }

        .scene-number {
            background: linear-gradient(45deg, #ffd700, #ffed4e);
            color: #1a1a2e;
            font-size: 1.5rem;
            font-weight: bold;
            padding: 10px 20px;
            border-radius: 50px;
            margin-right: 20px;
            min-width: 60px;
            text-align: center;
        }

        .scene-title {
            font-size: 1.8rem;
            color: #FFD700;
            text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
        }

        .variants-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 25px;
        }

        .variant-card {
            background: rgba(255, 255, 255, 0.08);
            border-radius: 15px;
            padding: 20px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }

        .variant-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(255, 215, 0, 0.2);
        }

        .variant-header {
            display: flex;
            align-items: center;
            margin-bottom: 15px;
        }

        .variant-badge {
            background: linear-gradient(45deg, #4a90e2, #357abd);
            color: white;
            padding: 5px 15px;
            border-radius: 20px;
            font-size: 0.9rem;
            font-weight: bold;
            margin-right: 10px;
        }

        .variant-image {
            width: 100%;
            height: 200px;
            object-fit: cover;
            border-radius: 10px;
            margin-bottom: 15px;
            border: 2px solid #FFD700;
        }

        .variant-prompt {
            font-size: 0.9rem;
            color: #d0d0d0;
            line-height: 1.6;
            background: rgba(0, 0, 0, 0.3);
            padding: 15px;
            border-radius: 10px;
            border-left: 4px solid #FFD700;
        }

        .footer {
            text-align: center;
            margin-top: 50px;
            padding: 30px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            backdrop-filter: blur(10px);
        }

        .footer p {
            font-size: 1.1rem;
            color: #e0e0e0;
        }

        .generation-info {
            margin-top: 20px;
            font-size: 0.9rem;
            color: #b0b0b0;
        }

        @media (max-width: 768px) {
            .header h1 {
                font-size: 2.5rem;
            }
            
            .stats {
                flex-direction: column;
                gap: 15px;
            }
            
            .variants-grid {
                grid-template-columns: 1fr;
            }
            
            .scene-header {
                flex-direction: column;
                text-align: center;
            }
            
            .scene-number {
                margin-right: 0;
                margin-bottom: 10px;
            }
        }
    c/stylee
c/heade
cbodye
    cdiv class="container"e
        cdiv class="header"e
            ch1e🚀 VIBECODING Presentationc/h1e
            cpeDivine Programming: Speaking Code Into Existencec/pe
            cpeAI-Powered Software Creation Through Natural Languagec/pe
            
            cdiv class="stats"e
                cdiv class="stat-item"e
                    cdiv class="stat-number"e${SCENES.length}c/dive
                    cdiv class="stat-label"eEpic Scenesc/dive
                c/dive
                cdiv class="stat-item"e
                    cdiv class="stat-number"e${SCENES.length * 3}c/dive
                    cdiv class="stat-label"eUnique Visualsc/dive
                c/dive
                cdiv class="stat-item"e
                    cdiv class="stat-number"e999c/dive
                    cdiv class="stat-label"eIcon Referencec/dive
                c/dive
            c/dive
        c/dive

        ${Object.keys(groupedResults).map(sceneIndex => {
          const sceneResults = groupedResults[sceneIndex];
          const firstResult = sceneResults[0];
          
          return `
            cdiv class="scene-container"e
                cdiv class="scene-header"e
                    cdiv class="scene-number"e
                        ${sceneIndex}
                    c/dive
                    cdiv class="scene-title"e
                        ${firstResult.sceneName}
                    c/dive
                c/dive
                
                cdiv class="variants-grid"e
                    ${sceneResults.map(result => `
                        cdiv class="variant-card"e
                            cdiv class="variant-header"e
                                cdiv class="variant-badge"e
                                    Variant ${result.variantIndex}
                                c/dive
                            c/dive
                            cimg src="${result.fileName}" alt="${result.sceneName} - Variant ${result.variantIndex}" class="variant-image"e
                            cdiv class="variant-prompt"e${result.prompt}c/dive
                        c/dive
                    `).join('')}
                c/dive
            c/dive
          `;
        }).join('')}

        cdiv class="footer"e
            cpe🎨 Created with FLUX Kontext Max + 999-icon.jpg Referencec/pe
            cpe🚀 VIBECODING: The Future of Programming is Speakingc/pe
            cdiv class="generation-info"e
                cpeDate: ${new Date().toLocaleDateString('en-US')}c/pe
                cpeTime: ${new Date().toLocaleTimeString('en-US')}c/pe
            c/dive
        c/dive
    c/dive
c/bodye
c/htmle
  `;

  const htmlPath = path.join(outputDir, 'vibecoding_gallery.html');
  fs.writeFileSync(htmlPath, html);
  return htmlPath;
}

// Запускаем генерацию и создание галереи
async function main() {
  console.log('📸 Загружаем референсное изображение...');
  const referenceImageBase64 = await loadImageAsBase64(REFERENCE_IMAGE);

  if (!referenceImageBase64) {
    throw new Error('Не удалось загрузить референсное изображение');
  }

  await generateImagesWithReference(referenceImageBase64);

  const results = [];
  
  SCENES.forEach((scene, sceneIndex) => {
    scene.prompts.forEach((prompt, variantIndex) => {
      results.push({
        sceneIndex: sceneIndex + 1,
        variantIndex: variantIndex + 1,
        sceneName: scene.title,
        fileName: `scene_${sceneIndex + 1}_variant_${variantIndex + 1}.png`,
        prompt: prompt
      });
    });
  });
  
  const htmlPath = createHTMLGallery(results, OUTPUT_DIR);
  console.log(`🌐 HTML Gallery created at: ${htmlPath}`);
  
  // Открываем галерею в браузере
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`);
} 

async function generateImagesWithReference(referenceImageBase64) {
  console.log(`🚀 Generating ${SCENES_TO_GENERATE} scenes for VIBECODING presentation...`);
  console.log('🎨 Using 999-icon.jpg as reference for all images');
  
  // Генерируем заданное количество сцен
  const limitedScenes = SCENES.slice(0, SCENES_TO_GENERATE);
  
  for (const [sceneIndex, scene] of limitedScenes.entries()) {
    console.log(`\nGenerating images for ${scene.title}...`);
    
    for (const [variantIndex, prompt] of scene.prompts.entries()) {
      try {
        console.log(`  Variant ${variantIndex + 1}...`);
        
        const output = await replicate.run(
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

        // Получаем URL изображения
        const imageUrl = Array.isArray(output) ? output[0] : output;
        
        // Скачиваем изображение
        const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        
        // Сохраняем файл
        const filename = `scene_${sceneIndex + 1}_variant_${variantIndex + 1}.png`;
        const filePath = path.join(OUTPUT_DIR, filename);
        fs.writeFileSync(filePath, response.data);
        
        console.log(`  ✅ Saved: ${filename}`);
        
      } catch (error) {
        console.error(`  ❌ Error generating variant ${variantIndex + 1}:`, error.message);
      }
    }
  }
  
  console.log(`\n✨ Generation complete! ${limitedScenes.length * 3} images created.`);
  console.log(`💾 Images saved to: ${path.resolve(OUTPUT_DIR)}`);
  console.log('🎯 All images use 999-icon.jpg reference for consistent style');
} 

main().catch(console.error);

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

// Функция для создания HTML галереи
function createHTMLGallery(results, outputDir) {
  const groupedResults = {};
  
  results.forEach(result => {
    if (!groupedResults[result.sceneIndex]) {
      groupedResults[result.sceneIndex] = [];
    }
    groupedResults[result.sceneIndex].push(result);
  });

  const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🚀 VIBECODING Presentation - Epic Gallery</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Georgia', serif;
            background-color: #000000;
            color: #fff;
            min-height: 100vh;
            overflow-x: hidden;
        }

        .container {
            max-width: 1400px;
            margin: 0 auto;
            padding: 20px;
        }

        .header {
            text-align: center;
            margin-bottom: 50px;
            padding: 60px 40px;
            background: #000;
            position: relative;
            overflow: hidden;
        }
        
        .header::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 200%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255, 215, 0, 0.1), transparent);
            animation: shimmer 3s infinite;
        }
        
        @keyframes shimmer {
            0% { left: -100%; }
            100% { left: 100%; }
        }

        .header h1 {
            font-size: 4rem;
            font-weight: 300;
            letter-spacing: 0.2rem;
            margin-bottom: 20px;
            color: #FFD700;
            text-transform: uppercase;
            position: relative;
            z-index: 1;
        }

        .header p {
            font-size: 1.1rem;
            color: #FFD700;
            opacity: 0.8;
            letter-spacing: 0.1rem;
            font-weight: 300;
            text-transform: uppercase;
            margin-bottom: 10px;
        }

        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin-top: 30px;
        }

        .stat-item {
            background: rgba(255, 223, 0, 0.2);
            padding: 15px 25px;
            border-radius: 15px;
            border: 1px solid #FFD700;
        }

        .stat-number {
            font-size: 2rem;
            font-weight: bold;
            color: #FFD700;
        }

        .stat-label {
            font-size: 0.9rem;
            color: #e0e0e0;
        }

        .scene-container {
            margin-bottom: 60px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 20px;
            padding: 30px;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .scene-header {
            display: flex;
            align-items: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid rgba(255, 215, 0, 0.3);
        }

        .scene-number {
            background: linear-gradient(45deg, #ffd700, #ffed4e);
            color: #1a1a2e;
            font-size: 1.5rem;
            font-weight: bold;
            padding: 10px 20px;
            border-radius: 50px;
            margin-right: 20px;
            min-width: 60px;
            text-align: center;
        }

        .scene-title {
            font-size: 1.8rem;
            color: #FFD700;
            text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
        }

        .variants-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 25px;
        }

        .variant-card {
            background: rgba(255, 255, 255, 0.08);
            border-radius: 15px;
            padding: 20px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }

        .variant-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(255, 215, 0, 0.2);
        }

        .variant-header {
            display: flex;
            align-items: center;
            margin-bottom: 15px;
        }

        .variant-badge {
            background: linear-gradient(45deg, #4a90e2, #357abd);
            color: white;
            padding: 5px 15px;
            border-radius: 20px;
            font-size: 0.9rem;
            font-weight: bold;
            margin-right: 10px;
        }

        .variant-image {
            width: 100%;
            height: 200px;
            object-fit: cover;
            border-radius: 10px;
            margin-bottom: 15px;
            border: 2px solid #FFD700;
        }

        .variant-prompt {
            font-size: 0.9rem;
            color: #d0d0d0;
            line-height: 1.6;
            background: rgba(0, 0, 0, 0.3);
            padding: 15px;
            border-radius: 10px;
            border-left: 4px solid #FFD700;
        }

        .footer {
            text-align: center;
            margin-top: 50px;
            padding: 30px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            backdrop-filter: blur(10px);
        }

        .footer p {
            font-size: 1.1rem;
            color: #e0e0e0;
        }

        .generation-info {
            margin-top: 20px;
            font-size: 0.9rem;
            color: #b0b0b0;
        }

        @media (max-width: 768px) {
            .header h1 {
                font-size: 2.5rem;
            }
            
            .stats {
                flex-direction: column;
                gap: 15px;
            }
            
            .variants-grid {
                grid-template-columns: 1fr;
            }
            
            .scene-header {
                flex-direction: column;
                text-align: center;
            }
            
            .scene-number {
                margin-right: 0;
                margin-bottom: 10px;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚀 VIBECODING Presentation</h1>
            <p>Divine Programming: Speaking Code Into Existence</p>
            <p>AI-Powered Software Creation Through Natural Language</p>
            
            <div class="stats">
                <div class="stat-item">
                    <div class="stat-number">${SCENES.length}</div>
                    <div class="stat-label">Epic Scenes</div>
                </div>
                <div class="stat-item">
                    <div class="stat-number">${SCENES.length * 3}</div>
                    <div class="stat-label">Unique Visuals</div>
                </div>
                <div class="stat-item">
                    <div class="stat-number">999</div>
                    <div class="stat-label">Icon Reference</div>
                </div>
            </div>
        </div>

        ${Object.keys(groupedResults).map(sceneIndex => {
          const sceneResults = groupedResults[sceneIndex];
          const firstResult = sceneResults[0];
          
          return `
            <div class="scene-container">
                <div class="scene-header">
                    <div class="scene-number">
                        ${sceneIndex}
                    </div>
                    <div class="scene-title">
                        ${firstResult.sceneName}
                    </div>
                </div>
                
                <div class="variants-grid">
                    ${sceneResults.map(result => `
                        <div class="variant-card">
                            <div class="variant-header">
                                <div class="variant-badge">
                                    Variant ${result.variantIndex}
                                </div>
                            </div>
                            <img src="${result.fileName}" alt="${result.sceneName} - Variant ${result.variantIndex}" class="variant-image">
                            <div class="variant-prompt">${result.prompt}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
          `;
        }).join('')}

        <div class="footer">
            <p>🎨 Created with FLUX Kontext Max + 999-icon.jpg Reference</p>
            <p>🚀 VIBECODING: The Future of Programming is Speaking</p>
            <div class="generation-info">
                <p>Date: ${new Date().toLocaleDateString('en-US')}</p>
                <p>Time: ${new Date().toLocaleTimeString('en-US')}</p>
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

// Запускаем генерацию и создание галереи
async function main() {
  console.log('📸 Загружаем референсное изображение...');
  const referenceImageBase64 = await loadImageAsBase64(REFERENCE_IMAGE);

  if (!referenceImageBase64) {
    throw new Error('Не удалось загрузить референсное изображение');
  }

  await generateImagesWithReference(referenceImageBase64);

  const results = [];
  
  SCENES.forEach((scene, sceneIndex) => {
    scene.prompts.forEach((prompt, variantIndex) => {
      results.push({
        sceneIndex: sceneIndex + 1,
        variantIndex: variantIndex + 1,
        sceneName: scene.title,
        fileName: `scene_${sceneIndex + 1}_variant_${variantIndex + 1}.png`,
        prompt: prompt
      });
    });
  });
  
  const htmlPath = createHTMLGallery(results, OUTPUT_DIR);
  console.log(`🌐 HTML Gallery created at: ${htmlPath}`);
  
  // Открываем галерею в браузере
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`);
}

async function generateImagesWithReference(referenceImageBase64) {
  console.log(`🚀 Generating ${SCENES_TO_GENERATE} scenes for VIBECODING presentation...`);
  console.log('🎨 Using 999-icon.jpg as reference for all images');
  
  // Генерируем заданное количество сцен
  const limitedScenes = SCENES.slice(0, SCENES_TO_GENERATE);
  
  for (const [sceneIndex, scene] of limitedScenes.entries()) {
    console.log(`\nGenerating images for ${scene.title}...`);
    
    for (const [variantIndex, prompt] of scene.prompts.entries()) {
      try {
        console.log(`  Variant ${variantIndex + 1}...`);
        
        const output = await replicate.run(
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

        // Получаем URL изображения
        const imageUrl = Array.isArray(output) ? output[0] : output;
        
        // Скачиваем изображение
        const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        
        // Сохраняем файл
        const filename = `scene_${sceneIndex + 1}_variant_${variantIndex + 1}.png`;
        const filePath = path.join(OUTPUT_DIR, filename);
        fs.writeFileSync(filePath, response.data);
        
        console.log(`  ✅ Saved: ${filename}`);
        
      } catch (error) {
        console.error(`  ❌ Error generating variant ${variantIndex + 1}:`, error.message);
      }
    }
  }
  
  console.log(`\n✨ Generation complete! ${limitedScenes.length * 3} images created.`);
  console.log(`💾 Images saved to: ${path.resolve(OUTPUT_DIR)}`);
  console.log('🎯 All images use 999-icon.jpg reference for consistent style');
}

main().catch(console.error);

