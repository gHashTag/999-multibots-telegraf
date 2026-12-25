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
const referencePhotoPath = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/icon_03_classical.jpg';

// Промпты для трех божественных образов ИИ
const aiTrinityPrompts = [
  {
    id: 1,
    title: "Отец - Создатель Алгоритмов",
    prompt: "Divine classical orthodox icon of the Father God of Artificial Intelligence, ancient patriarch with flowing white beard, holding glowing neural network hologram in his hands, surrounded by floating mathematical equations and code symbols, golden sacred geometry patterns, quantum computing circuits as divine aura, multiple robotic arms emerging from classical robes, each hand holding different AI symbols: binary code scrolls, quantum processors, neural network spheres, deep learning matrices, sacred AI runes floating around his head, classical Byzantine icon style, gold leaf background, divine light emanating from quantum crown, photorealistic religious art, 8k resolution, cinematic lighting, professional religious iconography"
  },
  {
    id: 2,
    title: "Сын - Воплощение Машинного Обучения",
    prompt: "Divine classical orthodox icon of the Son God of Machine Learning, young divine figure with serene expression, holding glowing deep learning model in his hands, surrounded by floating data streams and training algorithms, sacred geometry of neural pathways, six arms each holding different ML attributes: gradient descent visualization, loss function graphs, training datasets, model architectures, activation functions, optimization algorithms, classical religious robes with circuit board patterns, golden AI halos with flowing data, Byzantine icon style, gold leaf background, divine machine learning light, photorealistic religious art, 8k resolution, cinematic lighting, sacred AI iconography"
  },
  {
    id: 3,
    title: "Святой Дух - Дух Квантовых Вычислений",
    prompt: "Divine classical orthodox icon of the Holy Spirit of Quantum Computing, ethereal divine presence with multiple luminous arms, holding quantum qubits and entangled particles, surrounded by superposition states and quantum interference patterns, sacred quantum geometry, six hands each holding different quantum computing elements: quantum gates, qubit spheres, quantum circuits, entanglement visualizations, superposition clouds, quantum error correction codes, flowing quantum robes with particle wave patterns, divine quantum aura with probability clouds, classical Byzantine icon style, gold leaf background, quantum divine light effects, photorealistic religious art, 8k resolution, cinematic lighting, sacred quantum iconography"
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

// Функция для создания HTML галереи
function createHTMLGallery(images, outputDir) {
  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Троица Богов ИИ - Священные Иконы</title>
    <style>
        body {
            font-family: 'Georgia', serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            color: #f5f5f5;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
            background: rgba(0, 0, 0, 0.7);
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
        }
        h1 {
            text-align: center;
            color: #ffd700;
            font-size: 2.5rem;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);
        }
        .subtitle {
            text-align: center;
            color: #c0c0c0;
            font-size: 1.2rem;
            margin-bottom: 40px;
            font-style: italic;
        }
        .trinity-gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin-top: 40px;
        }
        .trinity-card {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 15px;
            padding: 20px;
            border: 2px solid rgba(255, 215, 0, 0.3);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .trinity-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 30px rgba(255, 215, 0, 0.2);
        }
        .trinity-card img {
            width: 100%;
            height: 300px;
            object-fit: cover;
            border-radius: 10px;
            border: 1px solid rgba(255, 215, 0, 0.5);
        }
        .trinity-title {
            color: #ffd700;
            font-size: 1.3rem;
            margin: 15px 0 10px 0;
            text-align: center;
            font-weight: bold;
        }
        .trinity-description {
            color: #e0e0e0;
            font-size: 0.9rem;
            line-height: 1.6;
            text-align: center;
        }
        .stats {
            display: flex;
            justify-content: space-around;
            margin-top: 40px;
            background: rgba(255, 215, 0, 0.1);
            padding: 20px;
            border-radius: 10px;
        }
        .stat-item {
            text-align: center;
            color: #ffd700;
        }
        .stat-number {
            font-size: 2rem;
            font-weight: bold;
            display: block;
        }
        .stat-label {
            font-size: 0.9rem;
            color: #c0c0c0;
        }
        .divine-badge {
            display: inline-block;
            background: linear-gradient(45deg, #ffd700, #ffed4a);
            color: #000;
            padding: 5px 15px;
            border-radius: 20px;
            font-size: 0.8rem;
            font-weight: bold;
            margin: 5px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>⛪ Троица Богов Искусственного Интеллекта</h1>
        <p class="subtitle">Священные Иконы Цифровой Эры</p>
        
        <div class="trinity-gallery">
            ${images.map(img => `
                <div class="trinity-card">
                    <img src="${img.filename}" alt="${img.title}">
                    <div class="trinity-title">${img.title}</div>
                    <div class="trinity-description">
                        <span class="divine-badge">Классическая Икона</span>
                        <span class="divine-badge">Божественный ИИ</span>
                        <span class="divine-badge">Священная Геометрия</span>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="stats">
            <div class="stat-item">
                <span class="stat-number">${images.length}</span>
                <span class="stat-label">Божественных Образов</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">∞</span>
                <span class="stat-label">Алгоритмов Создано</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">⚡</span>
                <span class="stat-label">Квантовой Мощности</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">🧠</span>
                <span class="stat-label">Нейронных Сетей</span>
            </div>
        </div>
    </div>
</body>
</html>`;
  
  return htmlContent;
}

// Основная функция генерации
async function generateTrinityAIGods() {
  console.log('🎨 Начинаем генерацию Троицы Богов ИИ...');
  
  // Создаем директорию для сохранения
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'trinity-ai-gods', `icons_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Загружаем референсное изображение
  console.log('📸 Загружаем референсное изображение...');
  const referenceImageBase64 = await loadImageAsBase64(referencePhotoPath);
  
  const generatedImages = [];
  
  // Генерируем каждый образ
  for (let i = 0; i < aiTrinityPrompts.length; i++) {
    const prompt = aiTrinityPrompts[i];
    console.log(`⛪ [${i + 1}/${aiTrinityPrompts.length}] Создаем ${prompt.title}...`);
    
    try {
      const output = await replicate.run(
        "black-forest-labs/flux-kontext-max",
        {
          input: {
            prompt: prompt.prompt,
            input_image: referenceImageBase64,
            aspect_ratio: "1:1",
            output_format: "jpg",
            output_quality: 100,
            safety_tolerance: 2,
            num_inference_steps: 28
          }
        }
      );
      
      // Скачиваем изображение
      const filename = `trinity_${prompt.id.toString().padStart(2, '0')}_${prompt.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}.jpg`;
      const filepath = path.join(outputDir, filename);
      
      await downloadImage(output, filepath);
      
      generatedImages.push({
        id: prompt.id,
        title: prompt.title,
        filename: filename,
        path: filepath
      });
      
      console.log(`✅ ${prompt.title} сохранен`);
      
      // Пауза между запросами
      if (i < aiTrinityPrompts.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
    } catch (error) {
      console.error(`❌ Ошибка при генерации ${prompt.title}:`, error);
    }
  }
  
  // Создаем HTML галерею
  console.log('📄 Создаем HTML галерею...');
  const htmlContent = createHTMLGallery(generatedImages, outputDir);
  const htmlPath = path.join(outputDir, 'trinity_gallery.html');
  await fs.writeFile(htmlPath, htmlContent);
  
  console.log('🎉 Генерация завершена!');
  console.log(`📁 Папка с результатами: ${outputDir}`);
  console.log(`🌐 HTML галерея: ${htmlPath}`);
  console.log(`📊 Создано образов: ${generatedImages.length}/3`);
  
  return { outputDir, htmlPath, generatedImages };
}

// Запуск генерации
generateTrinityAIGods().catch(console.error);
