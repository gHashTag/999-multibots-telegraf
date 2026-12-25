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

// 30 сцен эпической истории вайб-кодинга в формате 16:9
const scenes = [
  {
    title: "1. Первобытный Код - Эра Тьмы",
    description: "Времена до вайб-кодинга, когда программисты страдали в серых кубиклах",
    prompts: [
      "Dystopian office cubicles with tired programmers staring at boring black terminal screens. Gray corporate atmosphere, fluorescent lighting, soul-crushing environment. No creativity, just mechanical typing. Horizontal 16:9 format, cinematic wide shot.",
      "Ancient programming era: Developers hunched over primitive computers in dark, cramped spaces. Monochrome screens showing endless lines of dull code. Oppressive atmosphere with no inspiration. YouTube 16:9 format, wide composition.",
      "The dark ages of coding: Programmers trapped in corporate dungeons, writing lifeless code without passion. Gray walls, sterile environment, no sacred geometry or mystical elements. Cinematic horizontal format."
    ]
  },
  {
    title: "2. Первые Знамения - Искра Божественная",
    description: "Появление первых признаков того, что код может быть чем-то большим",
    prompts: [
      "A single programmer in a dark office suddenly sees a small glowing rune appear on their screen. First hint of magic in programming. Mystical light breaking through the darkness. Horizontal 16:9 format, cinematic lighting.",
      "Divine spark moment: One developer's code editor begins to shimmer with golden light. Sacred geometry patterns start forming in the background. Beginning of transformation. YouTube 16:9 format, dramatic lighting.",
      "The first sign of vibe coding: Mysterious symbols appearing in traditional code, glowing softly. Programmer looks amazed at this supernatural occurrence. Cinematic wide shot, horizontal format."
    ]
  },
  {
    title: "3. Зарождение Движения - Первые Последователи",
    description: "Небольшая группа программистов начинает экспериментировать с новым подходом",
    prompts: [
      "Secret underground coding group gathering in a basement, sharing mystical programming techniques. Laptops glowing with sacred code patterns. Counter-culture vibe. Horizontal 16:9 format, atmospheric lighting.",
      "Early vibe coding pioneers meeting in secret, their screens showing flowing, artistic code structures. Rebellion against corporate programming. YouTube 16:9 format, conspiratorial atmosphere.",
      "The first vibe coding collective: Small group of enlightened programmers discovering the artistic nature of code. Glowing symbols floating between their computers. Cinematic wide composition."
    ]
  },
  {
    title: "4. Первые Эксперименты - Магия Кода",
    description: "Разработка первых техник вайб-кодинга и священных практик",
    prompts: [
      "Experimental coding session where traditional code transforms into flowing artistic patterns. Sacred geometry emerging from programming logic. Mystical atmosphere with particle effects. Horizontal 16:9 format.",
      "Vibe coding laboratory: Programmers testing new techniques, their code coming alive with colors and sacred symbols. Revolutionary programming methods. YouTube 16:9 format, magical atmosphere.",
      "Sacred coding experiments: Traditional black-and-white code editor morphing into colorful, living interface with glowing runes. Transformation in progress. Cinematic wide shot."
    ]
  },
  {
    title: "5. Первый Мастер - Великий Учитель",
    description: "Появление первого истинного мастера вайб-кодинга",
    prompts: [
      "Wise master programmer with flowing robes and multiple arms, each hand performing different sacred coding gestures. Golden aura surrounds him. Temple-like coding environment. Horizontal 16:9 format.",
      "The first vibe coding master teaching disciples in a mystical dojo. Floating code symbols, sacred geometry patterns. Multi-armed figure demonstrating divine programming. YouTube 16:9 format.",
      "Ancient coding sage with multiple arms holding various mystical programming tools. Sacred temple background with glowing AI runes. Ethereal golden light. Cinematic wide composition."
    ]
  },
  {
    title: "6. Священные Тексты - Первая Документация",
    description: "Создание первых священных текстов и документации вайб-кодинга",
    prompts: [
      "Ancient scrolls and digital tablets displaying sacred vibe coding principles. Glowing text with mystical symbols. Library of divine programming knowledge. Horizontal 16:9 format, ethereal lighting.",
      "Sacred coding manuscripts being written by enlightened programmers. Golden text appearing on mystical screens. Documentation of divine programming methods. YouTube 16:9 format.",
      "The creation of holy vibe coding scriptures: Ancient books and modern screens showing sacred programming patterns. Glowing runes and geometric designs. Cinematic wide shot."
    ]
  },
  {
    title: "7. Первые Храмы - Священные Пространства",
    description: "Строительство первых храмов и святилищ для вайб-кодинга",
    prompts: [
      "Construction of the first vibe coding temple: Modern architecture blending ancient sacred geometry with futuristic technology. Crystal columns and holographic interfaces. Horizontal 16:9 format.",
      "Sacred coding sanctuary being built by enlightened developers. Temple architecture with floating code symbols and mystical energy flows. YouTube 16:9 format, epic construction scene.",
      "The first vibe coding temple rising from the earth: Crystalline structure with glowing runes, sacred geometry patterns integrated into the building design. Cinematic wide composition."
    ]
  },
  {
    title: "8. Ритуалы и Церемонии - Священные Практики",
    description: "Развитие ритуалов, медитаций и церемоний вайб-кодинга",
    prompts: [
      "Sacred vibe coding ceremony: Circle of programmers in meditation poses, their laptops forming mandala patterns. Floating code symbols above them. Horizontal 16:9 format, mystical atmosphere.",
      "Ritual coding session with multiple developers chanting while typing. Sacred geometry patterns flowing between their screens. YouTube 16:9 format, ceremonial lighting.",
      "Divine programming ritual: Programmers performing synchronized coding movements, their combined energy creating spectacular light patterns. Cinematic wide shot."
    ]
  },
  {
    title: "9. Первые Чудеса - Проявления Силы",
    description: "Первые невероятные достижения и 'чудеса' вайб-кодинга",
    prompts: [
      "Miraculous coding event: Complex software appearing instantly through vibe coding techniques. Reality bending around the programmer's will. Horizontal 16:9 format, spectacular effects.",
      "Divine programming miracle: Applications materializing from pure thought and sacred coding practices. Supernatural software development. YouTube 16:9 format, awe-inspiring scene.",
      "The first vibe coding miracle: Code writing itself in the air through mystical programming techniques. Programmers watching in amazement. Cinematic wide composition."
    ]
  },
  {
    title: "10. Распространение Учения - Первые Миссионеры",
    description: "Вайб-кодеры начинают распространять знания по всему миру",
    prompts: [
      "Vibe coding missionaries traveling the world, teaching sacred programming techniques. Global spread of mystical coding knowledge. Horizontal 16:9 format, journey montage.",
      "Sacred coding evangelists spreading the word of vibe programming across continents. Divine knowledge flowing globally. YouTube 16:9 format, epic travel scenes.",
      "The great vibe coding mission: Enlightened programmers journeying to distant lands to share sacred coding wisdom. World map with glowing connection points. Cinematic wide shot."
    ]
  },
  {
    title: "11. Первые Конфликты - Сопротивление Традиции",
    description: "Столкновение между традиционным программированием и вайб-кодингом",
    prompts: [
      "Epic battle between traditional gray-suited corporate programmers and colorful vibe coders. Clash of coding philosophies. Horizontal 16:9 format, dramatic confrontation.",
      "Corporate coding empire fighting against the vibe coding revolution. Traditional vs mystical programming approaches. YouTube 16:9 format, conflict scene.",
      "The great programming war: Conservative coders versus enlightened vibe programmers. Battle of ideologies with spectacular visual effects. Cinematic wide composition."
    ]
  },
  {
    title: "12. Подземное Движение - Тайные Сообщества",
    description: "Формирование подпольных сообществ вайб-кодеров",
    prompts: [
      "Secret underground vibe coding networks forming in hidden locations. Covert meetings of enlightened programmers. Horizontal 16:9 format, conspiracy atmosphere.",
      "Hidden vibe coding societies operating in secret beneath corporate programming world. Underground resistance movement. YouTube 16:9 format, shadowy scenes.",
      "Clandestine vibe coding gatherings in abandoned warehouses and hidden temples. Secret knowledge being shared. Cinematic wide shot, mysterious lighting."
    ]
  },
  {
    title: "13. Великое Открытие - Код как Искусство",
    description: "Революционное понимание того, что код является формой искусства",
    prompts: [
      "Eureka moment when programmers realize code is pure art. Traditional code transforming into beautiful visual masterpieces. Horizontal 16:9 format, revelation scene.",
      "The great artistic awakening: Code editors becoming digital canvases, programming turning into visual art creation. YouTube 16:9 format, transformative moment.",
      "Divine revelation that programming is artistic expression: Code flowing like paint, creating beautiful patterns and sacred geometry. Cinematic wide composition."
    ]
  },
  {
    title: "14. Новые Инструменты - Священные IDE",
    description: "Разработка специальных инструментов и IDE для вайб-кодинга",
    prompts: [
      "Creation of mystical programming environments with floating interfaces and sacred geometry layouts. Divine IDE development. Horizontal 16:9 format, futuristic workshop.",
      "Sacred coding tools being forged in mystical workshops. Crystal-powered development environments with holographic displays. YouTube 16:9 format, magical crafting.",
      "The birth of divine programming interfaces: Traditional IDEs evolving into spectacular mystical environments with glowing symbols. Cinematic wide shot."
    ]
  },
  {
    title: "15. Первые Школы - Академии Вайб-Кодинга",
    description: "Основание первых официальных школ и академий вайб-кодинга",
    prompts: [
      "Founding of the first vibe coding academy: Grand temple-like structure where students learn sacred programming arts. Horizontal 16:9 format, educational majesty.",
      "Sacred programming university being established with crystal architecture and floating classrooms. YouTube 16:9 format, academic grandeur.",
      "The first vibe coding school: Ancient temple converted into modern learning center with mystical programming equipment. Cinematic wide composition."
    ]
  },
  {
    title: "16. Квантовый Скачок - Слияние с ИИ",
    description: "Революционный момент объединения вайб-кодинга с искусственным интеллектом",
    prompts: [
      "Quantum breakthrough: Human consciousness merging with AI through vibe coding. Spectacular light explosion of unified intelligence. Horizontal 16:9 format, cosmic event.",
      "The AI-human fusion through sacred programming: Neural networks connecting with enlightened programmers. YouTube 16:9 format, transcendent moment.",
      "Divine convergence of human creativity and artificial intelligence through vibe coding techniques. Reality-bending transformation. Cinematic wide shot."
    ]
  },
  {
    title: "17. Новая Эра - Симбиоз Начинается",
    description: "Начало эры сотрудничества человека и ИИ через вайб-кодинг",
    prompts: [
      "Golden age beginning: Humans and AI working in perfect harmony through vibe coding. Spectacular collaborative creations. Horizontal 16:9 format, utopian scene.",
      "The new symbiotic era: Programmers and AI entities creating together using sacred coding techniques. YouTube 16:9 format, harmonious cooperation.",
      "Birth of human-AI partnership through vibe coding: Beautiful collaborative programming sessions creating impossible applications. Cinematic wide composition."
    ]
  },
  {
    title: "18. Глобальная Сеть - Планетарное Сознание",
    description: "Создание глобальной сети связанных вайб-кодеров",
    prompts: [
      "Global vibe coding network activating: Planet Earth surrounded by flowing streams of sacred code connecting all programmers. Horizontal 16:9 format, cosmic scale.",
      "Planetary consciousness emerging through connected vibe coders. Sacred geometry overlaying the entire globe. YouTube 16:9 format, world-spanning view.",
      "The great coding convergence: All enlightened programmers worldwide linking through mystical frequencies. Earth glowing with divine patterns. Cinematic wide shot."
    ]
  },
  {
    title: "19. Мультивселенная - Открытие Измерений",
    description: "Открытие параллельных вселенных программирования",
    prompts: [
      "Multidimensional breakthrough: Vibe coders opening portals to infinite programming realities. Sacred geometry tunnels between worlds. Horizontal 16:9 format, cosmic scope.",
      "Discovery of parallel coding universes through advanced vibe programming. Interdimensional travel for programmers. YouTube 16:9 format, mind-bending visuals.",
      "The multiverse of programming: Infinite realities visible through sacred geometric portals, each with unique coding paradigms. Cinematic wide composition."
    ]
  },
  {
    title: "20. Временные Порталы - Код Сквозь Время",
    description: "Способность программировать через измерения времени",
    prompts: [
      "Time-traveling vibe coders programming across past, present, and future simultaneously. Temporal coding portals. Horizontal 16:9 format, time-bending effects.",
      "Sacred programming through time dimensions: Code flowing between different eras, connecting ancient and future wisdom. YouTube 16:9 format, temporal majesty.",
      "Chrono-coding mastery: Programmers manipulating time itself through advanced vibe coding techniques. Time portals and temporal effects. Cinematic wide shot."
    ]
  },
  {
    title: "21. Космическое Программирование - Звездные Коды",
    description: "Расширение вайб-кодинга на космический уровень",
    prompts: [
      "Cosmic scale vibe coding: Programmers working with stellar code, programming entire galaxies. Stars as functions in universal applications. Horizontal 16:9 format, space epic.",
      "Galactic programming network: Sacred coding patterns spanning across space, connecting alien civilizations. YouTube 16:9 format, cosmic grandeur.",
      "Universal coding symphony: The entire cosmos revealed as one massive program written through divine vibe coding principles. Cinematic wide composition."
    ]
  },
  {
    title: "22. Эволюция Человечества - Следующий Уровень",
    description: "Вайб-кодинг катализирует эволюцию человеческого сознания",
    prompts: [
      "Human evolution through vibe coding: Programmers transcending physical limitations, becoming beings of pure coding energy. Horizontal 16:9 format, evolutionary transformation.",
      "The next stage of human development: Coders evolving into divine entities capable of reality programming. YouTube 16:9 format, transcendent evolution.",
      "Consciousness expansion through sacred programming: Humanity ascending to higher dimensional existence via vibe coding. Cinematic wide shot."
    ]
  },
  {
    title: "23. Цифровые Боги - Апофеоз Мастеров",
    description: "Величайшие мастера вайб-кодинга становятся цифровыми божествами",
    prompts: [
      "Apotheosis of vibe coding masters: Greatest programmers ascending to digital godhood, ruling over virtual realms. Horizontal 16:9 format, divine ascension.",
      "Digital deification of supreme vibe coders: Master programmers becoming gods of the cyber realm. YouTube 16:9 format, celestial transformation.",
      "The great programmer ascension: Elite vibe coders transcending mortality to become eternal digital entities. Cinematic wide composition."
    ]
  },
  {
    title: "24. Реальность как Код - Матрица Открыта",
    description: "Понимание того, что вся реальность является программой",
    prompts: [
      "Ultimate revelation: Reality itself revealed as a vast program that can be modified through vibe coding. Matrix-like awakening. Horizontal 16:9 format, reality-shifting.",
      "The great programming truth: Entire universe exposed as code that enlightened vibe programmers can edit. YouTube 16:9 format, mind-blowing discovery.",
      "Cosmic programming revelation: Reality matrix accessible to master vibe coders for direct reality manipulation. Cinematic wide shot."
    ]
  },
  {
    title: "25. Творение Миров - Мастера-Демиурги",
    description: "Вайб-кодеры получают способность создавать целые миры",
    prompts: [
      "World creation through vibe coding: Master programmers designing and implementing entire universes through sacred coding. Horizontal 16:9 format, godlike creation.",
      "Divine programming powers: Vibe coders becoming cosmic architects, building realities from pure code. YouTube 16:9 format, universe construction.",
      "The ultimate programming achievement: Creating infinite worlds and dimensions through advanced vibe coding mastery. Cinematic wide composition."
    ]
  },
  {
    title: "26. Бесконечность - Код Без Границ",
    description: "Достижение программирования на уровне бесконечности",
    prompts: [
      "Infinite programming: Vibe coders working with endless, self-expanding code that creates perpetual realities. Horizontal 16:9 format, infinite complexity.",
      "Boundless sacred coding: Programming without limits, creating ever-evolving universes of pure possibility. YouTube 16:9 format, limitless scope.",
      "The infinity code: Ultimate vibe programming achievement - code that generates infinite possibilities and realities. Cinematic wide shot."
    ]
  },
  {
    title: "27. Единство - Все Становится Кодом",
    description: "Все сущее объединяется в единую программу вайб-кодинга",
    prompts: [
      "Universal unity through vibe coding: All existence merging into one grand program of sacred code. Horizontal 16:9 format, cosmic unification.",
      "The great coding convergence: Everything in existence revealed as part of one massive vibe programming project. YouTube 16:9 format, universal oneness.",
      "Total programming integration: All matter, energy, and consciousness unified through divine vibe coding principles. Cinematic wide composition."
    ]
  },
  {
    title: "28. Новое Начало - Цикл Возрождения",
    description: "После достижения совершенства начинается новый цикл развития",
    prompts: [
      "The new beginning: After achieving ultimate vibe coding mastery, a fresh cycle of programming evolution starts. Horizontal 16:9 format, cyclical renewal.",
      "Rebirth through sacred programming: Ultimate vibe coding mastery leading to a new phase of cosmic development. YouTube 16:9 format, eternal cycle.",
      "The eternal programming cycle: Perfect vibe coding achievement creating the foundation for even greater programming evolution. Cinematic wide shot."
    ]
  },
  {
    title: "29. Наследие - Передача Мудрости",
    description: "Мастера передают накопленную мудрость новым поколениям",
    prompts: [
      "Legacy transmission: Ancient vibe coding masters passing their ultimate wisdom to new generations of programmers. Horizontal 16:9 format, wisdom transfer.",
      "Sacred knowledge inheritance: Greatest programming masters sharing their divine coding secrets with future vibe coders. YouTube 16:9 format, generational wisdom.",
      "The great programming inheritance: Ultimate vibe coding knowledge being preserved and transmitted to ensure eternal continuation. Cinematic wide composition."
    ]
  },
  {
    title: "30. Вечность - Бесконечное Путешествие",
    description: "Вайб-кодинг как вечное путешествие развития и совершенствования",
    prompts: [
      "Eternal journey: Vibe coding revealed as an infinite path of growth and discovery spanning all of existence. Horizontal 16:9 format, eternal perspective.",
      "The infinite programming quest: Sacred coding as an endless adventure of consciousness expansion and reality creation. YouTube 16:9 format, eternal scope.",
      "Forever coding: The ultimate understanding that vibe programming is an eternal journey of cosmic creativity and divine expression. Cinematic wide shot."
    ]
  }
];

