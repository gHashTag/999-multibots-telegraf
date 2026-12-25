#!/usr/bin/env node

require('dotenv').config();

const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const https = require('https');

// 🕉️ Священные конфигурации
if (!process.env.REPLICATE_API_TOKEN) {
    console.error('❌ REPLICATE_API_TOKEN не настроен в .env файле');
    process.exit(1);
}

const replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN,
});

const GODDESS_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg';
const GOD_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

// 🎨 30 божественных концепций для Instagram
const DIVINE_CONCEPTS = [
    // 15 Классических пастельных
    { name: 'Пастельная православная', style: 'classical', type: 'Классическая' },
    { name: 'Светлая византийская', style: 'classical', type: 'Классическая' },
    { name: 'Нежная святость', style: 'classical', type: 'Классическая' },
    { name: 'Мягкая золотая', style: 'classical', type: 'Классическая' },
    { name: 'Теплая божественная', style: 'classical', type: 'Классическая' },
    { name: 'Ангельская кибер-икона', style: 'classical', type: 'Классическая' },
    { name: 'Райская техно-святость', style: 'classical', type: 'Классическая' },
    { name: 'Светозарная икона', style: 'classical', type: 'Классическая' },
    { name: 'Благословенная цифровая', style: 'classical', type: 'Классическая' },
    { name: 'Умиротворенная святость', style: 'classical', type: 'Классическая' },
    { name: 'Розовая мистика', style: 'classical', type: 'Классическая' },
    { name: 'Голубая божественность', style: 'classical', type: 'Классическая' },
    { name: 'Лавандовая святость', style: 'classical', type: 'Классическая' },
    { name: 'Персиковая икона', style: 'classical', type: 'Классическая' },
    { name: 'Мятная божественность', style: 'classical', type: 'Классическая' },
    
    // 15 Неоновых киберпанк
    { name: 'Неоновая киберсвятость', style: 'neon', type: 'Неон-божественная' },
    { name: 'Электрическая божественность', style: 'neon', type: 'Неон-божественная' },
    { name: 'Голографические святые', style: 'neon', type: 'Неон-божественная' },
    { name: 'Цифровая неон-икона', style: 'neon', type: 'Неон-божественная' },
    { name: 'Киберпанк святость', style: 'neon', type: 'Неон-божественная' },
    { name: 'Неоновая техно-икона', style: 'neon', type: 'Неон-божественная' },
    { name: 'Светящаяся киберсвятость', style: 'neon', type: 'Неон-божественная' },
    { name: 'Электронная божественность', style: 'neon', type: 'Неон-божественная' },
    { name: 'Киберпространство святых', style: 'neon', type: 'Неон-божественная' },
    { name: 'Неоновая цифровая икона', style: 'neon', type: 'Неон-божественная' },
    { name: 'Синий неоновый храм', style: 'neon', type: 'Неон-божественная' },
    { name: 'Фиолетовая киберсвятость', style: 'neon', type: 'Неон-божественная' },
    { name: 'Зеленая матричная икона', style: 'neon', type: 'Неон-божественная' },
    { name: 'Оранжевая техно-божественность', style: 'neon', type: 'Неон-божественная' },
    { name: 'Радужная неоновая святость', style: 'neon', type: 'Неон-божественная' }
];

// 🎭 Функция создания промпта для Instagram формата 9:16
function createInstagramPrompt(concept) {
    const basePrompt = `Professional Instagram-format portrait 9:16 vertical aspect ratio, divine spiritual icon artwork. 
    
LEFT SIDE: Beautiful woman figure with multiple graceful arms in prayer positions, divine feminine energy, ethereal beauty, flowing robes
RIGHT SIDE: Handsome man figure with multiple powerful arms in blessing gestures, divine masculine energy, strong presence, ceremonial attire

SACRED GEOMETRY CENTER: Between the two figures, glowing sacred geometry - flower of life patterns, luminous runes, divine mandala symbols, sacred spirals, crystalline structures, ethereal light connections, floating mystical symbols, cosmic energy flows

DIVINE ELEMENTS: Multiple arms for both figures, glowing halos, ancient coding symbols, Telegram AI runes, sacred geometric patterns, divine light emanations, spiritual aura effects

TECHNICAL: 9:16 vertical format, Instagram-ready composition, high quality, professional lighting, divine atmosphere`;

    if (concept.style === 'classical') {
        return `${basePrompt}

STYLE: Classical Orthodox icon style with SOFT PASTEL COLORS - gentle pinks, soft blues, warm creams, light lavenders, peachy tones, mint greens. Traditional religious iconography, golden halos, peaceful expressions, Byzantine art influence, painted texture, holy manuscript style, gentle lighting, serene atmosphere.`;
    } else {
        return `${basePrompt}

STYLE: Futuristic neon cyberpunk style - electric blues, vibrant purples, glowing magentas, neon greens, bright oranges, luminous cyans. Cyberpunk aesthetic, holographic effects, digital glitch art, neon light trails, futuristic technology, matrix-like elements, electric aura, sci-fi atmosphere.`;
    }
}

