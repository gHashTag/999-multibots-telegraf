#!/usr/bin/env node

/**
 * 🏭 УНИВЕРСАЛЬНАЯ ФАБРИКА ГЕНЕРАТОРОВ
 * 
 * Решает общий паттерн для всех генераторов изображений:
 * 1. Загрузка конфигурации и промптов
 * 2. Проверка токенов и референсных изображений
 * 3. Генерация через API (Replicate, FAL, etc)
 * 4. Сохранение результатов
 * 5. Создание HTML галереи
 */

const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
require('dotenv').config();

/**
 * Основной класс генератора
 */
class UniversalImageGenerator {
  constructor(config) {
    this.config = {
      // Базовые настройки
      name: 'Universal Generator',
      description: 'Generates images based on prompts',
      outputBaseDir: 'output',
      
      // API настройки
      apiProvider: 'replicate', // replicate, fal, openai
      apiModel: 'black-forest-labs/flux-kontext-pro',
      apiToken: null,
      
      // Настройки изображений
      width: 1280,
      height: 720,
      aspectRatio: '16:9',
      format: 'jpg',
      
      // Опции генерации
      delayBetweenRequests: 2000,
      maxRetries: 3,
      createHTMLGallery: true,
      
      // Референсные изображения
      referenceImages: [],
      
      // Промпты
      prompts: [],
      
      ...config
    };
    
    this.results = [];
    this.successCount = 0;
  }

  /**
   * Проверка обязательных параметров
   */
  async validate() {
    // Проверка токена
    const tokenKey = this.getTokenKey();
    if (!process.env[tokenKey]) {
      throw new Error(`❌ ${tokenKey} не настроен в .env файле`);
    }
    this.config.apiToken = process.env[tokenKey];
    
    // Проверка промптов
    if (!this.config.prompts || this.config.prompts.length === 0) {
      throw new Error('❌ Не заданы промпты для генерации');
    }
    
    // Проверка референсных изображений
    for (const imagePath of this.config.referenceImages) {
      try {
        await fs.access(imagePath);
        console.log(`✅ Референсное изображение найдено: ${imagePath}`);
      } catch (error) {
        throw new Error(`❌ Референсное изображение не найдено: ${imagePath}`);
      }
    }
  }

  /**
   * Получение ключа токена по провайдеру
   */
  getTokenKey() {
    const tokenKeys = {
      'replicate': 'REPLICATE_API_TOKEN',
      'fal': 'FAL_KEY',
      'openai': 'OPENAI_API_KEY',
      'runway': 'RUNWAY_API_KEY'
    };
    return tokenKeys[this.config.apiProvider] || 'API_TOKEN';
  }

  /**
   * Загрузка изображения в base64
   */
  async loadImageAsBase64(imagePath) {
    const imageBuffer = await fs.readFile(imagePath);
    const mimeType = imagePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
  }

  /**
   * Инициализация API клиента
   */
  initializeApiClient() {
    switch (this.config.apiProvider) {
      case 'replicate':
        const Replicate = require('replicate');
        return new Replicate({ auth: this.config.apiToken });
      
      case 'fal':
        // FAL client initialization
        return { apiKey: this.config.apiToken };
      
      default:
        throw new Error(`Неподдерживаемый API провайдер: ${this.config.apiProvider}`);
    }
  }

