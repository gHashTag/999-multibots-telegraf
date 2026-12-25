const fs = require('fs');
const path = require('path');
const axios = require('axios');
const Replicate = require('replicate');
require('dotenv').config();

// Инициализируем Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

console.log('🎨 Используем flux-kontext-apps/multi-image-kontext-max');
console.log(`🔑 Replicate Token: ${process.env.REPLICATE_API_TOKEN ? 'Настроен' : 'НЕ НАЙДЕН'}`);

// Функция для кодирования изображения в base64
function encodeImageToBase64(imagePath) {
  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64String = imageBuffer.toString('base64');
    const mimeType = path.extname(imagePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${base64String}`;
  } catch (error) {
    console.error(`Ошибка при чтении изображения ${imagePath}:`, error);
    return null;
  }
}

// Функция для скачивания изображения
async function downloadImage(url, filepath) {
  const response = await axios.get(url, {
    responseType: 'arraybuffer'
  });
  fs.writeFileSync(filepath, Buffer.from(response.data));
  console.log(`✅ Изображение сохранено: ${filepath}`);
}

// Основная функция
async function addLogoToPortrait() {
  try {
    console.log('🎨 ДОБАВЛЕНИЕ ЛОГОТИПА НА ПОРТРЕТ');
    console.log('='.repeat(50));

    // Пути к файлам
    const portraitPath = 'assets/bible_vibecoder/vertical_02_portrait.jpg';
    const logoPath = 'assets/bible_vibecoder/999.png';
    
    // Проверяем существование файлов
    if (!fs.existsSync(portraitPath)) {
      throw new Error(`Портрет не найден: ${portraitPath}`);
    }
    if (!fs.existsSync(logoPath)) {
      throw new Error(`Логотип не найден: ${logoPath}`);
    }

    console.log(`📸 Портрет: ${portraitPath}`);
    console.log(`🏷️  Логотип: ${logoPath}`);

    // Кодируем изображения
    const portraitBase64 = encodeImageToBase64(portraitPath);
    const logoBase64 = encodeImageToBase64(logoPath);

    if (!portraitBase64 || !logoBase64) {
      throw new Error('Ошибка при кодировании изображений');
    }

    // Создаем папку для результата
    const timestamp = new Date().toISOString().replace(/[:.]/g, '_').slice(0, -5) + 'Z';
    const outputDir = `output/portrait-with-logo/portrait_logo_${timestamp}`;
    fs.mkdirSync(outputDir, { recursive: true });

    // Копируем оригиналы
    fs.copyFileSync(portraitPath, path.join(outputDir, 'original_portrait.jpg'));
    fs.copyFileSync(logoPath, path.join(outputDir, 'original_logo.png'));
    console.log('📋 Оригиналы скопированы');

    // Генерируем несколько вариантов с золотыми эффектами
    const variants = [
      {
        name: "Сакральное золотое свечение",
        prompt: `Take the divine feminine portrait from the first image and add the 999 logo from the second image with mystical golden transparency effect. The logo should glow with sacred golden light, semi-transparent like divine energy, positioned in the upper portion of the portrait. The golden 999 should emanate warm divine radiance, creating an ethereal halo effect around the logo. Orthodox icon style golden luminosity, heavenly golden aura, spiritual transparency. Keep the portrait subject completely unchanged, only add the glowing golden logo overlay.`
      },
      {
        name: "Полупрозрачное золотое божество",
        prompt: `Blend the 999 logo from the second image into the divine portrait from the first image with sacred golden transparency. The logo should appear as luminous golden energy, semi-transparent and ethereal, floating above the portrait like divine blessing. Golden sacred geometry, warm divine glow, Orthodox icon golden radiance. The 999 should be like golden light emanating spiritual energy, perfectly integrated but clearly visible.`
      },
      {
        name: "Мистическое золотое наложение",
        prompt: `Place the 999 logo from the second image onto the mystical portrait from the first image with magical golden semi-transparency effect. The logo should shine with divine golden luminescence, translucent like blessed light, creating sacred golden patterns around it. The 999 appears as if made of pure golden energy, with soft transparency allowing the portrait to show through while maintaining the logo's divine presence.`
      }
    ];

    console.log('\n🚀 Запускаем генерацию золотых вариантов логотипа...');
    
    const results = [];
    
    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i];
      console.log(`\n🎭 [${i + 1}/${variants.length}] Создаю: ${variant.name}`);
      
      try {
        // Генерируем через flux-kontext-max
        const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
          input: {
            prompt: variant.prompt,
            input_image_1: portraitBase64,  // Портрет - основа
            input_image_2: logoBase64,     // Логотип - добавляем
            aspect_ratio: "9:16"
          }
        });
        
        if (output && (Array.isArray(output) ? output[0] : output)) {
          const imageUrl = Array.isArray(output) ? output[0] : output;
          console.log(`🔗 URL: ${imageUrl}`);
          
          // Скачиваем результат
          const filename = `${i + 1}_${variant.name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '_')}.jpg`;
          const outputPath = path.join(outputDir, filename);
          await downloadImage(imageUrl, outputPath);
          
          results.push({
            name: variant.name,
            filename: filename,
            url: imageUrl,
            success: true
          });
          
          console.log(`✅ ${variant.name} создан успешно!`);
        } else {
          throw new Error('Пустой ответ от Replicate API');
        }
        
        // Пауза между запросами
        if (i < variants.length - 1) {
          console.log('⏳ Пауза 3 секунды...');
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
        
      } catch (error) {
        console.error(`❌ Ошибка создания ${variant.name}:`, error.message);
        results.push({
          name: variant.name,
          success: false,
          error: error.message
        });
      }
    }

    // Создаем HTML превью
    const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Портрет с Золотым Логотипом</title>
    <style>
        body {
            font-family: 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            margin: 0;
            padding: 20px;
            color: #fff;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        h1 {
            text-align: center;
            font-size: 2.5em;
            margin-bottom: 30px;
            background: linear-gradient(45deg, #ffd700, #ffed4e);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 0 0 30px rgba(255, 215, 0, 0.3);
        }
        .comparison {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 30px;
            margin-bottom: 40px;
        }
        .image-card {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 15px;
            padding: 20px;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 215, 0, 0.2);
        }
        .image-card h3 {
            text-align: center;
            margin-bottom: 15px;
            color: #ffd700;
        }
        .image-card img {
            width: 100%;
            height: auto;
            border-radius: 10px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
        }
        .result {
            text-align: center;
            margin-top: 40px;
        }
        .result img {
            max-width: 600px;
            width: 100%;
            border-radius: 15px;
            box-shadow: 0 20px 60px rgba(255, 215, 0, 0.2);
        }
        @media (max-width: 768px) {
            .comparison {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>✨ Портрет с Золотым Логотипом ✨</h1>
        
        <div class="comparison">
            <div class="image-card">
                <h3>🖼️ Оригинальный Портрет</h3>
                <img src="original_portrait.jpg" alt="Оригинальный портрет">
            </div>
            <div class="image-card">
                <h3>🏷️ Логотип 999</h3>
                <img src="original_logo.png" alt="Логотип 999">
            </div>
        </div>

        <div class="result">
            <h2 style="color: #ffd700; margin-bottom: 20px;">🌟 Результат: Портрет с Золотым Логотипом</h2>
            <img src="portrait_with_golden_logo.jpg" alt="Портрет с золотым логотипом">
        </div>

        <div style="text-align: center; margin-top: 30px; opacity: 0.7;">
            <p>Создано: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
    </div>
</body>
</html>`;

    const htmlPath = path.join(outputDir, 'portrait_logo_preview.html');
    fs.writeFileSync(htmlPath, htmlContent);
    console.log(`📄 HTML превью создано: ${htmlPath}`);

    // Открываем превью
    const { execSync } = require('child_process');
    execSync(`open "${htmlPath}"`);
    console.log('🌐 Превью открыто в браузере!');

    console.log('\n🎉 ГОТОВО! Логотип добавлен на портрет!');
    console.log(`📁 Результаты в папке: ${outputDir}`);

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    if (error.response) {
      console.error('📊 Статус:', error.response.status);
      console.error('📝 Данные:', error.response.data);
    }
  }
}

// Запускаем
addLogoToPortrait();
