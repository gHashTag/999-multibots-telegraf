const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Функция для создания HTML с наложенным логотипом
function createImageWithLogo() {
  try {
    console.log('🎨 НАЛОЖЕНИЕ ЛОГОТИПА НА ПОРТРЕТ');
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

    // Создаем папку для результата
    const timestamp = new Date().toISOString().replace(/[:.]/g, '_').slice(0, -5) + 'Z';
    const outputDir = `output/portrait-with-logo/simple_overlay_${timestamp}`;
    fs.mkdirSync(outputDir, { recursive: true });

    // Копируем оригиналы
    fs.copyFileSync(portraitPath, path.join(outputDir, 'original_portrait.jpg'));
    fs.copyFileSync(logoPath, path.join(outputDir, 'original_logo.png'));
    console.log('📋 Оригиналы скопированы');

    // Создаем HTML с наложенным логотипом
    const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Портрет с Логотипом 999</title>
    <style>
        body {
            font-family: 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            margin: 0;
            padding: 20px;
            color: #fff;
            display: flex;
            flex-direction: column;
            align-items: center;
            min-height: 100vh;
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
        .image-container {
            position: relative;
            display: inline-block;
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 20px 60px rgba(255, 215, 0, 0.2);
            margin: 20px 0;
        }
        .portrait {
            max-width: 600px;
            width: 100%;
            height: auto;
            display: block;
        }
        .logo-overlay {
            position: absolute;
            top: 15%;
            left: 50%;
            transform: translateX(-50%);
            width: 120px;
            height: auto;
            filter: drop-shadow(0 0 20px #ffd700) drop-shadow(0 0 40px #ffd700) drop-shadow(0 0 60px #ffd700);
            opacity: 0.9;
            z-index: 10;
        }
        .comparison {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 30px;
            margin: 40px 0;
            max-width: 800px;
            width: 100%;
        }
        .image-card {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 15px;
            padding: 20px;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 215, 0, 0.2);
            text-align: center;
        }
        .image-card h3 {
            margin-bottom: 15px;
            color: #ffd700;
        }
        .image-card img {
            width: 100%;
            height: auto;
            border-radius: 10px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
        }
        .logo-styles {
            margin: 20px 0;
            display: flex;
            gap: 20px;
            justify-content: center;
            flex-wrap: wrap;
        }
        .style-option {
            background: rgba(255, 255, 255, 0.1);
            border: 2px solid rgba(255, 215, 0, 0.3);
            border-radius: 10px;
            padding: 10px 20px;
            color: #ffd700;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .style-option:hover {
            background: rgba(255, 215, 0, 0.2);
            transform: scale(1.05);
        }
        .style-option.active {
            background: rgba(255, 215, 0, 0.3);
            border-color: #ffd700;
        }
        @media (max-width: 768px) {
            .comparison {
                grid-template-columns: 1fr;
            }
            .logo-overlay {
                width: 80px;
            }
        }
    </style>
</head>
<body>
    <h1>✨ Портрет с Золотым Логотипом 999 ✨</h1>
    
    <div class="logo-styles">
        <div class="style-option active" onclick="changeLogoStyle('normal')">Обычный</div>
        <div class="style-option" onclick="changeLogoStyle('glow')">Свечение</div>
        <div class="style-option" onclick="changeLogoStyle('strong-glow')">Сильное свечение</div>
        <div class="style-option" onclick="changeLogoStyle('pulse')">Пульсация</div>
    </div>

    <div class="image-container">
        <img src="original_portrait.jpg" alt="Оригинальный портрет" class="portrait">
        <img src="original_logo.png" alt="Логотип 999" class="logo-overlay" id="logo">
    </div>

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

    <div style="text-align: center; margin-top: 30px; opacity: 0.7;">
        <p>Создано: ${new Date().toLocaleString('ru-RU')}</p>
        <p>💡 Используйте кнопки выше для изменения стиля логотипа</p>
    </div>

    <script>
        function changeLogoStyle(style) {
            const logo = document.getElementById('logo');
            const options = document.querySelectorAll('.style-option');
            
            // Убираем активный класс со всех кнопок
            options.forEach(opt => opt.classList.remove('active'));
            // Добавляем активный класс к нажатой кнопке
            event.target.classList.add('active');
            
            switch(style) {
                case 'normal':
                    logo.style.filter = 'drop-shadow(0 0 20px #ffd700) drop-shadow(0 0 40px #ffd700)';
                    logo.style.animation = 'none';
                    break;
                case 'glow':
                    logo.style.filter = 'drop-shadow(0 0 30px #ffd700) drop-shadow(0 0 60px #ffd700) drop-shadow(0 0 90px #ffd700)';
                    logo.style.animation = 'none';
                    break;
                case 'strong-glow':
                    logo.style.filter = 'drop-shadow(0 0 40px #ffd700) drop-shadow(0 0 80px #ffd700) drop-shadow(0 0 120px #ffd700) drop-shadow(0 0 160px #ffd700)';
                    logo.style.animation = 'none';
                    break;
                case 'pulse':
                    logo.style.filter = 'drop-shadow(0 0 30px #ffd700) drop-shadow(0 0 60px #ffd700) drop-shadow(0 0 90px #ffd700)';
                    logo.style.animation = 'pulse 2s ease-in-out infinite';
                    break;
            }
        }
        
        // Добавляем CSS анимацию
        const style = document.createElement('style');
        style.textContent = \`
            @keyframes pulse {
                0% { 
                    filter: drop-shadow(0 0 20px #ffd700) drop-shadow(0 0 40px #ffd700) drop-shadow(0 0 60px #ffd700);
                    opacity: 0.8;
                }
                50% { 
                    filter: drop-shadow(0 0 40px #ffd700) drop-shadow(0 0 80px #ffd700) drop-shadow(0 0 120px #ffd700) drop-shadow(0 0 160px #ffd700);
                    opacity: 1;
                }
                100% { 
                    filter: drop-shadow(0 0 20px #ffd700) drop-shadow(0 0 40px #ffd700) drop-shadow(0 0 60px #ffd700);
                    opacity: 0.8;
                }
            }
        \`;
        document.head.appendChild(style);
    </script>
</body>
</html>`;

    const htmlPath = path.join(outputDir, 'portrait_with_logo.html');
    fs.writeFileSync(htmlPath, htmlContent);
    console.log(`📄 HTML с логотипом создан: ${htmlPath}`);

    // Открываем превью
    execSync(`open "${htmlPath}"`);
    console.log('🌐 Превью открыто в браузере!');

    console.log('\n🎉 ГОТОВО! Логотип наложен на портрет!');
    console.log(`📁 Результаты в папке: ${outputDir}`);
    console.log('💡 Вы можете интерактивно изменять стиль свечения логотипа');

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
  }
}

// Запускаем
createImageWithLogo();