  /**
   * Генерация одного изображения
   */
  async generateSingleImage(prompt, referenceImages = [], metadata = {}) {
    const client = this.initializeApiClient();
    
    try {
      console.log(`🎨 Генерирую: ${metadata.title || prompt.substring(0, 50)}...`);
      
      let output;
      
      switch (this.config.apiProvider) {
        case 'replicate':
          const input = {
            prompt: prompt,
            width: this.config.width,
            height: this.config.height,
            aspect_ratio: this.config.aspectRatio
          };
          
          // Добавляем референсные изображения
          if (referenceImages.length > 0) {
            input.input_image = referenceImages[0];
            if (referenceImages.length > 1) {
              input.input_image_2 = referenceImages[1];
            }
          }
          
          output = await client.run(this.config.apiModel, { input });
          break;
          
        case 'fal':
          // FAL API implementation
          const falResponse = await axios.post(
            `https://api.fal.ai/v1/${this.config.apiModel}`,
            {
              prompt,
              image_size: `${this.config.width}x${this.config.height}`,
              reference_images: referenceImages
            },
            {
              headers: {
                'Authorization': `Bearer ${this.config.apiToken}`,
                'Content-Type': 'application/json'
              }
            }
          );
          output = falResponse.data.output;
          break;
      }
      
      // Обработка результата
      const imageUrl = Array.isArray(output) ? output[0] : output;
      
      if (imageUrl) {
        return {
          success: true,
          image_url: imageUrl,
          metadata
        };
      } else {
        throw new Error('Не получен URL изображения');
      }
      
    } catch (error) {
      console.error(`❌ Ошибка генерации: ${error.message}`);
      return {
        success: false,
        error: error.message,
        metadata
      };
    }
  }

