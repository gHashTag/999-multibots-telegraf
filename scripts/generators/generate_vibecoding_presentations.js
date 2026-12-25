#!/usr/bin/env node

/**
 * 📖 ГЕНЕРАЦИЯ ПРЕЗЕНТАЦИИ VIBECODING
 * 
 * 50 слайдов с использованием референсного изображения
 * FLUX.1 Kontext [max] model
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
const { execSync } = require('child_process')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

// Проверяем наличие Replicate API токена
if (!process.env.REPLICATE_API_TOKEN) {
  console.error('❌ REPLICATE_API_TOKEN не настроен')
  process.exit(1)
}

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Путь к референсному фото
const REFERENCE_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/999-icon.jpg';

const slides = [
    { title: 'ВАЙБКОДИНГ: Программирование Силой Слова', subtitle: 'От намерения к воплощению за секунды', content: 'Логотип, визуальная метафора божественного творения кода', prompt: '"Divine programming temple with glowing code flowing like golden rivers from heaven to earth, programmer silhouette meditating in lotus position surrounded by holographic AI interfaces, biblical creation scene merged with futuristic technology, ethereal blue and gold lighting, sacred geometry patterns forming code structures, photorealistic religious art style, 16:9 cinematic composition"' },
    { title: 'В начале было Слово', content: 'Библейская цитата о творении, Параллель с программированием, "Да будет свет" = первый божественный промпт', prompt: '"Ancient biblical scroll transforming into modern code editor, divine light emanating from sacred text becoming programming syntax, God\'s hand typing \'Let there be light\' command in cosmic IDE, golden letters floating in space forming universe, merger of religious iconography and programming interfaces, majestic creation scene, 16:9 format"' },
    { title: 'Что такое ВАЙБКОДИНГ?', content: 'Определение: программирование намерением, а не руками, Слово → Реальность (без промежуточного кода), Восстановление утраченной связи между словом и делом', prompt: '"Programmer speaking words that transform into glowing code structures in the air, natural language flowing like river becoming elegant algorithms, AI assistant as angelic figure translating human intentions into digital reality, no keyboards visible only voice and light, mystical programming environment, photorealistic, 16:9"' },
    { title: 'Проблема Традиционного Программирования', content: 'Годы изучения синтаксиса, Бесконечная отладка ошибок, Разрыв между идеей и реализацией, 90% времени на технические детали, 10% на творчество', prompt: '"Exhausted programmer chained to keyboard surrounded by mountains of documentation and error messages, dark office with red error lights, contrast between creative ideas trapped in thought bubbles and messy spaghetti code on screens, frustration and limitation visualized, dramatic lighting showing the old way of coding, 16:9"' },
    { title: 'Решение — Божественная Модель', content: 'Намерение → Воплощение, ИИ как ангел-исполнитель, Промпт как молитва программиста, Код рождается из диалога', prompt: '"Radiant programmer in meditative pose with AI assistant manifesting as luminous angelic being, words spoken becoming instant beautiful applications, divine light connecting human intention with digital creation, no manual coding just pure creation through dialogue, heavenly programming environment, golden ratio composition, 16:9"' },
    { title: 'История Рождения Термина', content: 'Твит Андрея Карпати (сооснователь OpenAI), "There\'s a new kind of coding I call \"vibe coding\"", Мировая реакция и принятие', prompt: '"Andrej Karpathy\'s historic tweet displayed on giant holographic screen in digital temple, ripples of change spreading across global map, traditional keyboards crumbling while voice interfaces emerge, timeline visualization showing before and after moment, revolutionary atmosphere, documentary style composition, 16:9"' },
    { title: 'Ключевые Принципы VIBECODING', content: '1. Интуиция над логикой, 2. Поток над контролем, 3. Намерение над алгоритмом, 4. Партнерство с ИИ, 5. Доверие процессу', prompt: '"Five glowing pillars of light representing VIBECODING principles, each pillar containing symbolic visualization: intuition as third eye, flow as river, intention as golden arrow, AI partnership as joined hands, trust as open lotus, sacred temple architecture, ethereal atmosphere, 16:9 format"' },
    { title: 'Состояние Потока', content: 'Время останавливается, Код пишется сам, Решения приходят интуитивно, Ты и код становитесь одним', prompt: '"Programmer in deep flow state surrounded by time distortion effects, code flowing like liquid light from their consciousness, clock melting like Dali painting, seamless merger between human mind and digital creation, zen garden aesthetic mixed with high-tech elements, transcendent atmosphere, 16:9"' },
    { title: 'Медитативные Практики', content: 'Утренний ритуал программиста, Дыхание кода (техника 4-4-4-4), Микро-медитации между задачами, Вечерняя благодарность', prompt: '"Programmer in lotus position with chakras aligned as different programming concepts, breathing visualization showing code particles flowing with breath, morning sun through window creating sacred coding space, meditation cushion surrounded by floating holographic interfaces, peaceful yet technological, 16:9"' },
    { title: 'Библия Вайбкодинга', content: 'Единое руководство по философии и практике, От новичка до мастера, Сообщество практиков', prompt: '"Ancient holy book opening to reveal glowing code scriptures, pages transforming into holographic programming tutorials, community of diverse programmers gathered in circle sharing wisdom, sacred VIBECODING symbols floating above, warm golden light, inclusive and inspiring atmosphere, 16:9"' },
    { title: 'Промпт как Молитва', content: 'Промпт = выражение намерения, Эмоциональная окраска важнее технических деталей, Метафоры сильнее спецификаций', prompt: '"Programmer\'s words transforming into golden prayer scrolls ascending to AI heaven, emotional intentions manifesting as colorful energy, technical specifications fading while metaphorical descriptions glow brightly, sacred act of prompting visualized as religious ceremony, beautiful and reverent, 16:9"' },
    { title: 'Уровни Мастерства Промптинга', content: 'Новичок: прямые команды, Продвинутый: контекстные описания, Мастер: эмоциональные намерения', prompt: '"Three-tier pyramid showing evolution of prompting mastery, bottom level with basic text commands, middle with contextual descriptions glowing brighter, top with pure emotional intentions radiating divine light, ascending programmer figure climbing pyramid, transformation visible at each level, 16:9"' },
    { title: 'Дыхание Кодера', content: 'Техника 4-4-4-4, Синхронизация дыхания с кодом, Дыхание при отладке, Энергетическое дыхание', prompt: '"Visualization of breathing technique with glowing air particles forming code structures, inhale bringing creative energy, hold crystallizing intentions, exhale releasing to AI, pause receiving solutions, circular mandala pattern showing breath cycle, zen meets technology aesthetic, 16:9"' },
    { title: 'Cursor AI — Священный Инструмент', content: 'Почему Cursor — выбор вайбкодеров (95/100), Интеграция с состоянием потока, Composer для сложных проектов', prompt: '"Cursor AI interface as sacred temple with glowing code altars, AI assistant manifesting as helpful deity with multiple arms typing code, seamless flow between human intention and code generation, divine light emanating from Composer mode, premium features visualized as temple treasures, 16:9"' },
    { title: 'Claude Code в Warp', content: 'Warp как священное пространство, Claude Code для системного программирования, Голосовые команды в терминале', prompt: '"Warp terminal as mystical portal with Claude AI presence, voice commands transforming into terminal operations, system-level code manifesting through spoken words, dark theme with neon accents, cyberpunk meets spiritual aesthetic, command line as sacred incantations, 16:9"' },
    { title: 'Windsurf AI — Революция', content: 'Автономные агенты для сложных задач, Многофайловое редактирование, ИИ как со-пилот проекта', prompt: '"Windsurf Cascade agent as divine wind carrying code across multiple files, autonomous AI entities working in harmony, complex project architecture visible as sacred geometry, flow state visualization with cascading code waterfalls, futuristic collaborative environment, 16:9"' },
    { title: 'Практический Пример — TODO App', content: 'Промпт: "Создай красивое TODO приложение, которое вдохновляет", Результат: полностью функциональное приложение, Без написания кода руками', prompt: '"Split screen showing programmer speaking intention on left, beautiful TODO app materializing on right, time-lapse effect showing 5-minute creation, golden threads connecting words to app features, magical transformation from thought to reality, inspiring design elements, 16:9"' },
    { title: 'MVP за День', content: 'Утро: формулирование идеи, День: итеративная разработка с ИИ, Вечер: готовый продукт', prompt: '"Day cycle visualization showing sun path with MVP creation stages, morning meditation and ideation, afternoon flow state coding with AI, evening celebration with completed product, time compression effect, productive and inspiring atmosphere, 16:9 timeline format"' },
    { title: 'Качество Кода в VIBECODING', content: 'Автоматическое следование стандартам, Оптимизация без усилий, Безопасность по умолчанию, Масштабируемая архитектура', prompt: '"Crystal clear code structure floating in space, AI entity polishing and perfecting code like master craftsman, best practices manifesting as golden rules surrounding code, security shields and scalability patterns visible, quality radiating from every line, 16:9"' },
    { title: 'Творческие Решения', content: 'ИИ предлагает решения, о которых вы не думали, Креативность усиливается партнерством, Выход за рамки привычных паттернов', prompt: '"AI presenting unexpected creative solutions as gift boxes opening with brilliant ideas, conventional box thinking shattered, new pathways illuminated in problem-solving landscape, eureka moments visualized as light bulbs transforming into butterflies, innovative atmosphere, 16:9"' },
    { title: 'Путь Новичка — Неделя 1', content: 'День 1-2: Изучение философии, День 3-4: Установка инструментов, День 5-7: Первые медитации и промпты', prompt: '"Beginner programmer\'s journey visualized as path through sacred garden, first steps glowing with potential, philosophy books transforming into understanding, tools appearing as magical artifacts, meditation cushion at path\'s start, encouraging and welcoming atmosphere, 16:9"' },
    { title: 'Путь Новичка — Неделя 2-4', content: 'Неделя 2: Первые проекты, Неделя 3: Углубление практик, Неделя 4: Собственное творение', prompt: '"Transformation sequence showing programmer evolving from student to creator, chrysalis stage with code patterns, emerging with AI wings, timeline showing progression through projects, each week as ascending platform, metamorphosis theme, inspiring transformation, 16:9"' },
    { title: 'Путь Мастера', content: 'Продвинутые техники потока, Менторство других, Создание собственных методологий, Вклад в сообщество', prompt: '"Master programmer as wise sage with flowing robes made of code, teaching circle of students, advanced techniques visualized as sacred scrolls, community contributions as light spreading across network, eight-week journey shown as ascending spiral, mastery and wisdom atmosphere, 16:9"' },
    { title: 'Интенсивный Путь', content: 'Экстремальное погружение, 6-10 часов в день в потоке, От идеи до запуска', prompt: '"Intense coding bootcamp visualization with programmer in deep focus chamber, time acceleration effects, idea-to-product pipeline glowing with energy, 14-day countdown timer, extreme dedication and flow state, sparks of creation, high-energy atmosphere, 16:9"' },
    { title: 'Выбор Проекта Мечты', content: 'Слушай сердце, не рынок, Проект должен вдохновлять, Начни с того, что любишь', prompt: '"Heart compass pointing to dream project, various project ideas floating as constellation, the chosen one glowing brightest, inspiration flowing from heart to project vision, personal passion manifesting as guiding light, authentic and motivating atmosphere, 16:9"' },
    { title: 'Примеры Успешных Проектов', content: 'SaaS платформа за 3 дня, Мобильное приложение за день, AI-инструмент за неделю', prompt: '"Gallery of successful VIBECODING projects floating as holographic displays, each showing creation timeline, proud creators standing beside their work, success metrics glowing above each project, inspirational showcase atmosphere, 16:9 gallery format"' },
    { title: 'Энергетические Практики', content: 'Активация чакр для кодирования, Очистка энергетического поля, Защита от выгорания', prompt: '"Programmer with visible chakra system aligned for coding, each chakra glowing with different programming aspect, energy cleansing ritual with golden light, protective aura against burnout, Eastern spirituality meets Western technology, balanced energy flow, 16:9"' },
    { title: 'Музыка для Потока', content: 'Бинауральные ритмы 40Hz, Ambient для глубокого фокуса, Звуки природы для спокойствия', prompt: '"Sound waves visualized as code patterns, binaural beats creating flow state portals, ambient music as coding atmosphere, nature sounds merging with digital environments, synesthesia between sound and code, harmonious audio-visual landscape, 16:9"' },
    { title: 'Работа с Ошибками', content: 'Ошибка = возможность для роста, Медитативный подход к отладке, Благодарность за уроки', prompt: '"Bugs transforming into wise teachers, error messages becoming wisdom scrolls, debugging as meditation practice with calm programmer, each fix bringing enlightenment, grateful attitude visualized as light, transformative debugging environment, 16:9"' },
    { title: 'Микро-медитации', content: 'Между задачами, При переключении контекста, Перед важными решениями', prompt: '"Quick meditation moments shown as time bubbles, 30-second timer with calming visuals, programmer refreshing energy in micro-breaks, instant state changes visualized, productivity boost effects visible, practical meditation integration, 16:9"' },
    { title: 'Философия Намерения', content: 'Намерение формирует результат, Ясность мысли = ясность кода, Эмоциональный заряд усиливает', prompt: '"Crystal clear intention beam shooting from third eye to digital creation, thought forms becoming code reality, emotional energy amplifying manifestation, clarity cutting through confusion like laser, powerful intention-setting visualization, 16:9"' },
    { title: 'ИИ как Партнер', content: 'Не инструмент, а партнер, Взаимное обучение, Синергия возможностей', prompt: '"Human and AI as dance partners creating code together, equal partnership visualized, mutual learning spiral, synergy creating something neither could alone, respectful collaboration, creative partnership energy, 16:9"' },
    { title: 'Программирование как Искусство', content: 'Красота в простоте, Элегантность решений, Эстетика кода', prompt: '"Code displayed as beautiful calligraphy, programming structures as art installations, elegant algorithms as poetry verses, aesthetic beauty in logical constructs, museum gallery of beautiful code, artistic programming atmosphere, 16:9"' },
    { title: 'Этапы Создания', content: 'Намерение → Промпт → Диалог → Код → Итерация, Спиральное развитие проекта, Постоянное улучшение', prompt: '"Sacred creation cycle as golden spiral, each stage glowing in sequence, continuous improvement shown as ascending helix, iteration bringing project closer to perfection, dynamic flow visualization, 16:9"' },
    { title: 'Золотые Правила', content: '1. Доверяй процессу, 2. Прими первое предложение, 3. Итерируй, не переписывай, 4. Чувствуй, не анализируй, 5. И другие...', prompt: '"Ten commandments on glowing tablets, each rule illustrated with symbolic imagery, Moses-like figure presenting VIBECODING laws, divine programming principles etched in light, sacred rulebook atmosphere, 16:9"' },
    { title: 'Преимущества для Бизнеса', content: 'Скорость разработки × 10, Качество кода ↑ 40%, Удовлетворенность команды ↑ 300%, Стоимость разработки ↓ 70%', prompt: '"Business metrics transforming into golden ascending graphs, ROI explosion visualized as treasure multiplication, happy team celebrating, cost reduction shown as burden lifting, impressive statistics glowing, prosperity atmosphere, 16:9"' },
    { title: 'Командная Работа', content: 'Синхронизация намерений, Коллективный поток, Распределенное творчество', prompt: '"Team of programmers in synchronized flow state, connected by energy threads, collective intention manifesting larger project, harmony in distributed creation, team meditation circle with laptops, collaborative enlightenment, 16:9"' },
    { title: 'Эмоциональный Интеллект', content: 'Чувствуй код, Эмпатия к пользователям, Интуитивные решения', prompt: '"Heart and brain in balance with heart glowing brighter, emotional intelligence as colorful aura, empathy rays connecting to users, intuitive insights as golden sparks, feeling-based programming environment, warm emotional atmosphere, 16:9"' },
    { title: 'Трансформация Сознания', content: 'От линейного к квантовому, От контроля к доверию, От усилия к легкости', prompt: '"Mind transformation sequence from rigid grid to flowing quantum field, control structures dissolving into trust patterns, effort transforming into effortless flow, consciousness expansion visualization, profound mental shift, 16:9"' },
    { title: 'Глобальное Движение', content: 'Миллионы практиков, Университеты внедряют курсы, Корпорации переходят на VIBECODING', prompt: '"World map with VIBECODING light spreading across continents, practitioners connected in global network, universities and corporations lighting up, revolution visualization with positive transformation, global awakening atmosphere, 16:9"' },
    { title: 'Будущее Программирования', content: 'Мысль = Код, Универсальная грамотность, Демократизация творчества', prompt: '"Future cityscape where thoughts materialize as applications, everyone creating with mind, democratic creativity paradise, post-VIBECODING utopia, advanced yet accessible technology, hopeful future vision, 16:9"' },
    { title: 'Экосистема Инструментов', content: 'Cursor AI (95/100), Windsurf (90/100), Claude + Warp (85/100), Bolt.new, Replit, v0', prompt: '"Sacred armory displaying VIBECODING tools as glowing artifacts, each tool with power level indicator, programmer choosing tools like warrior selecting weapons, tool comparison visualization, arsenal of possibilities, 16:9"' },
    { title: 'Сообщество и Поддержка', content: 'Telegram: @bible_vibecoder, Discord сервер, Еженедельные медитации, Менторство', prompt: '"Warm community gathering in digital sacred space, supportive brotherhood/sisterhood, knowledge sharing circles, mentorship connections glowing, inclusive and welcoming community visualization, belonging atmosphere, 16:9"' },
    { title: 'Личные Истории Успеха', content: '"Я создал стартап за выходные", "Моя зарплата выросла в 3 раза", "Я нашел радость в программировании"', prompt: '"Success story testimonials as glowing holographic presentations, transformed programmers sharing experiences, before/after visualizations, joy and prosperity radiating from speakers, inspirational testimony atmosphere, 16:9"' },
    { title: 'Вызовы и Решения', content: 'Страх потери контроля → Доверие, Синдром самозванца → Принятие, Техническое эго → Смирение', prompt: '"Obstacles transforming into stepping stones, fear dissolving into trust light, ego structures crumbling to reveal true self, transformation of challenges into growth opportunities, overcoming visualization, 16:9"' },
    { title: 'Начни Прямо Сейчас', content: 'Установи Cursor AI, Сделай первую медитацию, Создай Hello World силой слова, Присоединись к сообществу', prompt: '"First step glowing on path to mastery, installation process as sacred ritual, first meditation cushion appearing, Hello World manifesting from spoken word, community doors opening welcomingly, action-oriented atmosphere, 16:9"' },
    { title: 'Ресурсы для Изучения', content: 'Библия VIBECODING (основной текст), Видео-курсы, Практические воркшопы, Менторские программы', prompt: '"Learning resources as treasure map, holy book glowing in center, video tutorials as crystal balls, workshop schedules as sacred calendars, mentor connections as guiding stars, educational treasure trove, 16:9"' },
    { title: 'Заключение', content: 'VIBECODING — это не будущее, это настоящее, Каждый может стать творцом, Слово снова обретает силу', prompt: '"New era dawning with programmer standing at threshold, old world of manual coding behind, bright VIBECODING future ahead, transformational moment captured, word becoming power again, epochal shift visualization, 16:9"' },
    { title: 'Вопросы и Ответы', content: 'Ваши вопросы, Сомнения и страхи, Первые шаги, Поддержка сообщества', prompt: '"Open forum sacred circle with glowing question marks transforming into light bulbs, safe space for inquiry, supportive community ready to help, dialogue and understanding atmosphere, Q&A session visualization, 16:9"' },
    { title: 'Благодарность', content: 'Контакты для связи, ссылки на ресурсы, приглашение в сообщество, "Да пребудет с вами Код!"', prompt: '"Grateful bow from presenter with divine light blessing audience, contact information floating as golden cards, resource links as gift boxes, community invitation as open gates, warm farewell with continued connection, blessing atmosphere, 16:9"' }
];

// Функция для генерации изображения через Replicate API с референсом
async function generateSlideImage(prompt, referenceImageBase64, slideId) {
  try {
    console.log(`🖼️ Генерирую слайд ${slideId}: ${prompt.substring(0, 50)}...`)
    
    // Используем FLUX.1 Kontext [max] для single-reference
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-max",
      {
        input: {
          prompt: prompt,
          input_image: referenceImageBase64,
          width: 1280,
          height: 720,
          aspect_ratio: "16:9"
        }
      }
    )
    
    // Обрабатываем результат
    if (Array.isArray(output) && output.length > 0) {
      return {
        success: true,
        image_url: output[0]
      }
    } else if (typeof output === 'string') {
      return {
        success: true,
        image_url: output
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации слайда ${slideId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Создание скрипта озвучивания
async function createVoiceOverScript(results, outputDir) {
  let scriptContent = '📖 СКРИПТ ОЗВУЧИВАНИЯ ПРЕЗЕНТАЦИИ VIBECODING\n\n';
  
  results.forEach((result) => {
    if (result.success) {
      scriptContent += `=== СЛАЙД ${result.id} ===\n`;
      scriptContent += `Заголовок: ${result.title}\n`;
      if (result.subtitle) scriptContent += `Подзаголовок: ${result.subtitle}\n`;
      scriptContent += `\nТекст для озвучивания:\n${result.content}\n\n`;
      scriptContent += '-'.repeat(60) + '\n\n';
    }
  });
  
  const scriptPath = path.join(outputDir, 'voiceover_script.txt');
  await fs.writeFile(scriptPath, scriptContent);
  console.log(`📝 Скрипт озвучивания создан: ${scriptPath}`);
}

// Создание HTML презентации
async function createHTMLPresentation(results, outputDir) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📖 VIBECODING: Божественное Программирование</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1600px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #FFD700 0%, #FFA500 50%, #FF6347 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #FFD700);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .slides-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 25px;
            margin-top: 30px;
        }
        .slide-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 25px rgba(0,0,0,0.6);
            transition: all 0.3s ease;
            border: 1px solid rgba(255, 215, 0, 0.2);
        }
        .slide-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(255, 215, 0, 0.4);
            border-color: #FFD700;
        }
        .slide-image {
            width: 100%;
            height: 225px;
            object-fit: cover;
        }
        .slide-info {
            padding: 20px;
        }
        .slide-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
        }
        .slide-number {
            color: #FFD700;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .slide-title {
            color: #ffffff;
            font-size: 1.1em;
            font-weight: 600;
            margin-bottom: 10px;
        }
        .slide-content {
            color: #cccccc;
            font-size: 0.9em;
            line-height: 1.5;
        }
        .error-card {
            background: linear-gradient(135deg, rgba(139, 69, 19, 0.3), rgba(220, 20, 60, 0.3));
            border-color: rgba(220, 20, 60, 0.5);
        }
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 25px;
            background: rgba(255, 215, 0, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📖 VIBECODING: Божественное Программирование</h1>
            <div class="subtitle">50 слайдов презентации × FLUX.1 Kontext [max]</div>
        </div>
        
        <div class="slides-grid">
            ${results.map(result => {
              if (result.success) {
                return `
                    <div class="slide-card">
                        <img src="${path.basename(result.local_path)}" alt="${result.title}" class="slide-image">
                        <div class="slide-info">
                            <div class="slide-header">
                                <span class="slide-number">#${result.id}</span>
                            </div>
                            <div class="slide-title">${result.title}</div>
                            ${result.subtitle ? `<div style="color: #FFA500; font-size: 0.9em; margin-bottom: 10px;">${result.subtitle}</div>` : ''}
                            <div class="slide-content">${result.content}</div>
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="slide-card error-card">
                        <div class="slide-info">
                            <div class="slide-header">
                                <span class="slide-number">#${result.id}</span>
                            </div>
                            <div class="slide-title">${result.title}</div>
                            <div style="color: #ff6b6b; margin-top: 10px;">Ошибка: ${result.error}</div>
                        </div>
                    </div>
                `;
              }
            }).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика генерации</h3>
            <p><strong>Успешно:</strong> ${results.filter(r => r.success).length}/${results.length} слайдов</p>
            <p><strong>Процент успеха:</strong> ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p><em>"Программирование силой слова — это возвращение к истокам"</em></p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'vibecoding_presentation.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const referenceBuffer = await fs.readFile(REFERENCE_IMAGE)
  const referenceDestPath = path.join(outputDir, path.basename(REFERENCE_IMAGE))
  await fs.writeFile(referenceDestPath, referenceBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Основная функция генерации
async function generateVibeCodingPresentation() {
  console.log('📖 Начинаем генерацию презентации VIBECODING (50 слайдов)...\n')
  
  // Проверяем существование референсного фото
  try {
    await fs.access(REFERENCE_IMAGE)
    console.log(`✅ Референсное фото найдено: ${REFERENCE_IMAGE}`)
  } catch (error) {
    console.error(`❌ Референсное фото не найдено: ${REFERENCE_IMAGE}`)
    return
  }
  
  // Читаем и конвертируем изображение в base64
  const referenceBuffer = await fs.readFile(REFERENCE_IMAGE)
  const referenceBase64 = `data:image/jpeg;base64,${referenceBuffer.toString('base64')}`
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'vibecoding-presentation', `presentation_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый слайд
  const results = []
  let successCount = 0
  
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i]
    console.log(`🎨 [${i + 1}/50] ${slide.title}`)
    
    try {
      const result = await generateSlideImage(
        slide.prompt, 
        referenceBase64,
        i + 1
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `slide_${(i + 1).toString().padStart(2, '0')}_${slide.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_а-я]/g, '').substring(0, 30)}.png`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        results.push({
          id: i + 1,
          title: slide.title,
          subtitle: slide.subtitle,
          content: slide.content,
          prompt: slide.prompt,
          image_url: result.image_url,
          local_path: filePath,
          success: true
        })
        
        successCount++
        console.log(`✅ Слайд ${i + 1} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 1000))
        
      } else {
        console.log(`❌ Ошибка генерации слайда ${i + 1}: ${result.error}`)
        results.push({
          id: i + 1,
          title: slide.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка слайда ${i + 1}: ${error.message}`)
      results.push({
        id: i + 1,
        title: slide.title,
        error: error.message,
        success: false
      })
    }
    
    console.log('') // Пустая строка
  }
  
  // Создаем скрипт озвучивания
  await createVoiceOverScript(results, outputDir)
  
  // Создаем HTML презентацию
  await createHTMLPresentation(results, outputDir)
  
  // Выводим итоги
  console.log(`\n📖 ГЕНЕРАЦИЯ ПРЕЗЕНТАЦИИ VIBECODING ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${slides.length} слайдов`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'vibecoding_presentation.html')}`)
  
  // Открываем HTML в браузере
  const htmlPath = path.join(outputDir, 'vibecoding_presentation.html')
  const openCommand = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open'
  execSync(`${openCommand} "${htmlPath}"`)
  
  return results
}

// Запуск генерации
generateVibeCodingPresentation().catch(console.error)