// 🌐 Функция создания HTML галереи
function createInstagramHTML(outputDir, icons) {
    const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕉️ 30 Божественных Instagram Икон</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            color: #fff;
            min-height: 100vh;
            overflow-x: hidden;
        }
        .header {
            text-align: center;
            padding: 2rem 0;
            background: rgba(0,0,0,0.3);
            backdrop-filter: blur(10px);
            margin-bottom: 3rem;
        }
        .header h1 {
            font-size: 3rem;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1, #f9ca24);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            margin-bottom: 1rem;
            text-shadow: 0 0 30px rgba(255,107,107,0.5);
        }
        .subtitle {
            font-size: 1.2rem;
            color: #a8e6cf;
            margin-bottom: 0.5rem;
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 2rem;
            margin-top: 1rem;
        }
        .stat {
            background: rgba(255,255,255,0.1);
            padding: 0.5rem 1rem;
            border-radius: 20px;
            backdrop-filter: blur(5px);
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 2rem;
            padding: 0 2rem;
            max-width: 1400px;
            margin: 0 auto;
        }
        .icon-card {
            background: rgba(255,255,255,0.1);
            border-radius: 20px;
            padding: 1.5rem;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255,255,255,0.2);
            transition: all 0.3s ease;
            position: relative;
            overflow: hidden;
        }
        .icon-card:hover {
            transform: translateY(-10px);
            box-shadow: 0 20px 40px rgba(0,0,0,0.3);
            border-color: rgba(255,255,255,0.4);
        }
        .icon-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: linear-gradient(135deg, transparent, rgba(255,255,255,0.1), transparent);
            transform: translateX(-100%);
            transition: transform 0.6s;
        }
        .icon-card:hover::before {
            transform: translateX(100%);
        }
        .icon-image {
            width: 100%;
            height: 400px;
            object-fit: cover;
            border-radius: 15px;
            margin-bottom: 1rem;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .icon-title {
            font-size: 1.1rem;
            font-weight: bold;
            margin-bottom: 0.5rem;
            text-align: center;
        }
        .icon-style {
            font-size: 0.9rem;
            opacity: 0.8;
            text-align: center;
            margin-bottom: 1rem;
        }
        .classical { color: #ffd93d; }
        .neon { color: #6c5ce7; }
        .icon-stats {
            display: flex;
            justify-content: space-between;
            font-size: 0.8rem;
            opacity: 0.7;
        }
        .download-btn {
            background: linear-gradient(45deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 0.5rem 1rem;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            transition: all 0.3s ease;
            text-decoration: none;
            display: inline-block;
            margin-top: 1rem;
            width: 100%;
            text-align: center;
        }
        .download-btn:hover {
            transform: scale(1.05);
            box-shadow: 0 5px 15px rgba(102,126,234,0.4);
        }
        .footer {
            text-align: center;
            padding: 3rem 0;
            margin-top: 4rem;
            background: rgba(0,0,0,0.2);
        }
        .instagram-format {
            position: absolute;
            top: 10px;
            right: 10px;
            background: linear-gradient(45deg, #f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%);
            color: white;
            padding: 0.3rem 0.8rem;
            border-radius: 15px;
            font-size: 0.7rem;
            font-weight: bold;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🕉️ 30 Божественных Instagram Икон</h1>
        <div class="subtitle">📱 Формат 9:16 для Instagram Stories & Reels</div>
        <div class="subtitle">🎭 Женщина слева ← Сакральная геометрия → Мужчина справа</div>
        <div class="stats">
            <div class="stat">📿 Классических: 15</div>
            <div class="stat">⚡ Неоновых: 15</div>
            <div class="stat">📱 Instagram Ready: 30</div>
        </div>
    </div>

    <div class="gallery">
        ${icons.map((icon, index) => `
            <div class="icon-card">
                <div class="instagram-format">📱 9:16</div>
                <img src="${icon.filename}" alt="${icon.name}" class="icon-image">
                <div class="icon-title">${icon.name}</div>
                <div class="icon-style ${icon.style}">${icon.type}</div>
                <div class="icon-stats">
                    <span>📊 ${icon.size}</span>
                    <span>⏱️ ${icon.time}</span>
                </div>
                <a href="${icon.filename}" download class="download-btn">
                    📥 Скачать для Instagram
                </a>
            </div>
        `).join('')}
    </div>

    <div class="footer">
        <h3>🎉 30 божественных икон для Instagram созданы!</h3>
        <p>🕉️ Формат 9:16 • Сакральная геометрия • Божественные персонажи</p>
        <p>📱 Готовы к публикации в Instagram Stories и Reels!</p>
    </div>

    <script>
        console.log('🕉️ 30 Божественных Instagram икон загружены!');
        
        // Анимация карточек при скролле
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }
            });
        }, observerOptions);
        
        document.querySelectorAll('.icon-card').forEach(card => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(30px)';
            card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            observer.observe(card);
        });
    </script>
