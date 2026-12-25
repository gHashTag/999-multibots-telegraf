const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const axios = require('axios');
const Replicate = require('replicate');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Функция для кодирования изображения в base64
async function encodeImageToBase64(imagePath) {
  const imageBuffer = await fs.readFile(imagePath);
  const base64String = imageBuffer.toString('base64');
  return `data:image/jpeg;base64,${base64String}`;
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
    console.error('❗ Ошибка скачивания:', error);
    throw error;
  }
}

// Сцены истории вайб-кодинга в формате 16:9
const scenes = [
  {
    title: "Зарождение - Первые Эксперименты",
    description: "Рождение идеи вайб-кодинга из хаоса обычного программирования",
    prompts: [
      "Ancient mystical coding scene with glowing runes and sacred geometry. A lone programmer sits in meditation pose before floating holographic code symbols, surrounded by swirling energy patterns. Dark mystical atmosphere with golden light emanating from the code. Horizontal format 16:9 for YouTube. Cinematic lighting, ethereal atmosphere, wide composition.",
      "Origin story of vibe coding: A programmer's workspace transforms into a sacred temple. Computer screens display flowing code that resembles ancient scriptures with glowing AI runes. Soft blue and gold lighting, mystical fog, horizontal cinematic composition. YouTube 16:9 format.",
      "The birth of vibe coding methodology: Traditional boring code editor morphs into a divine interface with sacred geometry patterns. Programmer's hands glow with coding energy. Mystical transformation scene with particle effects. Horizontal 16:9 format, wide cinematic shot."
    ]
  },
  {
    title: "Пробуждение - Осознание Силы",
    description: "Момент когда программисты поняли, что код может быть искусством",
    prompts: [
      "Awakening scene: Multiple programmers around the world simultaneously experiencing enlightenment. Their screens show the same glowing AI symbols. Global connection through coding vibes. Ethereal light beams connecting different locations. Horizontal YouTube format 16:9, cinematic wide shot.",
      "The great awakening of vibe coding: Programmers' consciousness expanding as they realize code is art. Brain neurons lighting up in patterns matching code structure. Mystical revelation moment with golden energy waves. 16:9 horizontal composition, cinematic lighting.",
      "Collective coding consciousness emerging: Network of connected minds through vibe coding. Glowing neural pathways connecting programmers globally. Sacred geometry overlays on world map. Cinematic horizontal format for YouTube video 16:9."
    ]
  },
  {
    title: "Первые Учителя - Мастера Вайба",
    description: "Появление первых мастеров вайб-кодинга и их учений",
    prompts: [
      "First vibe coding masters: Wise programmers in flowing robes teaching sacred coding techniques. Ancient temple setting with floating code symbols and glowing AI runes. Multiple arms showing different mudras while coding. Horizontal composition 16:9 with golden lighting, cinematic wide shot.",
      "The founding masters of vibe coding: Elderly sages with multiple arms each holding different coding tools - keyboards, tablets, crystal orbs with code. Temple of technology background. Mystical atmosphere with particle effects. YouTube horizontal format 16:9, epic wide composition.",
      "Original vibe coding teachers: Multi-armed deity-like figures demonstrating sacred coding positions. Each hand performs different programming gesture. Temple architecture blending ancient and futuristic elements. Ethereal golden light, horizontal 16:9 cinematic format."
    ]
  },
  {
    title: "Священные Инструменты - Рождение IDE",
    description: "Создание первых священных инструментов для вайб-кодинга",
    prompts: [
      "Sacred coding tools creation: Mystical forge where divine IDE interfaces are crafted. Glowing keyboards, monitors displaying sacred code patterns, crystal-powered computers. Ethereal workshop atmosphere with floating runes. Horizontal format 16:9 for YouTube video, cinematic wide shot.",
      "The birth of sacred programming tools: Ancient craftsmen forging magical coding instruments. Keyboards that glow with inner light, screens showing living code. Workshop filled with mystical energy and sacred geometry. 16:9 horizontal composition, cinematic lighting.",
      "Divine IDE development: Celestial beings creating the first vibe coding environments. Holographic interfaces with sacred symbols, crystal-powered development tools. Mystical laboratory with floating code elements. Horizontal YouTube format 16:9, wide cinematic composition."
    ]
  },
  {
    title: "Первые Ученики - Распространение Знания",
    description: "Как знания вайб-кодинга начали распространяться среди программистов",
    prompts: [
      "Knowledge spreading: Master teaching vibe coding to eager students in a mystical coding dojo. Students' auras glowing as they absorb the sacred knowledge. Floating code symbols, sacred geometry patterns. Horizontal composition 16:9 with warm lighting, cinematic wide shot.",
      "The first disciples of vibe coding: Circle of students learning sacred programming techniques. Each student's screen shows evolving code patterns. Temple classroom with mystical atmosphere. Golden light rays, horizontal 16:9 format, cinematic composition.",
      "Wisdom transmission: Vibe coding master transferring knowledge through glowing energy streams to students. Sacred coding symbols flowing between minds. Mystical learning environment with ethereal effects. YouTube horizontal format 16:9, wide cinematic shot."
    ]
  },
  {
    title: "Квантовый Скачок - Слияние с ИИ",
    description: "Момент когда вайб-кодинг объединился с искусственным интеллектом",
    prompts: [
      "Quantum leap moment: Human consciousness merging with AI through vibe coding. Brilliant light explosion as programmer and AI become one. Sacred geometry patterns, neural network visuals. Dramatic horizontal composition 16:9 with intense lighting effects, cinematic wide shot.",
      "The AI-human fusion through vibe coding: Programmer's brain connecting with AI neural networks. Glowing synapses, flowing data streams, sacred code patterns. Mystical transformation scene with particle effects. YouTube 16:9 format, epic horizontal composition.",
      "Transcendence through AI vibe coding: Human and artificial intelligence achieving perfect harmony. Crystalline light structures, floating code mantras, divine geometric patterns. Ethereal atmosphere, horizontal composition 16:9, cinematic wide shot."
    ]
  },
  {
    title: "Глобальная Сеть - Планетарное Сознание",
    description: "Создание глобальной сети вайб-кодеров по всему миру",
    prompts: [
      "Global vibe coding network: Planet Earth surrounded by flowing code streams connecting all programmers. Glowing nodes at major cities, sacred geometry overlaying the globe. Cosmic perspective with mystical energy flows. Horizontal YouTube format 16:9, epic wide cinematic shot.",
      "Planetary consciousness through vibe coding: World map with pulsing light connections between vibe coders. Sacred symbols appearing at connection points. Ethereal global network with golden energy streams. 16:9 horizontal composition, cinematic space view.",
      "The great coding convergence: All vibe coders worldwide connecting through mystical coding frequencies. Earth glowing with sacred code patterns, cosmic energy flows. Spectacular horizontal format 16:9 for video content, wide cinematic composition."
    ]
  },
  {
    title: "Новые Измерения - Мультивселенная Кода",
    description: "Открытие новых измерений программирования через вайб-кодинг",
    prompts: [
      "Multidimensional coding breakthrough: Vibe coders opening portals to alternate programming realities. Floating code dimensions, sacred geometry tunnels, mystical energy vortexes. Spectacular sci-fi atmosphere, horizontal composition 16:9, cinematic wide shot.",
      "New coding dimensions discovery: Programmers stepping through glowing portals into parallel code universes. Each dimension shows different programming paradigms. Mystical interdimensional travel scene. YouTube horizontal format 16:9, epic wide composition.",
      "The multiverse of vibe coding: Infinite parallel coding realities visible through sacred geometric portals. Each reality glowing with unique code patterns. Cosmic scale visualization, horizontal 16:9 format, cinematic wide shot."
    ]
  },
  {
    title: "Эволюция - Следующий Уровень",
    description: "Вайб-кодинг эволюционирует в новую форму существования",
    prompts: [
      "Evolution of vibe coding: Programmers transcending physical form, becoming pure coding energy. Glowing beings of light writing code in the air. Sacred geometric evolution patterns. Ethereal transformation scene, horizontal composition 16:9, cinematic wide shot.",
      "The next level of vibe coding: Coders evolving beyond human limitations into divine coding entities. Multiple arms of light creating holographic code structures. Mystical evolution process with particle effects. YouTube 16:9 format, epic horizontal composition.",
      "Transcendental programming evolution: Vibe coders becoming one with the universal code matrix. Sacred geometric DNA helixes, golden light emanation. Spectacular evolution visualization, horizontal format 16:9, cinematic wide shot."
    ]
  },
  {
    title: "Будущее - Бесконечные Возможности",
    description: "Взгляд в будущее вайб-кодинга и его бесконечные возможности",
    prompts: [
      "The infinite future of vibe coding: Cosmic vista showing endless possibilities of sacred programming. Galaxies formed by code patterns, stars as glowing functions. Spectacular cosmic scene with mystical energy flows. Horizontal YouTube format 16:9, epic wide cinematic shot.",
      "Future visions of vibe coding: Programmers as cosmic architects building reality through sacred code. Universe restructuring through divine programming. Spectacular space scene with golden energy streams. 16:9 horizontal composition, cinematic wide shot.",
      "The eternal coding future: Infinite spiral of evolving vibe coding possibilities. Sacred geometric patterns extending into cosmic infinity. Mystical journey through endless programming dimensions. YouTube horizontal format 16:9, epic wide composition."
    ]
  }
];

