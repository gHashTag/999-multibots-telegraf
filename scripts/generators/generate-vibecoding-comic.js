const Replicate = require('replicate');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const axios = require('axios');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Путь к референсному изображению
const referencePhotoPath = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/vertical_02_portrait.jpg';

// История комикса: "Развенчание мифа о том, что ИИ пишет плохой код"
const comicStoryFrames = [
  {
    id: 1,
    title: "Пролог - Древние Мудрецы",
    prompt: "Divine ancient wise men from the future in flowing robes with gold leaf finish, standing in a sacred temple with glowing AI runes floating around them, holding ancient scrolls with glowing code symbols, pastel mint green and lavender color palette, gentle divine lighting, sacred geometry patterns in background, future prophets teaching about artificial intelligence, classical religious iconography with sci-fi elements, ethereal atmosphere, photorealistic religious art, 8k resolution"
  },
  {
    id: 2,
    title: "Миф рождается - Страх перед неизвестным",
    prompt: "Dark scene showing fearful programmers in shadows, whispering rumors about AI writing bad code, ancient temple setting with ominous lighting, broken code fragments floating in dark air, worried developers looking at screens with buggy code, fear and uncertainty in their eyes, dark atmosphere contrasting with the divine temple, classical religious composition but with dark undertones, photorealistic, 8k resolution"
  },
  {
    id: 3,
    title: "Первый Мудрец объясняет истину",
    prompt: "Wise sage from the future with flowing beard and glowing AI runes around his head, gesturing with multiple arms each holding different programming concepts: detailed prompts, context, architecture diagrams, testing tools, gold leaf background with sacred geometry, pastel mint and lavender colors, divine light emanating from his wisdom, explaining the truth about AI code quality, serene expression, classical religious iconography, 8k resolution"
  },
  {
    id: 4,
    title: "Демонстрация плохих промптов",
    prompt: "Visual representation of bad prompts as dark, chaotic energy - messy text saying 'make website', 'create app', floating around confused AI symbols, dark fragmented code pieces, the wise sage showing with disappointed expression how vague requests lead to poor results, contrast between chaos and divine order, classical religious art style with educational elements, 8k resolution"
  },
  {
    id: 5,
    title: "Откровение правильного подхода",
    prompt: "Brilliant transformation scene where the wise sage demonstrates proper prompt engineering - detailed technical specifications flowing as golden light streams, precise requirements manifesting as beautiful sacred geometry, context and architecture forming divine mandalas, the sage with multiple arms orchestrating perfect prompts, gold leaf background, pastel mint colors, divine revelation moment, 8k resolution"
  },
  {
    id: 6,
    title: "Рождение качественного кода",
    prompt: "Magnificent scene of high-quality code being born from divine prompts - elegant code structures forming as glowing crystalline patterns, clean architecture rising like sacred buildings, the wise sage blessing the creation with his hands, beautiful golden code flowing like divine light, multiple arms of the sage each holding perfect code modules, classical religious creation scene, 8k resolution"
  },
  {
    id: 7,
    title: "Второй Мудрец - Учитель итераций",
    prompt: "Second wise prophet with serene expression, teaching iterative improvement through dialogue with AI, showing cycle of prompt refinement as glowing spiral pattern, multiple arms holding different versions of improving code, each iteration getting brighter and more perfect, dialogue bubbles with AI forming sacred conversation patterns, gold leaf background, divine teaching moment, 8k resolution"
  },
  {
    id: 8,
    title: "Третий Мудрец - Мастер контекста",
    prompt: "Third divine teacher demonstrating context mastery - vast project architecture floating around him as transparent holographic structures, 200,000 tokens of context forming luminous information clouds, the sage with multiple arms managing massive codebase knowledge, vector databases and knowledge graphs as divine geometric patterns, showing how AI understands entire projects, 8k resolution"
  },
  {
    id: 9,
    title: "Преображение - Скептики становятся верующими",
    prompt: "Powerful transformation scene where doubtful programmers witness the truth - their worried expressions changing to amazement and joy, broken code transforming into beautiful applications, speed increasing 3-5x shown as time acceleration effects, bug count dropping dramatically, the developers kneeling in recognition of the truth, divine light of understanding, classical religious conversion scene, 8k resolution"
  },
  {
    id: 10,
    title: "Новая эра - Гармония человека и ИИ",
    prompt: "Glorious final scene showing the new era of VibeCoding - wise developers working in harmony with AI assistants, beautiful applications being created effortlessly, the three divine sages watching approvingly from above, golden age of programming with perfect human-AI collaboration, enterprise solutions and complex architectures manifesting easily, divine blessing over the new world of coding, triumphant classical religious finale, 8k resolution"
  }
];

// Функция для загрузки и конвертации изображения в base64
async function loadImageAsBase64(imagePath) {
  try {
    const imageBuffer = await fs.readFile(imagePath);
    const base64String = imageBuffer.toString('base64');
    return `data:image/jpeg;base64,${base64String}`;
  } catch (error) {
    console.error('❌ Ошибка загрузки изображения:', error);
    throw error;
  }
}

