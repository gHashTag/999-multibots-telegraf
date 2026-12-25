#!/usr/bin/env node

/**
 * 🎭 ДЕМО ГЕНЕРАТОР
 * 
 * Простой пример для демонстрации работы фабрики
 * с автоматическим открытием результатов в браузере
 */

const { GeneratorFactory } = require('../utils/universal-generator-factory');

// Простые промпты для быстрой генерации
const demoPrompts = [
  {
    title: "Космический закат",
    prompt: "Alien planet with two suns setting over crystal mountains, purple sky, cinematic lighting, sci-fi landscape, photorealistic, 16:9"
  },
  {
    title: "Подводный город",
    prompt: "Underwater futuristic city with glass domes, bioluminescent sea life, coral architecture, rays of sunlight through water, atlantis style, 16:9"
  },
  {
    title: "Лесной храм",
    prompt: "Ancient temple overgrown with giant trees, magical glowing runes, misty atmosphere, fantasy setting, moss and vines, golden hour lighting, 16:9"
  }
];

async function runDemo() {
  console.log('🎭 ДЕМОНСТРАЦИЯ УНИВЕРСАЛЬНОЙ ФАБРИКИ ГЕНЕРАТОРОВ\n');
  
  const generator = GeneratorFactory.createCustomGenerator({
    name: 'Demo Generator',
    description: '✨ Демонстрация возможностей фабрики',
    
    // Используем быструю модель для демо
    apiModel: 'black-forest-labs/flux-schnell',
    
    // Промпты
    prompts: demoPrompts,
    
    // Выходная директория
    outputBaseDir: 'output/demo',
    
    // Настройки для демо
    delayBetweenRequests: 1500,
    width: 1024,
    height: 576,
    
    // Автоматически откроем в браузере
    openInBrowser: true
  });
  
  try {
    console.log('🎨 Генерируем 3 демо изображения...');
    console.log('⏳ Это займет примерно 30-45 секунд...\n');
    
    const results = await generator.generateAll();
    
    console.log('\n🎉 ДЕМОНСТРАЦИЯ ЗАВЕРШЕНА!');
    console.log(`📊 Результаты:`);
    console.log(`   - Успешно создано: ${results.successCount} изображений`);
    console.log(`   - Сохранено в: ${results.outputDir}`);
    console.log(`   - HTML галерея открыта в браузере`);
    
    console.log('\n💡 Совет: Используйте эту фабрику для создания своих генераторов!');
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.log('\n💡 Проверьте, что REPLICATE_API_TOKEN настроен в .env файле');
  }
}

// Запуск демо
if (require.main === module) {
  runDemo();
}