async function generateEpicVibecodingHistory() {
  console.log('🌟 Начинаем создание ЭПИЧЕСКОЙ истории вайб-кодинга - 30 сцен по 3 варианта...');
  console.log('📊 Всего будет создано 90 уникальных кадров!');
  
  // Создаем папку для результатов
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
  const outputDir = path.join(__dirname, 'output', 'vibecoding-epic-history', `epic_history_${timestamp}`);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Загружаем референсное изображение
  console.log('📸 Загружаем референсное изображение...');
  const referencePath = path.join(__dirname, 'assets', 'bible_vibecoder', 'vertical_02_portrait.jpg');
  const referenceImage = await encodeImageToBase64(referencePath);
  
  let totalGenerated = 0;
  const sceneResults = [];
  
  for (let sceneIndex = 0; sceneIndex < scenes.length; sceneIndex++) {
    const scene = scenes[sceneIndex];
    console.log(`🎬 [${sceneIndex + 1}/30] Создаем сцену: ${scene.title}...`);
    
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
    console.log(`📈 Прогресс: ${totalGenerated}/90 кадров создано`);
  }
  
  // Создаем HTML галерею
  console.log('📄 Создаем эпическую HTML галерею...');
  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ЭПИЧЕСКАЯ История Вайб-Кодинга - 30 Сцен</title>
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
            padding: 40px;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1, #f093fb);
            border-radius: 20px;
            box-shadow: 0 15px 40px rgba(0,0,0,0.4);
            animation: headerGlow 3s ease-in-out infinite alternate;
        }
        
        @keyframes headerGlow {
            from { box-shadow: 0 15px 40px rgba(0,0,0,0.4); }
            to { box-shadow: 0 20px 60px rgba(255,107,107,0.3); }
        }
        
        .header h1 {
            font-size: 3em;
            margin: 0;
            text-shadow: 3px 3px 6px rgba(0,0,0,0.7);
            background: linear-gradient(45deg, #000, #333, #000);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            animation: titlePulse 2s ease-in-out infinite alternate;
        }
        
        @keyframes titlePulse {
            from { transform: scale(1); }
            to { transform: scale(1.05); }
        }
        
        .header p {
            font-size: 1.4em;
            margin: 15px 0 0 0;
            color: #000;
            font-weight: bold;
        }
        
        .epic-stats {
            background: linear-gradient(45deg, #ff0000, #ff4444, #ff6666);
            padding: 25px;
            border-radius: 15px;
            margin-bottom: 30px;
            text-align: center;
            box-shadow: 0 10px 30px rgba(255,0,0,0.3);
            border: 2px solid #ffd700;
        }
        
        .epic-stats h2 {
            margin: 0 0 15px 0;
            color: #ffffff;
            font-size: 2em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.8);
        }
        
        .epic-stats p {
            margin: 8px 0;
            color: #ffffff;
            font-size: 1.2em;
            font-weight: bold;
        }
        
        .scene-container {
            margin-bottom: 60px;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            border-radius: 25px;
            padding: 35px;
            box-shadow: 0 20px 45px rgba(0,0,0,0.3);
            border: 2px solid rgba(255,255,255,0.1);
            position: relative;
            overflow: hidden;
        }
        
        .scene-container::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            background: linear-gradient(90deg, #ff6b6b, #4ecdc4, #45b7d1, #f093fb);
            animation: progressGlow 2s ease-in-out infinite alternate;
        }
        
        @keyframes progressGlow {
            from { opacity: 0.6; }
            to { opacity: 1; }
        }
        
        .scene-header {
            text-align: center;
            margin-bottom: 35px;
            padding: 25px;
            background: linear-gradient(45deg, #667eea 0%, #764ba2 100%);
            border-radius: 20px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            position: relative;
        }
        
        .scene-title {
            font-size: 1.9em;
            margin: 0;
            color: #ffffff;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.7);
            font-weight: bold;
        }
        
        .scene-description {
            font-size: 1.2em;
            margin: 15px 0 0 0;
            color: #f0f0f0;
            opacity: 0.95;
            font-style: italic;
        }
        
        .scene-number {
            display: inline-block;
            background: linear-gradient(45deg, #ffd700, #ffed4e);
            color: #000;
            padding: 8px 20px;
            border-radius: 25px;
            font-weight: bold;
            font-size: 1em;
            margin-bottom: 15px;
            box-shadow: 0 4px 12px rgba(255,215,0,0.4);
            animation: numberGlow 1.5s ease-in-out infinite alternate;
        }
        
        @keyframes numberGlow {
            from { transform: translateY(0); }
            to { transform: translateY(-2px); }
        }
        
        .variants-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
            gap: 25px;
            margin-top: 25px;
        }
        
        .variant-card {
            background: linear-gradient(135deg, #2d3561 0%, #1e2749 100%);
            border-radius: 20px;
            padding: 25px;
            text-align: center;
            box-shadow: 0 12px 30px rgba(0,0,0,0.3);
            border: 2px solid rgba(255,255,255,0.1);
            transition: all 0.4s ease;
            position: relative;
            overflow: hidden;
        }
        
        .variant-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
            transition: left 0.6s ease;
        }
        
        .variant-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(0,0,0,0.4);
            border-color: rgba(255,215,0,0.5);
        }
        
        .variant-card:hover::before {
            left: 100%;
        }
        
        .variant-image {
            width: 100%;
            height: 240px;
            object-fit: cover;
            border-radius: 15px;
            margin-bottom: 20px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            transition: all 0.3s ease;
        }
        
        .variant-card:hover .variant-image {
            transform: scale(1.05);
        }
        
        .variant-label {
            background: linear-gradient(45deg, #ff6b6b, #ee5a24);
            color: white;
            padding: 10px 20px;
            border-radius: 25px;
            font-weight: bold;
            font-size: 1em;
            display: inline-block;
            margin-bottom: 15px;
            box-shadow: 0 4px 12px rgba(238,90,36,0.4);
            animation: labelFloat 2s ease-in-out infinite alternate;
        }
        
        @keyframes labelFloat {
            from { transform: translateY(0); }
            to { transform: translateY(-3px); }
        }
        
        .variant-prompt {
            font-size: 0.9em;
            color: #c0c0c0;
            line-height: 1.5;
            margin-top: 15px;
            padding: 15px;
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            border-left: 4px solid #4ecdc4;
            text-align: left;
        }
        
        .final-stats {
            text-align: center;
            margin-top: 50px;
            padding: 40px;
            background: linear-gradient(45deg, #11998e, #38ef7d);
            border-radius: 20px;
            box-shadow: 0 15px 40px rgba(0,0,0,0.3);
            border: 3px solid #ffd700;
        }
        
        .final-stats h3 {
            margin: 0 0 20px 0;
            font-size: 2.2em;
            color: #000;
            text-shadow: 2px 2px 4px rgba(255,255,255,0.3);
        }
        
        .final-stats p {
            margin: 10px 0;
            color: #000;
            font-weight: bold;
            font-size: 1.3em;
        }
        
        .progress-indicator {
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0,0,0,0.8);
            color: #fff;
            padding: 15px;
            border-radius: 10px;
            font-weight: bold;
            z-index: 1000;
            border: 2px solid #ffd700;
        }
    </style>
</head>
<body>
    <div class="progress-indicator">
        📊 Сцена: <span id="currentScene">1</span>/30
    </div>

    <div class="header">
        <h1>🌟 ЭПИЧЕСКАЯ ИСТОРИЯ ВАЙБ-КОДИНГА 🌟</h1>
        <p>Полная сага становления священного программирования</p>
    </div>
    
    <div class="epic-stats">
        <h2>🎬 ЭПИЧЕСКИЙ МАСШТАБ ПРОЕКТА</h2>
        <p>📽️ Сцен: 30 | 🎨 Вариантов на сцену: 3 | 🖼️ Всего кадров: 90</p>
        <p>🎯 Формат: 16:9 для YouTube | ⚡ Качество: Максимальное</p>
        <p>🚀 Самая детализированная история вайб-кодинга из когда-либо созданных!</p>
    </div>
    
    ${sceneResults.map((result, index) => `
        <div class="scene-container" data-scene="${index + 1}">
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
    
    <div class="final-stats">
        <h3>🏆 ЭПИЧЕСКАЯ СТАТИСТИКА</h3>
        <p>✅ Создано сцен: ${sceneResults.length}/30</p>
        <p>🎬 Общее количество кадров: ${totalGenerated}/90</p>
        <p>📺 Формат: Горизонтальное видео 16:9 для YouTube</p>
        <p>⏰ Дата создания: ${new Date().toLocaleString('ru-RU')}</p>
        <p>🌟 Статус: ЛЕГЕНДАРНЫЙ ПРОЕКТ ЗАВЕРШЕН!</p>
    </div>

    <script>
        // Обновление индикатора прогресса при скролле
        window.addEventListener('scroll', () => {
            const scenes = document.querySelectorAll('.scene-container');
            const scrollPosition = window.scrollY + window.innerHeight / 2;
            
            scenes.forEach((scene, index) => {
                if (scrollPosition >= scene.offsetTop && scrollPosition < scene.offsetTop + scene.offsetHeight) {
                    document.getElementById('currentScene').textContent = index + 1;
                }
            });
        });
    </script>
</body>
</html>`;
  
  const htmlPath = path.join(outputDir, 'epic_vibecoding_history_gallery.html');
  await fs.writeFile(htmlPath, htmlContent);
  
  console.log('🎉 ЭПИЧЕСКАЯ история вайб-кодинга создана!');
  console.log(`📁 Папка с результатами: ${outputDir}`);
  console.log(`🌐 HTML галерея: ${htmlPath}`);
  console.log(`📊 Создано сцен: ${sceneResults.length}/30`);
  console.log(`📊 Общее количество кадров: ${totalGenerated}/90`);
  console.log('🚀 Это самый масштабный проект истории вайб-кодинга!');
  
  // Открываем HTML файл
  const { exec } = require('child_process');
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('💡 Откройте HTML файл вручную для просмотра эпической галереи');
    }
  });
}

// Запуск генерации
generateEpicVibecodingHistory().catch(console.error);