// Функция для скачивания изображения
async function downloadImage(url, filepath) {
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });
    
    const writer = fsSync.createWriteStream(filepath);
    response.data.pipe(writer);
    
    return new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
  } catch (error) {
    console.error('❌ Ошибка скачивания:', error);
    throw error;
  }
}

// Функция для создания HTML галереи комикса
function createComicHTMLGallery(images, outputDir) {
  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Библия Вайп-Кодера: Миф о плохом коде ИИ</title>
    <style>
        body {
            font-family: 'Georgia', serif;
            background: linear-gradient(135deg, #0f1419 0%, #1a1f29 50%, #2d1b3d 100%);
            color: #f5f5f5;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: rgba(0, 0, 0, 0.8);
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.7);
            border: 2px solid rgba(255, 215, 0, 0.3);
        }
        h1 {
            text-align: center;
            color: #ffd700;
            font-size: 2.8rem;
            margin-bottom: 10px;
            text-shadow: 3px 3px 6px rgba(0, 0, 0, 0.8);
            font-weight: bold;
        }
        .subtitle {
            text-align: center;
            color: #e6c89c;
            font-size: 1.4rem;
            margin-bottom: 50px;
            font-style: italic;
            text-shadow: 1px 1px 3px rgba(0, 0, 0, 0.8);
        }
        .comic-story {
            display: grid;
            grid-template-columns: 1fr;
            gap: 40px;
            margin-top: 40px;
        }
        .comic-frame {
            display: grid;
            grid-template-columns: 400px 1fr;
            gap: 30px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 15px;
            padding: 25px;
            border: 2px solid rgba(255, 215, 0, 0.2);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .comic-frame:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 30px rgba(255, 215, 0, 0.3);
        }
        .comic-frame:nth-child(even) {
            grid-template-columns: 1fr 400px;
        }
        .comic-frame:nth-child(even) .frame-content {
            order: -1;
        }
        .frame-image {
            width: 400px;
            height: 300px;
            object-fit: cover;
            border-radius: 12px;
            border: 2px solid rgba(255, 215, 0, 0.5);
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.6);
        }
        .frame-content {
            display: flex;
            flex-direction: column;
            justify-content: center;
        }
        .frame-number {
            color: #ffd700;
            font-size: 1.1rem;
            font-weight: bold;
            margin-bottom: 10px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .frame-title {
            color: #ffd700;
            font-size: 1.6rem;
            margin-bottom: 15px;
            font-weight: bold;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);
        }
        .frame-description {
            color: #e0e0e0;
            font-size: 1rem;
            line-height: 1.7;
            text-align: justify;
        }
        .moral-lesson {
            background: linear-gradient(45deg, rgba(255, 215, 0, 0.1), rgba(255, 215, 0, 0.05));
            border-radius: 15px;
            padding: 30px;
            margin-top: 50px;
            border: 2px solid rgba(255, 215, 0, 0.4);
        }
        .moral-title {
            color: #ffd700;
            font-size: 2rem;
            text-align: center;
            margin-bottom: 20px;
            font-weight: bold;
        }
        .moral-text {
            color: #e6c89c;
            font-size: 1.2rem;
            text-align: center;
            font-style: italic;
            line-height: 1.6;
        }
        .divine-badge {
            display: inline-block;
            background: linear-gradient(45deg, #ffd700, #ffed4a);
            color: #000;
            padding: 8px 16px;
            border-radius: 25px;
            font-size: 0.9rem;
            font-weight: bold;
            margin: 5px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .stats {
            display: flex;
            justify-content: space-around;
            margin-top: 40px;
            background: rgba(255, 215, 0, 0.1);
            padding: 25px;
            border-radius: 15px;
        }
        .stat-item {
            text-align: center;
            color: #ffd700;
        }
        .stat-number {
            font-size: 2.2rem;
            font-weight: bold;
            display: block;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);
        }
        .stat-label {
            font-size: 0.9rem;
            color: #c0c0c0;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>📖 БИБЛИЯ ВАЙП-КОДЕРА</h1>
        <p class="subtitle">Священная История о Развенчании Мифа "ИИ пишет плохой код"</p>
        
        <div class="comic-story">
            ${images.map((img, index) => `
                <div class="comic-frame">
                    <img src="${img.filename}" alt="${img.title}" class="frame-image">
                    <div class="frame-content">
                        <div class="frame-number">Кадр ${img.id}</div>
                        <div class="frame-title">${img.title}</div>
                        <div class="frame-description">
                            ${getFrameDescription(img.id)}
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="moral-lesson">
            <div class="moral-title">⚡ МОРАЛЬНЫЙ УРОК ИСТОРИИ</div>
            <div class="moral-text">
                "Качество кода зависит не от ИИ, а от мудрости разработчика в искусстве промпт-инжиниринга. 
                Как древние мудрецы учили: дай четкое указание, предоставь контекст, итерируй с терпением — 
                и ИИ создаст код, достойный богов программирования."
            </div>
            <div style="text-align: center; margin-top: 20px;">
                <span class="divine-badge">Божественная Мудрость</span>
                <span class="divine-badge">Промпт-инжиниринг</span>
                <span class="divine-badge">Качественный Код</span>
            </div>
        </div>
        
        <div class="stats">
            <div class="stat-item">
                <span class="stat-number">10</span>
                <span class="stat-label">Кадров Мудрости</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">3-5x</span>
                <span class="stat-label">Рост Скорости</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">80%</span>
                <span class="stat-label">Меньше Багов</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">∞</span>
                <span class="stat-label">Возможностей</span>
            </div>
        </div>
    </div>
</body>
</html>`;
  
  return htmlContent;
}

// Описания для каждого кадра
function getFrameDescription(frameId) {
  const descriptions = {
    1: "В древнем храме будущего собираются мудрецы-программисты с сияющими AI-рунами. Они держат свитки с кодом и готовятся рассказать истину о качестве ИИ-генерируемого кода.",
    2: "Темные слухи распространяются среди разработчиков. Они шепчутся о том, что ИИ создает плохой код, полный багов. Страх и неуверенность заполняют храм разработки.",
    3: "Первый мудрец поднимается, чтобы развеять миф. Его многочисленные руки держат примеры детальных промптов, контекста и архитектурных диаграмм. Он объясняет, что качество зависит от навыков человека.",
    4: "Мудрец демонстрирует примеры плохих промптов: 'сделай сайт', 'создай приложение'. Показывает, как расплывчатые запросы приводят к хаотичному результату и плохому коду.",
    5: "Великое откровение! Мудрец показывает правильный подход: детальные технические требования текут как золотые потоки света, превращаясь в священную геометрию архитектуры.",
    6: "Момент творения качественного кода. Из божественных промптов рождаются элегантные структуры кода, чистая архитектура поднимается как священные здания.",
    7: "Второй мудрец учит итеративному улучшению. Показывает цикл доработки промптов как спиральный паттерн, где каждая итерация делает код лучше и ярче.",
    8: "Третий мудрец демонстрирует мастерство контекста. Вокруг него парят голографические структуры проектов, 200,000 токенов контекста образуют светящиеся облака информации.",
    9: "Великое преображение! Сомневающиеся разработчики становятся свидетелями истины. Их испуганные лица меняются на изумленные и радостные, когда они видят трансформацию кода.",
    10: "Наступает новая эра VibeCoding. Мудрые разработчики работают в гармонии с ИИ-ассистентами, создавая прекрасные приложения. Три божественных мудреца наблюдают с одобрением."
  };
  return descriptions[frameId] || "";
}

// Основная функция генерации комикса
async function generateVibeCodingComic() {
  console.log('📖 Начинаем создание комикса "Библия Вайп-Кодера"...');
  
  // Создаем директорию для сохранения
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'vibecoding-comic', `comic_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Загружаем референсное изображение
  console.log('📸 Загружаем референсное изображение...');
  const referenceImageBase64 = await loadImageAsBase64(referencePhotoPath);
  
  const generatedImages = [];
  
  // Генерируем каждый кадр комикса
  for (let i = 0; i < comicStoryFrames.length; i++) {
    const frame = comicStoryFrames[i];
    console.log(`🎬 [${i + 1}/${comicStoryFrames.length}] Создаем кадр: ${frame.title}...`);
    
    try {
      const output = await replicate.run(
        "black-forest-labs/flux-kontext-max",
        {
          input: {
            prompt: frame.prompt,
            input_image: referenceImageBase64,
            aspect_ratio: "16:9",
            output_format: "jpg",
            output_quality: 100,
            safety_tolerance: 2,
            num_inference_steps: 28
          }
        }
      );
      
      // Скачиваем изображение
      const filename = `frame_${frame.id.toString().padStart(2, '0')}_${frame.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}.jpg`;
      const filepath = path.join(outputDir, filename);
      
      await downloadImage(output, filepath);
      
      generatedImages.push({
        id: frame.id,
        title: frame.title,
        filename: filename,
        path: filepath
      });
      
      console.log(`✅ Кадр ${frame.id} "${frame.title}" сохранен`);
      
      // Пауза между запросами
      if (i < comicStoryFrames.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
      
    } catch (error) {
      console.error(`❌ Ошибка при генерации кадра ${frame.id}:`, error);
    }
  }
  
  // Создаем HTML галерею комикса
  console.log('📄 Создаем HTML галерею комикса...');
  const htmlContent = createComicHTMLGallery(generatedImages, outputDir);
  const htmlPath = path.join(outputDir, 'vibecoding_comic_gallery.html');
  await fs.writeFile(htmlPath, htmlContent);
  
  console.log('🎉 Комикс "Библия Вайп-Кодера" создан!');
  console.log(`📁 Папка с результатами: ${outputDir}`);
  console.log(`🌐 HTML галерея: ${htmlPath}`);
  console.log(`📊 Создано кадров: ${generatedImages.length}/10`);
  
  return { outputDir, htmlPath, generatedImages };
}

// Запуск генерации комикса
generateVibeCodingComic().catch(console.error);
