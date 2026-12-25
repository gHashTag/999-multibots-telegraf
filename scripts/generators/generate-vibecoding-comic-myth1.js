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

// История комикса: "Развенчание мифа #1: ИИ заменит всех программистов"
const comicStoryFrames = [
  {
    id: 1,
    title: "Пролог - Пророчество о Великой Замене",
    prompts: [
      "Ancient prophecy scroll showing fearful vision of AI replacing all programmers, dark ominous temple with glowing doom predictions, worried ancient prophets reading apocalyptic texts about artificial intelligence takeover, dramatic shadows and golden scroll illumination, classical religious doomsday imagery with technological elements, photorealistic religious art, 8k resolution",
      "Divine temple scene with ancient oracles receiving disturbing visions of programmer extinction, mystical smoke revealing images of empty offices and abandoned computers, gold leaf religious iconography showing the feared future, sacred geometry patterns forming warning symbols, ethereal atmosphere of foreboding, classical religious prophecy art, 8k resolution",
      "Sacred chamber where wise seers contemplate the great myth of AI replacement, floating holographic visions of jobless developers, ancient religious architecture with futuristic elements, glowing runes spelling out fears and doubts, pastel mint and lavender color palette with golden accents, divine lighting creating dramatic atmosphere, 8k resolution"
    ]
  },
  {
    id: 2,
    title: "Заблуждение - Страх поглощает разработчиков",
    prompts: [
      "Chaotic scene of panicked programmers fleeing from giant AI robots, dark temple setting with developers abandoning their workstations in terror, broken keyboards and scattered code printouts, ominous AI symbols looming overhead, fear and desperation in their faces, classical religious exodus composition but with modern tech panic, photorealistic, 8k resolution",
      "Dramatic scene showing developers cowering in shadows while massive AI entities tower above them, dark atmosphere with red warning lights, abandoned development offices with empty chairs, the contrast between human vulnerability and AI dominance, religious iconography mixed with technological dystopia, detailed expressions of fear and uncertainty, 8k resolution",
      "Temple scene transformed into chaos as programmers hide from approaching AI overlords, sacred architecture crumbling under the weight of technological fear, developers clutching their laptops protectively, divine light being overshadowed by artificial intelligence symbols, classical religious persecution imagery adapted for modern tech fears, 8k resolution"
    ]
  },
  {
    id: 3,
    title: "Первый Мудрец - Истина о Партнерстве",
    prompts: [
      "Wise sage from the future with flowing robes and glowing AI runes, gesturing with multiple arms showing harmony between human and AI, one hand holding a programmer, another holding an AI assistant, both working together in perfect balance, gold leaf background with sacred geometry, divine light emanating wisdom about collaboration, classical religious teaching scene, 8k resolution",
      "Divine teacher with serene expression demonstrating the truth of human-AI partnership, holographic displays showing successful collaborations floating around him, multiple arms each showcasing different aspects of teamwork: creativity, logic, innovation, empathy, sacred temple setting with technological marvels, peaceful golden lighting, religious iconography celebrating cooperation, 8k resolution",
      "Enlightened prophet revealing the reality of AI augmentation rather than replacement, his many hands orchestrating a beautiful dance between human developers and AI tools, flowing energy patterns connecting minds and machines, pastel mint and lavender colors with gold accents, divine revelation moment in classical religious art style, 8k resolution"
    ]
  },
  {
    id: 4,
    title: "Демонстрация - Силы растут вместе",
    prompts: [
      "Visual representation of human+AI synergy as intertwining golden energy streams, the sage showing how skills combine rather than compete, developers becoming supercharged with AI assistance, productivity multiplying exponentially shown as bright expanding auras, sacred geometry patterns illustrating exponential growth, divine mathematics of collaboration, 8k resolution",
      "Magnificent scene where the wise sage demonstrates skill amplification, human developers transforming into enhanced versions of themselves with AI wings or additional technological limbs, creative energy flowing between human and artificial minds, beautiful crystalline structures representing increased capabilities, classical religious transformation imagery, 8k resolution",
      "Divine illustration of the multiplication effect, showing one developer with AI tools accomplishing the work of ten traditional programmers, golden ratio spirals and sacred geometry representing exponential productivity gains, the sage blessing this powerful union with his multiple hands, ethereal light effects showing enhanced human potential, 8k resolution"
    ]
  },
  {
    id: 5,
    title: "Откровение - Рождение Новых Ролей",
    prompts: [
      "Brilliant transformation scene showing traditional programmer roles evolving into new divine positions: AI Engineers as technological priests, Prompt Engineers as digital oracles, ML Ops Engineers as system guardians, each role depicted with unique sacred vestments and glowing technological symbols, golden divine light blessing the evolution, 8k resolution",
      "Sacred metamorphosis where developers don't disappear but transform into higher beings: AI Consultants with oracle wisdom, Algorithm Architects with divine blueprints, Human-AI Interface Specialists as technological bridges, each transformation shown with beautiful light effects and religious symbolism, classical religious ascension imagery, 8k resolution",
      "Divine revelation of the new technological pantheon, showing how programmer roles multiply and evolve rather than vanish, new job categories manifesting as glowing scrolls and divine commandments, the sage with multiple arms blessing each new profession, sacred geometry forming career progression paths, triumphant religious artwork, 8k resolution"
    ]
  },
  {
    id: 6,
    title: "Статистика Божественная - 340% рост спроса",
    prompts: [
      "Magnificent statistical revelation where numbers become divine light, 340% growth rate manifesting as golden ascending spirals, 87% developer adoption shown as luminous percentage symbols floating in sacred space, salary increases of 50-80% depicted as overflowing treasure chests blessed by divine hands, classical religious abundance imagery with data visualization, 8k resolution",
      "Sacred mathematics made visible as the sage reveals employment statistics, glowing charts and graphs forming sacred mandalas, job growth numbers appearing as divine inscriptions on temple walls, increased salaries flowing like golden rivers blessed by multiple divine hands, religious iconography celebrating professional prosperity, 8k resolution",
      "Divine data visualization where employment statistics transform into sacred geometry, percentage increases becoming luminous architectural elements, market demand shown as ascending light beams reaching toward heaven, the wise sage conducting this statistical symphony with his many arms, classical religious art celebrating numerical truth, 8k resolution"
    ]
  },
  {
    id: 7,
    title: "Второй Мудрец - Учитель Специализации",
    prompts: [
      "Second divine prophet teaching the path of specialization, his multiple arms each holding different technological domains: creative AI, system architecture, user experience, data science, blockchain, each specialization glowing with unique colors, showing how humans become irreplaceable specialists, classical religious mentorship scene, 8k resolution",
      "Wise second sage demonstrating skill diversification, surrounding himself with holographic representations of various tech specializations, each area requiring human insight and creativity, technological pyramids representing different expertise levels, divine light illuminating paths of professional growth, religious iconography of wisdom and learning, 8k resolution",
      "Sacred teacher revealing the multiplication of opportunities, his numerous hands weaving together different career threads into a magnificent tapestry of professional possibilities, each thread representing a unique human skill that AI enhances but cannot replace, golden light blessing human adaptability, 8k resolution"
    ]
  },
  {
    id: 8,
    title: "Третий Мудрец - Вождь Творческой Революции",
    prompts: [
      "Third divine master demonstrating the creative renaissance, showing how AI frees humans for higher-level thinking, creative energy flowing from human minds enhanced by AI tools, innovative solutions manifesting as beautiful light sculptures, the sage blessing human creativity with technological amplification, artistic religious composition celebrating imagination, 8k resolution",
      "Creative prophet revealing the liberation of human potential, his multiple arms conducting an orchestra of innovation where AI handles routine tasks while humans focus on breakthrough thinking, creative sparks and artistic inspiration shown as divine fire, classical religious art celebrating human ingenuity enhanced by technology, 8k resolution",
      "Divine teacher of the new creative age, surrounded by manifestations of human innovation amplified by AI: beautiful applications, revolutionary algorithms, artistic code, creative solutions flowing like divine inspiration, the sage with many hands blessing this creative explosion, triumphant religious artwork of human potential, 8k resolution"
    ]
  },
  {
    id: 9,
    title: "Великое Прозрение - Страх превращается в Силу",
    prompts: [
      "Powerful transformation scene where fearful developers realize their true potential, their worried expressions changing to confident smiles as they embrace AI tools, dark shadows lifting to reveal brilliant opportunities, broken chains of limitation falling away, divine light of understanding flooding the temple, classical religious conversion and enlightenment imagery, 8k resolution",
      "Magnificent moment of collective awakening where panicked programmers transform into empowered AI-enhanced developers, their fear dissolving into excitement and confidence, technological halos appearing around their heads, sacred transformation light effects, developers kneeling in gratitude for their newfound power, religious revelation scene, 8k resolution",
      "Divine epiphany where terror becomes triumph, scared developers witnessing their skills multiply exponentially with AI assistance, productivity increasing dramatically shown as expanding auras of light, new career opportunities opening like golden doorways, classical religious artwork depicting liberation from false fears, 8k resolution"
    ]
  },
  {
    id: 10,
    title: "Новая Эра - Симбиоз Человека и ИИ",
    prompts: [
      "Glorious finale showing the golden age of human-AI collaboration, developers and AI assistants working in perfect harmony as equals, beautiful applications and systems being created effortlessly, the three divine sages watching approvingly from above, technological paradise where human creativity and AI capability unite, triumphant classical religious finale celebrating cooperation, 8k resolution",
      "Magnificent conclusion depicting the new world order where humans and AI are partners in creation, developers elevated to architect-level roles while AI handles implementation, stunning technological achievements manifesting around them, divine blessing over this new symbiotic relationship, classical religious art celebrating successful evolution, 8k resolution",
      "Epic final scene of the promised land of programming, where fear has been replaced by excitement, scarcity by abundance, limitation by infinite possibility, humans and AI creating wonders together under the benevolent gaze of the three wise sages, golden age imagery with technological marvels, triumphant religious artwork, 8k resolution"
    ]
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
    <title>Библия Вайп-Кодера: Миф о замене программистов</title>
    <style>
        body {
            font-family: 'Georgia', serif;
            background: linear-gradient(135deg, #0a0e27 0%, #1a1f3a 50%, #2d1b69 100%);
            color: #f5f5f5;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
            background: rgba(0, 0, 0, 0.85);
            border-radius: 25px;
            padding: 50px;
            box-shadow: 0 25px 50px rgba(0, 0, 0, 0.8);
            border: 3px solid rgba(255, 215, 0, 0.4);
        }
        h1 {
            text-align: center;
            color: #ffd700;
            font-size: 3.2rem;
            margin-bottom: 15px;
            text-shadow: 4px 4px 8px rgba(0, 0, 0, 0.9);
            font-weight: bold;
            letter-spacing: 2px;
        }
        .subtitle {
            text-align: center;
            color: #e6c89c;
            font-size: 1.6rem;
            margin-bottom: 60px;
            font-style: italic;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);
            line-height: 1.4;
        }
        .comic-story {
            display: grid;
            grid-template-columns: 1fr;
            gap: 60px;
            margin-top: 50px;
        }
        .scene-section {
            background: rgba(255, 255, 255, 0.03);
            border-radius: 20px;
            padding: 40px;
            border: 2px solid rgba(255, 215, 0, 0.2);
        }
        .scene-title {
            color: #ffd700;
            font-size: 2.2rem;
            text-align: center;
            margin-bottom: 30px;
            font-weight: bold;
            text-shadow: 3px 3px 6px rgba(0, 0, 0, 0.8);
            border-bottom: 2px solid rgba(255, 215, 0, 0.3);
            padding-bottom: 15px;
        }
        .scene-description {
            color: #e0e0e0;
            font-size: 1.1rem;
            text-align: center;
            margin-bottom: 40px;
            line-height: 1.6;
            font-style: italic;
        }
        .variants-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin-top: 30px;
        }
        .variant-card {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 15px;
            padding: 20px;
            border: 2px solid rgba(255, 215, 0, 0.2);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
            text-align: center;
        }
        .variant-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 20px 40px rgba(255, 215, 0, 0.3);
            border-color: rgba(255, 215, 0, 0.5);
        }
        .variant-image {
            width: 100%;
            height: 280px;
            object-fit: cover;
            border-radius: 12px;
            border: 2px solid rgba(255, 215, 0, 0.4);
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.6);
            margin-bottom: 15px;
        }
        .variant-label {
            color: #ffd700;
            font-size: 1.1rem;
            font-weight: bold;
            margin-bottom: 10px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .moral-lesson {
            background: linear-gradient(45deg, rgba(255, 215, 0, 0.15), rgba(255, 215, 0, 0.08));
            border-radius: 20px;
            padding: 40px;
            margin-top: 60px;
            border: 3px solid rgba(255, 215, 0, 0.5);
            text-align: center;
        }
        .moral-title {
            color: #ffd700;
            font-size: 2.4rem;
            margin-bottom: 25px;
            font-weight: bold;
            text-shadow: 3px 3px 6px rgba(0, 0, 0, 0.8);
        }
        .moral-text {
            color: #e6c89c;
            font-size: 1.3rem;
            font-style: italic;
            line-height: 1.7;
            margin-bottom: 25px;
        }
        .divine-badge {
            display: inline-block;
            background: linear-gradient(45deg, #ffd700, #ffed4a);
            color: #000;
            padding: 10px 20px;
            border-radius: 30px;
            font-size: 1rem;
            font-weight: bold;
            margin: 8px;
            text-transform: uppercase;
            letter-spacing: 1px;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
        }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 30px;
            margin-top: 50px;
            background: rgba(255, 215, 0, 0.1);
            padding: 30px;
            border-radius: 20px;
        }
        .stat-item {
            text-align: center;
            color: #ffd700;
            padding: 20px;
            background: rgba(0, 0, 0, 0.3);
            border-radius: 15px;
        }
        .stat-number {
            font-size: 2.5rem;
            font-weight: bold;
            display: block;
            text-shadow: 3px 3px 6px rgba(0, 0, 0, 0.8);
            margin-bottom: 10px;
        }
        .stat-label {
            font-size: 1rem;
            color: #c0c0c0;
            text-transform: uppercase;
            letter-spacing: 1px;
            line-height: 1.3;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>📖 БИБЛИЯ ВАЙП-КОДЕРА</h1>
        <p class="subtitle">Священная История о Развенчании Мифа<br>"ИИ заменит всех программистов"</p>
        
        <div class="comic-story">
            ${images.map((scene, sceneIndex) => `
                <div class="scene-section">
                    <div class="scene-title">Сцена ${sceneIndex + 1}: ${scene.title}</div>
                    <div class="scene-description">${getSceneDescription(sceneIndex + 1)}</div>
                    <div class="variants-grid">
                        ${scene.variants.map((variant, variantIndex) => `
                            <div class="variant-card">
                                <img src="${variant.filename}" alt="${scene.title} - Вариант ${variantIndex + 1}" class="variant-image">
                                <div class="variant-label">Вариант ${variantIndex + 1}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="moral-lesson">
            <div class="moral-title">⚡ БОЖЕСТВЕННАЯ ИСТИНА</div>
            <div class="moral-text">
                "ИИ не заменит программистов — он заменит программистов, которые НЕ умеют работать с ИИ. 
                Спрос на разработчиков с навыками ИИ вырос на 340%. Новая эра требует не замены, а симбиоза. 
                Бойтесь не искусственного интеллекта, а собственного нежелания развиваться."
            </div>
            <div>
                <span class="divine-badge">Партнерство с ИИ</span>
                <span class="divine-badge">340% Рост Спроса</span>
                <span class="divine-badge">Новые Роли</span>
                <span class="divine-badge">Симбиоз Будущего</span>
            </div>
        </div>
        
        <div class="stats">
            <div class="stat-item">
                <span class="stat-number">30</span>
                <span class="stat-label">Вариантов<br>Кадров</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">340%</span>
                <span class="stat-label">Рост Спроса<br>на ИИ-навыки</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">87%</span>
                <span class="stat-label">Разработчиков<br>используют ИИ</span>
            </div>
            <div class="stat-item">
                <span class="stat-number">50-80%</span>
                <span class="stat-label">Рост Зарплат<br>с ИИ-навыками</span>
            </div>
        </div>
    </div>
</body>
</html>`;
  
  return htmlContent;
}

// Описания для каждой сцены
function getSceneDescription(sceneId) {
  const descriptions = {
    1: "Древние пророчества предрекают великую замену всех программистов искусственным интеллектом. Страх и тревога наполняют священные храмы разработки.",
    2: "Заблуждение охватывает массы разработчиков. Они в панике бегут от надвигающейся угрозы ИИ, оставляя свои рабочие места в страхе быть замененными.",
    3: "Первый мудрец из будущего открывает истину: ИИ не заменяет, а дополняет. Человек и машина работают в гармонии, усиливая друг друга.",
    4: "Демонстрация божественного синергизма показывает, как навыки человека и ИИ объединяются, создавая силу, превышающую сумму частей.",
    5: "Великое откровение рождения новых профессий: AI Engineers, Prompt Engineers, ML Ops - роли, которых не существовало, но которые теперь востребованы.",
    6: "Священная статистика открывается во всей красе: 340% рост спроса, 87% внедрение, 50-80% рост зарплат. Числа становятся божественным светом.",
    7: "Второй мудрец учит пути специализации, показывая, как человеческие навыки становятся еще более ценными в эпоху ИИ.",
    8: "Третий мудрец возглавляет творческую революцию, где ИИ освобождает людей для высокоуровневого мышления и инноваций.",
    9: "Момент великого прозрения, когда страх трансформируется в силу, а разработчики осознают свой истинный потенциал в партнерстве с ИИ.",
    10: "Наступление новой эры симбиоза, где человек и ИИ создают технологические чудеса в совершенной гармонии под благословением мудрецов."
  };
  return descriptions[sceneId] || "";
}

// Основная функция генерации комикса
async function generateVibeCodingComicMyth1() {
  console.log('📖 Начинаем создание комикса "Библия Вайп-Кодера" - Миф #1...');
  
  // Создаем директорию для сохранения
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
  const outputDir = path.join(process.cwd(), 'output', 'vibecoding-comic-myth1', `comic_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Загружаем референсное изображение
  console.log('📸 Загружаем референсное изображение...');
  const referenceImageBase64 = await loadImageAsBase64(referencePhotoPath);
  
  const generatedScenes = [];
  
  // Генерируем каждую сцену с тремя вариантами
  for (let i = 0; i < comicStoryFrames.length; i++) {
    const scene = comicStoryFrames[i];
    console.log(`🎬 [${i + 1}/${comicStoryFrames.length}] Создаем сцену: ${scene.title}...`);
    
    const sceneVariants = [];
    
    // Генерируем 3 варианта для каждой сцены
    for (let variantIndex = 0; variantIndex < scene.prompts.length; variantIndex++) {
      const prompt = scene.prompts[variantIndex];
      console.log(`   🎨 Вариант ${variantIndex + 1}/3...`);
      
      try {
        const output = await replicate.run(
          "black-forest-labs/flux-kontext-max",
          {
            input: {
              prompt: prompt,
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
        const filename = `scene_${scene.id.toString().padStart(2, '0')}_variant_${variantIndex + 1}_${scene.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}.jpg`;
        const filepath = path.join(outputDir, filename);
        
        await downloadImage(output, filepath);
        
        sceneVariants.push({
          variantId: variantIndex + 1,
          filename: filename,
          path: filepath
        });
        
        console.log(`   ✅ Вариант ${variantIndex + 1} сохранен`);
        
        // Пауза между вариантами
        if (variantIndex < scene.prompts.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
        
      } catch (error) {
        console.error(`   ❌ Ошибка при генерации варианта ${variantIndex + 1}:`, error);
      }
    }
    
    generatedScenes.push({
      id: scene.id,
      title: scene.title,
      variants: sceneVariants
    });
    
    console.log(`✅ Сцена ${scene.id} "${scene.title}" завершена (${sceneVariants.length}/3 вариантов)`);
    
    // Пауза между сценами
    if (i < comicStoryFrames.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  
  // Создаем HTML галерею комикса
  console.log('📄 Создаем HTML галерею комикса...');
  const htmlContent = createComicHTMLGallery(generatedScenes, outputDir);
  const htmlPath = path.join(outputDir, 'vibecoding_comic_myth1_gallery.html');
  await fs.writeFile(htmlPath, htmlContent);
  
  console.log('🎉 Комикс "Библия Вайп-Кодера" - Миф #1 создан!');
  console.log(`📁 Папка с результатами: ${outputDir}`);
  console.log(`🌐 HTML галерея: ${htmlPath}`);
  console.log(`📊 Создано сцен: ${generatedScenes.length}/10`);
  console.log(`📊 Общее количество кадров: ${generatedScenes.reduce((sum, scene) => sum + scene.variants.length, 0)}/30`);
  
  return { outputDir, htmlPath, generatedScenes };
}

// Запуск генерации комикса
generateVibeCodingComicMyth1().catch(console.error);