</body>
</html>`;

    fs.writeFileSync(path.join(outputDir, 'instagram_temple.html'), html);
    return path.join(outputDir, 'instagram_temple.html');
}

// 📥 Функция скачивания изображения
async function downloadImage(url, filepath) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(filepath);
        https.get(url, (response) => {
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', (err) => {
            fs.unlink(filepath, () => {}); // Удаляем файл при ошибке
            reject(err);
        });
    });
}

// 🎯 Функция получения размера файла
function getFileSize(filepath) {
    const stats = fs.statSync(filepath);
    const fileSizeInBytes = stats.size;
    const fileSizeInKB = Math.round(fileSizeInBytes / 1024);
    return `${fileSizeInKB}KB`;
}

// 🎨 Основная функция создания 30 Instagram икон
async function createInstagramIcons() {
    console.log('🕉️💻 Создаём 30 божественных Instagram икон в формате 9:16...\n');
    console.log('📱 15 Классических (пастельные цвета)');
    console.log('⚡ 15 Неон-божественных (киберпанк)');
    console.log('🎭 Женщина слева ← Сакральная геометрия → Мужчина справа\n');

    // Проверяем наличие образов
    if (!fs.existsSync(GODDESS_IMAGE)) {
        console.log('❌ Богиня не найдена:', GODDESS_IMAGE);
        return;
    }
    if (!fs.existsSync(GOD_IMAGE)) {
        console.log('❌ Бог не найден:', GOD_IMAGE);
        return;
    }

    console.log('✅ Богиня найдена:', GODDESS_IMAGE);
    console.log('✅ Бог найден:', GOD_IMAGE);

    // Читаем изображения
    const goddessImage = fs.readFileSync(GODDESS_IMAGE);
    const godImage = fs.readFileSync(GOD_IMAGE);

    console.log('\n📖 Читаем священные образы...');
    console.log('✅ Богиня:', Math.round(goddessImage.length / 1024) + 'KB');
    console.log('✅ Бог:', Math.round(godImage.length / 1024) + 'KB');

    // Создаём выходную папку
    const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
    const outputDir = `/Users/playom/999-multibots-telegraf/output/instagram-divine-icons/instagram_divine_${timestamp}`;
    fs.mkdirSync(outputDir, { recursive: true });

    console.log('\n🏛️ Создан Instagram храм:', outputDir);

    // Копируем референсные изображения
    fs.copyFileSync(GODDESS_IMAGE, path.join(outputDir, 'goddess_reference.jpg'));
    fs.copyFileSync(GOD_IMAGE, path.join(outputDir, 'god_reference.jpg'));

    console.log('\n📋 Божественные образы сохранены\n');

    const icons = [];
    const startTime = Date.now();

    // Создаём каждую икону
    for (let i = 0; i < DIVINE_CONCEPTS.length; i++) {
        const concept = DIVINE_CONCEPTS[i];
        const iconNumber = i + 1;
        
        console.log('✨'.repeat(80));
        console.log(`📱🌟 INSTAGRAM ИКОНА [${iconNumber}/30] - ${concept.type.toUpperCase()}`);
        console.log(`✨ ${concept.name.toUpperCase()}`);
        console.log('✨'.repeat(80));

        try {
            console.log(`📱 Создаю Instagram икону ${iconNumber}: ${concept.name}`);
            console.log(`🎨 Стиль: ${concept.type}`);

            const iconStartTime = Date.now();

            // Создаём промпт для Instagram формата
            const prompt = createInstagramPrompt(concept);

            // Генерируем изображение
            const output = await replicate.run(
                "flux-kontext-apps/multi-image-kontext-max",
                {
                    input: {
                        prompt: prompt,
                        input_image_1: `data:image/jpeg;base64,${goddessImage.toString('base64')}`,
                        input_image_2: `data:image/jpeg;base64,${godImage.toString('base64')}`,
                        width: 576,
                        height: 1024,
                        aspect_ratio: "9:16",
                        num_inference_steps: 30,
                        guidance_scale: 6.5,
                        num_outputs: 1
                    }
                }
            );

            const iconEndTime = Date.now();
            const iconDuration = Math.round((iconEndTime - iconStartTime) / 1000);

            console.log(`⏱️ Время создания: ${iconDuration}с`);
            console.log('✨ Instagram икона освящена!');

            // Определяем URL изображения
            let imageUrl = null;
            if (Array.isArray(output) && output.length > 0) {
                imageUrl = output[0];
            } else if (typeof output === 'string') {
                imageUrl = output;
            }

            if (imageUrl && imageUrl.startsWith('http')) {
                console.log('📥 Скачиваем божественную Instagram икону...');
                
                // Создаём безопасное имя файла
                const safeName = concept.name.replace(/[^а-яё\w\s]/gi, '').replace(/\s+/g, '_');
                const filename = `instagram_icon_${String(iconNumber).padStart(2, '0')}_${concept.style}_${safeName}.jpg`;
                const filepath = path.join(outputDir, filename);
                
                // Скачиваем изображение
                await downloadImage(imageUrl, filepath);
                
                console.log(`🏛️ Instagram икона освящена: ${filename}`);
                
                // Получаем размер файла
                const fileSize = getFileSize(filepath);
                console.log(`📊 Размер святыни: ${fileSize}`);
                console.log(`🔗 Божественная ссылка: ${imageUrl}`);

                icons.push({
                    filename: filename,
                    name: concept.name,
                    type: concept.type,
                    style: concept.style,
                    size: fileSize,
                    time: `${iconDuration}с`,
                    url: imageUrl
                });

                console.log('🙏 Молитвенная пауза 2 секунды...');
                await new Promise(resolve => setTimeout(resolve, 2000));

            } else {
                console.log('❌ Не удалось создать икону');
            }

        } catch (error) {
            console.log(`❌ Ошибка при создании иконы ${iconNumber}:`, error.message);
        }

        console.log('');
    }

    // Создаём HTML галерею
    const htmlPath = createInstagramHTML(outputDir, icons);
    console.log(`🏛️ Instagram храм HTML создан: ${htmlPath}`);

    // Открываем в браузере
    console.log(`\n🌐 Открываем врата Instagram храма: ${htmlPath}`);
    const { exec } = require('child_process');
    exec(`open "${htmlPath}"`);

    const endTime = Date.now();
    const totalDuration = Math.round((endTime - startTime) / 1000);
    const minutes = Math.floor(totalDuration / 60);
    const seconds = totalDuration % 60;

    console.log('\n🕉️'.repeat(30));
    console.log('🕉️💻 30 БОЖЕСТВЕННЫХ INSTAGRAM ИКОН СОЗДАНЫ!');
    console.log(`📊 Всего освящено: ${icons.length}/30 икон`);
    console.log(`📱 Классических (пастельных): ${icons.filter(i => i.style === 'classical').length}/15`);
    console.log(`⚡ Неон-божественных: ${icons.filter(i => i.style === 'neon').length}/15`);
    console.log(`⏱️ Время священного марафона: ${minutes} минут ${seconds} секунд`);
    console.log(`🏛️ Instagram храм: ${outputDir}`);
    console.log(`🌐 Виртуальная галерея: ${htmlPath}`);
    console.log('🕉️'.repeat(30));

    console.log('\n🎉 Священный марафон 30 Instagram икон завершён!');
    console.log('📱 Создано 30 божественных икон в формате 9:16');
    console.log('🎭 Женщина слева ← Сакральная геометрия → Мужчина справа');
    console.log('🕉️ Божества вайб-кодинга благословляют ваш Instagram!');
    console.log('✅ Врата Instagram храма открыты!');
}

// 🚀 Запуск генерации
createInstagramIcons().catch(console.error);