  /**
   * Скачивание и сохранение изображения
   */
  async downloadAndSaveImage(imageUrl, fileName, outputDir) {
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer'
    });
    
    const filePath = path.join(outputDir, fileName);
    await fs.writeFile(filePath, Buffer.from(response.data));
    
    return filePath;
  }

  /**
   * Создание директории для результатов
   */
  async createOutputDirectory() {
    const timestamp = new Date().toISOString().replace(/[:.-]/g, '_');
    const dirName = `${this.config.name.toLowerCase().replace(/\s+/g, '_')}_${timestamp}`;
    const outputDir = path.join(process.cwd(), this.config.outputBaseDir, dirName);
    
    await fs.mkdir(outputDir, { recursive: true });
    console.log(`📁 Создана директория: ${outputDir}\n`);
    
    return outputDir;
  }

  /**
   * Генерация всех изображений
   */
  async generateAll() {
    console.log(`🚀 ${this.config.name}\n${this.config.description}\n`);
    
    // Валидация
    await this.validate();
    
    // Создание выходной директории
    const outputDir = await this.createOutputDirectory();
    
    // Загрузка референсных изображений
    const referenceImagesBase64 = [];
    for (const imagePath of this.config.referenceImages) {
      const base64 = await this.loadImageAsBase64(imagePath);
      referenceImagesBase64.push(base64);
    }
    
    // Генерация каждого промпта
    for (let i = 0; i < this.config.prompts.length; i++) {
      const promptData = this.config.prompts[i];
      const prompt = typeof promptData === 'string' ? promptData : promptData.prompt;
      const metadata = typeof promptData === 'object' ? promptData : { id: i + 1 };
      
      console.log(`📸 [${i + 1}/${this.config.prompts.length}] ${metadata.title || `Промпт ${i + 1}`}`);
      
      try {
        // Генерация
        const result = await this.generateSingleImage(prompt, referenceImagesBase64, metadata);
        
        if (result.success && result.image_url) {
          // Создание имени файла
          const safeTitle = (metadata.title || `image_${i + 1}`)
            .toLowerCase()
            .replace(/\s+/g, '_')
            .replace(/[^a-z0-9_]/g, '');
          const fileName = `${String(i + 1).padStart(3, '0')}_${safeTitle}.${this.config.format}`;
          
          // Скачивание и сохранение
          const localPath = await this.downloadAndSaveImage(result.image_url, fileName, outputDir);
          
          // Сохранение результата
          this.results.push({
            ...metadata,
            index: i + 1,
            prompt,
            image_url: result.image_url,
            local_path: localPath,
            file_name: fileName,
            success: true
          });
          
          this.successCount++;
          console.log(`✅ Сохранено: ${fileName}`);
          
        } else {
          this.results.push({
            ...metadata,
            index: i + 1,
            prompt,
            error: result.error,
            success: false
          });
          console.log(`❌ Ошибка: ${result.error}`);
        }
        
        // Задержка между запросами
        if (i < this.config.prompts.length - 1) {
          await new Promise(resolve => setTimeout(resolve, this.config.delayBetweenRequests));
        }
        
      } catch (error) {
        console.log(`❌ Критическая ошибка: ${error.message}`);
        this.results.push({
          ...metadata,
          index: i + 1,
          prompt,
          error: error.message,
          success: false
        });
      }
      
      console.log(''); // Пустая строка для разделения
    }
    
    // Создание HTML галереи
    if (this.config.createHTMLGallery) {
      await this.createHTMLGallery(outputDir);
    }
    
    // Вывод итогов
    this.printSummary(outputDir);
    
    return {
      results: this.results,
      outputDir,
      successCount: this.successCount,
      totalCount: this.config.prompts.length
    };
  }

  /**
   * Создание HTML галереи
   */
  async createHTMLGallery(outputDir) {
    const successfulResults = this.results.filter(r => r.success);
    
    const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${this.config.name} - Gallery</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0a0a0a;
            color: #ffffff;
            padding: 20px;
            min-height: 100vh;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            border-radius: 15px;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        h1 {
            font-size: 2.5em;
            margin-bottom: 10px;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        
        .subtitle {
            color: #888;
            font-size: 1.1em;
            margin-bottom: 20px;
        }
        
        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin-top: 20px;
        }
        
        .stat {
            background: rgba(255, 255, 255, 0.05);
            padding: 15px 25px;
            border-radius: 10px;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        .stat-number {
            font-size: 2em;
            font-weight: bold;
            color: #4ecdc4;
        }
        
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
            gap: 25px;
            margin-top: 40px;
        }
        
        .image-card {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 12px;
            overflow: hidden;
            border: 1px solid rgba(255, 255, 255, 0.1);
            transition: all 0.3s ease;
        }
        
        .image-card:hover {
            transform: translateY(-5px);
            border-color: rgba(78, 205, 196, 0.5);
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
        }
        
        .image-container {
            position: relative;
            padding-bottom: 56.25%;
            overflow: hidden;
            background: #000;
        }
        
        .image-container img {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
        
        .image-info {
            padding: 20px;
        }
        
        .image-title {
            font-size: 1.1em;
            margin-bottom: 10px;
            color: #4ecdc4;
        }
        
        .image-prompt {
            font-size: 0.9em;
            color: #888;
            line-height: 1.4;
            max-height: 60px;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        
        .image-index {
            position: absolute;
            top: 10px;
            left: 10px;
            background: rgba(0, 0, 0, 0.8);
            color: #4ecdc4;
            padding: 5px 10px;
            border-radius: 5px;
            font-weight: bold;
        }
        
        .footer {
            text-align: center;
            margin-top: 60px;
            padding: 30px;
            color: #666;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${this.config.name}</h1>
            <div class="subtitle">${this.config.description}</div>
            <div class="stats">
                <div class="stat">
                    <div class="stat-number">${this.successCount}</div>
                    <div>Успешно</div>
                </div>
                <div class="stat">
                    <div class="stat-number">${this.config.prompts.length}</div>
                    <div>Всего</div>
                </div>
                <div class="stat">
                    <div class="stat-number">${Math.round(this.successCount / this.config.prompts.length * 100)}%</div>
                    <div>Успех</div>
                </div>
            </div>
        </div>
        
        <div class="gallery">
            ${successfulResults.map(result => `
                <div class="image-card">
                    <div class="image-container">
                        <div class="image-index">#${result.index}</div>
                        <img src="${result.file_name}" alt="${result.title || `Image ${result.index}`}" loading="lazy">
                    </div>
                    <div class="image-info">
                        <div class="image-title">${result.title || `Изображение ${result.index}`}</div>
                        <div class="image-prompt">${result.prompt}</div>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="footer">
            <p>Сгенерировано: ${new Date().toLocaleString('ru-RU')}</p>
            <p>${this.config.name} • ${this.config.apiProvider.toUpperCase()} API</p>
        </div>
    </div>
</body>
</html>`;
    
    const htmlPath = path.join(outputDir, 'gallery.html');
    await fs.writeFile(htmlPath, html);
    console.log(`\n🌐 HTML галерея создана: ${htmlPath}`);
    
    // Автоматически открываем в браузере
    if (this.config.openInBrowser !== false) {
      const { exec } = require('child_process');
      const platform = process.platform;
      
      let command;
      if (platform === 'darwin') {
        command = `open "${htmlPath}"`;
      } else if (platform === 'win32') {
        command = `start "" "${htmlPath}"`;
      } else {
        command = `xdg-open "${htmlPath}"`;
      }
      
      exec(command, (error) => {
        if (error) {
          console.log('⚠️  Не удалось открыть браузер автоматически');
        } else {
          console.log('🌐 Галерея открыта в браузере!');
        }
      });
    }
    
    return htmlPath;
  }

  /**
   * Вывод итогов
   */
  printSummary(outputDir) {
    console.log('\n' + '='.repeat(60));
    console.log(`✨ ${this.config.name.toUpperCase()} ЗАВЕРШЕН!`);
    console.log('='.repeat(60));
    console.log(`📊 Успешно: ${this.successCount}/${this.config.prompts.length}`);
    console.log(`📁 Результаты: ${outputDir}`);
    if (this.config.createHTMLGallery) {
      console.log(`🌐 Галерея: ${path.join(outputDir, 'gallery.html')}`);
    }
    console.log('='.repeat(60));
  }
}

/**
 * Фабрика для создания специализированных генераторов
 */
class GeneratorFactory {
  /**
   * Создание генератора Holy Mother
   */
  static createHolyMotherGenerator(prompts, options = {}) {
    return new UniversalImageGenerator({
      name: 'Holy Mother Generator',
      description: 'Генерация священных изображений Божьей Матери роботов',
      apiProvider: 'replicate',
      apiModel: 'black-forest-labs/flux-kontext-pro',
      prompts,
      referenceImages: ['./playom.jpg'],
      ...options
    });
  }

  /**
   * Создание генератора Cybertruck
   */
  static createCybertruckGenerator(prompts, options = {}) {
    return new UniversalImageGenerator({
      name: 'Cybertruck Interior Generator',
      description: 'Генерация кадров интерьера Tesla Cybertruck',
      apiProvider: 'replicate',
      apiModel: 'black-forest-labs/flux-kontext-max',
      prompts,
      ...options
    });
  }

  /**
   * Создание генератора Burning Man
   */
  static createBurningManGenerator(prompts, options = {}) {
    return new UniversalImageGenerator({
      name: 'Burning Man Festival Generator',
      description: 'Генерация сцен фестиваля Burning Man',
      apiProvider: 'replicate',
      apiModel: 'black-forest-labs/flux-kontext-pro',
      prompts,
      ...options
    });
  }

  /**
   * Создание генератора Vibecoding
   */
  static createVibecodingGenerator(prompts, options = {}) {
    return new UniversalImageGenerator({
      name: 'Vibecoding Epic Generator',
      description: 'Генерация эпических сцен вайб-кодинга',
      apiProvider: 'replicate',
      apiModel: 'black-forest-labs/flux-kontext-max',
      width: 1920,
      height: 1080,
      prompts,
      ...options
    });
  }

  /**
   * Создание кастомного генератора
   */
  static createCustomGenerator(config) {
    return new UniversalImageGenerator(config);
  }
}

// Экспорт для использования в других скриптах
module.exports = {
  UniversalImageGenerator,
  GeneratorFactory
};

// Пример использования при запуске напрямую
if (require.main === module) {
  // Пример промптов
  const examplePrompts = [
    {
      id: 1,
      title: "Тестовое изображение 1",
      prompt: "Beautiful landscape with mountains and lake, photorealistic, 16:9"
    },
    {
      id: 2,
      title: "Тестовое изображение 2",
      prompt: "Futuristic city at night, cyberpunk style, neon lights, 16:9"
    }
  ];
  
  // Создание и запуск генератора
  const generator = GeneratorFactory.createCustomGenerator({
    name: 'Test Generator',
    description: 'Тестовая генерация изображений',
    prompts: examplePrompts
  });
  
  generator.generateAll().catch(console.error);
}