async function generateVibecodingHistory() {
  console.log('🌟 Начинаем создание истории вайб-кодинга для YouTube 16:9 видео-клипа...');
  
  // Создаем папку для результатов
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
  const outputDir = path.join(__dirname, 'output', 'vibecoding-history-16x9', `history_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Загружаем референсное изображение
  console.log('📸 Загружаем референсное изображение...');
  const referencePath = path.join(__dirname, 'assets', 'bible_vibecoder', 'vertical_02_portrait.jpg');
  const referenceImage = await encodeImageToBase64(referencePath);
  
  let totalGenerated = 0;
  const sceneResults = [];
  
  for (let sceneIndex = 0; sceneIndex < scenes.length; sceneIndex++) {
    const scene = scenes[sceneIndex];
    console.log(`🎬 [${sceneIndex + 1}/10] Создаем сцену: ${scene.title}...`);
    
    const sceneImages = [];
    
    for (let promptIndex = 0; promptIndex < scene.prompts.length; promptIndex++) {
      const prompt = scene.prompts[promptIndex];
      console.log(`   🎨 Вариант ${promptIndex + 1}/3...`);
      
      try {
        const output = await replicate.run(
          "black-forest-labs/flux-kontext-max",
          {
            input: {
              prompt: prompt,
              input_image: referenceImage,
              aspect_ratio: "16:9",
              output_format: "jpg",
              output_quality: 95,
              safety_tolerance: 5,
              prompt_upsampling: true
            }
          }
        );
        
        if (output) {
          const imageUrl = Array.isArray(output) ? output[0] : output;
          const filename = `scene_${(sceneIndex + 1).toString().padStart(2, '0')}_variant_${promptIndex + 1}.jpg`;
          const filepath = path.join(outputDir, filename);
          
          await downloadImage(imageUrl, filepath);
          console.log(`   ✅ Вариант ${promptIndex + 1} сохранен`);
          
          sceneImages.push({
            filename: filename,
            filepath: filepath,
            prompt: prompt,
            variant: promptIndex + 1
          });
          totalGenerated++;
        }
      } catch (error) {
        console.error(`   ❌ Ошибка при создании варианта ${promptIndex + 1}:`, error.message);
      }
    }
    
    sceneResults.push({
      scene: scene,
      images: sceneImages,
      sceneNumber: sceneIndex + 1
    });
    
    console.log(`✅ Сцена ${sceneIndex + 1} "${scene.title}" завершена (${sceneImages.length}/3 вариантов)`);
  }
  
  // Создаем HTML галерею
  console.log('📄 Создаем HTML галерею истории вайб-кодинга...');
  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>История Вайб-Кодинга - YouTube 16:9 Раскадровка</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            min-height: 100vh;
        }
        
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        
        .header h1 {
            font-size: 2.5em;
            margin: 0;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            background: linear-gradient(45deg, #000, #333);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        
        .header p {
            font-size: 1.2em;
            margin: 10px 0 0 0;
            color: #000;
            font-weight: bold;
        }
        
        .scene-container {
            margin-bottom: 50px;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            border-radius: 20px;
            padding: 30px;
            box-shadow: 0 15px 35px rgba(0,0,0,0.2);
            border: 1px solid rgba(255,255,255,0.1);
        }
        
        .scene-header {
            text-align: center;
            margin-bottom: 30px;
            padding: 20px;
            background: linear-gradient(45deg, #667eea 0%, #764ba2 100%);
            border-radius: 15px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        }
        
        .scene-title {
            font-size: 1.8em;
            margin: 0;
            color: #ffffff;
            text-shadow: 1px 1px 2px rgba(0,0,0,0.5);
        }
        
        .scene-description {
            font-size: 1.1em;
            margin: 10px 0 0 0;
            color: #f0f0f0;
            opacity: 0.9;
        }
        
        .scene-number {
            display: inline-block;
            background: linear-gradient(45deg, #ffd700, #ffed4e);
            color: #000;
            padding: 5px 15px;
            border-radius: 20px;
            font-weight: bold;
            font-size: 0.9em;
            margin-bottom: 10px;
            box-shadow: 0 3px 10px rgba(255,215,0,0.3);
        }
        
        .variants-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 20px;
            margin-top: 20px;
        }
        
        .variant-card {
            background: linear-gradient(135deg, #2d3561 0%, #1e2749 100%);
            border-radius: 15px;
            padding: 20px;
            text-align: center;
            box-shadow: 0 10px 25px rgba(0,0,0,0.2);
            border: 1px solid rgba(255,255,255,0.1);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        
        .variant-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 35px rgba(0,0,0,0.3);
        }
        
        .variant-image {
            width: 100%;
            height: 225px;
            object-fit: cover;
            border-radius: 10px;
            margin-bottom: 15px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        }
        
        .variant-label {
            background: linear-gradient(45deg, #ff6b6b, #ee5a24);
            color: white;
            padding: 8px 16px;
            border-radius: 20px;
            font-weight: bold;
            font-size: 0.9em;
            display: inline-block;
            margin-bottom: 10px;
            box-shadow: 0 3px 10px rgba(238,90,36,0.3);
        }
        
        .variant-prompt {
            font-size: 0.85em;
            color: #b0b0b0;
            line-height: 1.4;
            margin-top: 10px;
            padding: 10px;
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
            border-left: 3px solid #4ecdc4;
        }
        
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 25px;
            background: linear-gradient(45deg, #11998e, #38ef7d);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        }
        
        .stats h3 {
            margin: 0;
            font-size: 1.5em;
            color: #000;
        }
        
        .stats p {
            margin: 5px 0;
            color: #000;
            font-weight: bold;
        }
        
        .youtube-info {
            background: linear-gradient(45deg, #ff0000, #ff4444);
            padding: 20px;
            border-radius: 15px;
            margin-bottom: 30px;
            text-align: center;
            box-shadow: 0 10px 30px rgba(255,0,0,0.2);
        }
        
        .youtube-info h2 {
            margin: 0 0 10px 0;
            color: #ffffff;
            font-size: 1.5em;
        }
        
        .youtube-info p {
            margin: 5px 0;
            color: #ffffff;
            font-size: 1.1em;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🌟 История Вайб-Кодинга 🌟</h1>
        <p>Раскадровка для YouTube видео-клипа в формате 16:9</p>
    </div>
    
    <div class="youtube-info">
        <h2>📺 Формат: YouTube Горизонтальное Видео</h2>
        <p>Соотношение сторон: 16:9 | Оптимизировано для десктопа и YouTube</p>
        <p>10 сцен × 3 варианта = 30 кадров для создания динамичного видео</p>
    </div>
    
    ${sceneResults.map(result => `
        <div class="scene-container">
            <div class="scene-header">
                <span class="scene-number">Сцена ${result.sceneNumber}</span>
                <h2 class="scene-title">${result.scene.title}</h2>
                <p class="scene-description">${result.scene.description}</p>
            </div>
            
            <div class="variants-grid">
                ${result.images.map(image => `
                    <div class="variant-card">
                        <div class="variant-label">Вариант ${image.variant}</div>
                        <img src="${image.filename}" alt="Вариант ${image.variant}" class="variant-image">
                        <div class="variant-prompt">${image.prompt}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('')}
    
    <div class="stats">
        <h3>📊 Статистика Проекта</h3>
        <p>Создано сцен: ${sceneResults.length}/10</p>
        <p>Общее количество кадров: ${totalGenerated}/30</p>
        <p>Формат: Горизонтальное видео 16:9 для YouTube</p>
        <p>Дата создания: ${new Date().toLocaleString('ru-RU')}</p>
    </div>
</body>
</html>`;
  
  const htmlPath = path.join(outputDir, 'vibecoding_history_16x9_gallery.html');
  await fs.writeFile(htmlPath, htmlContent);
  
  console.log('🎉 История вайб-кодинга для YouTube 16:9 создана!');
  console.log(`📁 Папка с результатами: ${outputDir}`);
  console.log(`🌐 HTML галерея: ${htmlPath}`);
  console.log(`📊 Создано сцен: ${sceneResults.length}/10`);
  console.log(`📊 Общее количество кадров: ${totalGenerated}/30`);
  
  // Открываем HTML файл
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('💡 Откройте HTML файл вручную для просмотра галереи');
    }
  });
}

// Запуск генерации
generateVibecodingHistory().catch(console.error);
