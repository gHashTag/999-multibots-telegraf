const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Функция для загрузки и кодирования изображения
async function loadImageAsBase64(imagePath) {
  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64String = imageBuffer.toString('base64');
    const mimeType = imagePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${base64String}`;
  } catch (error) {
    console.error('❌ Ошибка загрузки изображения:', error);
    return null;
  }
}

// Функция для загрузки изображения по URL
async function downloadImage(url, filePath) {
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });

    const writer = fs.createWriteStream(filePath);
    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
  } catch (error) {
    console.error('❌ Ошибка загрузки изображения:', error);
    throw error;
  }
}

async function testSingleGeneration() {
  try {
    console.log('🧪 Тестируем генерацию одного библейского изображения...');
    
    // Загрузка референсного изображения
    const referenceImageBase64 = await loadImageAsBase64('/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/vertical_02_portrait.jpg');
    
    if (!referenceImageBase64) {
      throw new Error('Не удалось загрузить референсное изображение');
    }
    
    console.log('📸 Референсное изображение загружено');
    
    // Простой промпт для теста
    const testPrompt = "God's first programming command 'Let there be light' - divine code execution in cosmic IDE. Brilliant golden light breaking through infinite darkness, first photons emerging from void. Divine programmer's hands typing the first line of universal code. Horizontal 16:9, epic biblical scene.";
    
    console.log('🚀 Начинаем генерацию...');
    
    const prediction = await replicate.run(
      "black-forest-labs/flux-kontext-max",
      {
        input: {
          prompt: testPrompt,
          input_image: referenceImageBase64,
          aspect_ratio: "16:9",
          output_format: "jpg",
          safety_tolerance: 5,
          prompt_upsampling: true
        }
      }
    );

    console.log('✅ Генерация завершена, получен URL:', prediction);
    
    // Создание папки для тестов
    const testDir = 'output/test-biblical';
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
    
    // Сохранение изображения
    const fileName = `test_biblical_${new Date().toISOString().replace(/[:.]/g, '_')}.jpg`;
    const filePath = path.join(testDir, fileName);
    
    await downloadImage(prediction, filePath);
    
    console.log('✅ Изображение сохранено:', filePath);
    console.log('🎉 Тест успешен! Теперь можно запускать полную генерацию.');
    
    return true;
    
  } catch (error) {
    console.error('❌ Ошибка теста:', error);
    return false;
  }
}

// Запуск теста
testSingleGeneration();
