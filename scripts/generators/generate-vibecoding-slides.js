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
const SLIDES_TO_GENERATE = 5; // Количество слайдов для генерации (от 1 до 5)

// Создаем директорию для вывода
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Слайды презентации VIBECODING
const SLIDES = [
  {
    title: "1. Титульный слайд - VIBECODING",
    prompts: [
      "Large bold text 'VIBECODING' in golden letters at top center, divine programming temple below with glowing code flowing like golden rivers from heaven to earth, a programmer meditating in lotus position surrounded by holographic AI interfaces, biblical creation scene merged with futuristic technology, ethereal blue and gold lighting, sacred geometry patterns forming code structures, photorealistic religious art style, cinematic 16:9",
      "Text 'VIBECODING - Speaking Code Into Existence' in golden letters at top, programmer meditating surrounded by digital light and AI symbols below, in a sacred glowing temple of code, combining ancient biblical art with advanced futuristic interfaces, cinematic 16:9",
      "Bold title 'VIBECODING' in golden text overlay, biblical scene of world creation with simultaneous birth of code and universe below, golden radiant light illuminating a programmer figure, sacred and futuristic blending, photorealistic, 16:9 aspect ratio"
    ]
  },
  {
    title: "2. В начале было Слово",
    prompts: [
      "Text header 'IN THE BEGINNING WAS THE WORD' in golden letters at top, ancient biblical scroll transforming into a modern code editor below, divine glowing light turning sacred text into programming syntax, god's hand typing 'Let there be light' command in a cosmic IDE, golden letters floating in space forming the universe, merging religious iconography with programming interfaces, majestic 16:9",
      "Bold text 'THE WORD BECOMES CODE' in golden overlay, God's hand inscribing 'Let there be light' in golden script below, surrounded by cosmic energy and stars, merging the divine creation with digital code, photorealistic biblical and futuristic style, 16:9",
      "Title 'DIVINE SYNTAX' in golden text, fusion of religious iconography and programming interfaces in a scene of creation below, glowing scrolls and coding symbols intertwined, celestial beams of light, cinematic 16:9"
    ]
  },
  {
    title: "3. Что такое VIBECODING",
    prompts: [
      "Text 'WHAT IS VIBECODING?' in golden letters at top, programmer speaking glowing words that transform into floating code structures in the air below, natural language flowing like a river becoming elegant algorithms, an AI assistant as an angelic figure translating human intentions into digital reality, no keyboards, only voice and light, mystical programming environment, photorealistic, 16:9",
      "Bold header 'SPEAKING CODE INTO EXISTENCE' in gold, flowing river of natural language turning into algorithms in midair below, programmer using voice to command digital manifestations, AI angel aiding creation, mystic ambient lighting, cinematic 16:9",
      "Title 'THE FUTURE OF PROGRAMMING' in golden overlay, futuristic scene with no keyboards below, only spoken words and luminous light creating complex code, ethereal atmosphere showing the mystic of programming intention, photorealistic, widescreen"
    ]
  },
  {
    title: "4. Проблема традиционного программирования",
    prompts: [
      "Text 'THE PROBLEM WITH TRADITIONAL CODING' in red letters at top, exhausted programmer chained to a keyboard below, surrounded by mountains of documentation and red error lights, dark office atmosphere contrasting with creative ideas trapped in thought bubbles and messy spaghetti code on screens, dramatic lighting, old way of coding, 16:9",
      "Bold header 'MANUAL CODING LIMITATIONS' in red overlay, frustrated coder struggling with endless debugging below, chaotic screens full of errors, candles of inspiration dimmed by darkness of complexity, symbolic shackles of old coding, cinematic 16:9",
      "Title 'THE OLD WAY' in red text, dark room with a coder overwhelmed by paperwork and error messages below, visual contrast between the trapped creative mind and broken code, heavy shadows and red warning lights, cinematic composition"
    ]
  },
  {
    title: "5. Решение - Divine Model",
    prompts: [
      "Text 'THE SOLUTION: DIVINE MODEL' in golden letters at top, radiant programmer in a meditative pose with AI assistant manifesting as a luminous angelic being below, spoken words transforming into beautiful applications instantly, divine light connecting human intention with digital creation, no manual coding, heavenly programming environment, golden ratio composition, 16:9",
      "Bold header 'AI-POWERED CREATION' in gold overlay, light-filled scene of programmer and glowing AI angel collaborating in sacred digital space below, words becoming apps through divine energy, no keyboards or manual input, photorealistic, cinematic 16:9",
      "Title 'VIBECODING REVOLUTION' in golden text, divine light connecting human intention and digital creation below, programmer's words turning into software instantly, AI angel assisting in transcendental programming, ethereal sacred space, 16:9 aspect ratio"
    ]
  }
];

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
                    <div class="stat-number">5</div>
                    <div class="stat-label">Epic Slides</div>
                </div>
                <div class="stat-item">
                    <div class="stat-number">15</div>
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
                    <div class="scene-number">${sceneIndex}</div>
                    <div class="scene-title">${firstResult.sceneName}</div>
                </div>
                
                <div class="variants-grid">
                    ${sceneResults.map(result => `
                        <div class="variant-card">
                            <div class="variant-header">
                                <div class="variant-badge">Variant ${result.variantIndex}</div>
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
  
  // Создаем результаты в формате как в biblical-creation-epic
  SLIDES.forEach((slide, slideIndex) => {
    slide.prompts.forEach((prompt, variantIndex) => {
      results.push({
        sceneIndex: slideIndex + 1,
        variantIndex: variantIndex + 1,
        sceneName: slide.title,
        fileName: `slide_${slideIndex + 1}_variant_${variantIndex + 1}.png`,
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
  console.log(`🚀 Generating ${SLIDES_TO_GENERATE} slides for VIBECODING presentation...`);
  console.log('🎨 Using 999-icon.jpg as reference for all images');
  
  // Генерируем заданное количество слайдов
  const limitedSlides = SLIDES.slice(0, SLIDES_TO_GENERATE);
  
  for (const [slideIndex, slide] of limitedSlides.entries()) {
    console.log(`\nGenerating images for ${slide.title}...`);
    
    for (const [variantIndex, prompt] of slide.prompts.entries()) {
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
        const filename = `slide_${slideIndex + 1}_variant_${variantIndex + 1}.png`;
        const filePath = path.join(OUTPUT_DIR, filename);
        fs.writeFileSync(filePath, response.data);
        
        console.log(`  ✅ Saved: ${filename}`);
        
      } catch (error) {
        console.error(`  ❌ Error generating variant ${variantIndex + 1}:`, error.message);
      }
    }
  }
  
  console.log(`\n✨ Generation complete! ${limitedSlides.length * 3} images created.`);
  console.log(`💾 Images saved to: ${path.resolve(OUTPUT_DIR)}`);
  console.log('🎯 All images use 999-icon.jpg reference for consistent style');
}

main().catch(console.error);
