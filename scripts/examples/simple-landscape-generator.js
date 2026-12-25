#!/usr/bin/env node

/**
 * 🏞️ ПРОСТОЙ ГЕНЕРАТОР ЛАНДШАФТОВ
 * 
 * Пример использования фабрики для генерации изображений
 * без референсных изображений
 */

const { GeneratorFactory } = require('../utils/universal-generator-factory');

// Промпты для ландшафтов
const landscapePrompts = [
  {
    title: "Утренние горы",
    prompt: "Majestic mountain landscape at sunrise, golden hour lighting, mist in valleys, snow-capped peaks, photorealistic, 16:9"
  },
  {
    title: "Тропический закат",
    prompt: "Tropical beach sunset with palm trees, vibrant orange and purple sky, calm ocean waves, cinematic composition, 16:9"
  },
  {
    title: "Осенний лес",
    prompt: "Autumn forest with colorful leaves, sunlight filtering through trees, peaceful path, warm colors, photorealistic, 16:9"
  }
];

// Запуск генератора
async function generateLandscapes() {
  const generator = GeneratorFactory.createCustomGenerator({
    name: 'Simple Landscape Generator',
    description: '🏞️ Генерация красивых ландшафтов',
    
    // Используем базовую модель без референсов
    apiModel: 'black-forest-labs/flux-schnell',
    
    // Промпты
    prompts: landscapePrompts,
    
    // Выходная директория
    outputBaseDir: 'output/landscapes',
    
    // Без референсных изображений
    referenceImages: [],
    
    // Быстрая генерация
    delayBetweenRequests: 1000
  });
  
  try {
    const results = await generator.generateAll();
    console.log('\n🏞️ Ландшафты созданы!');
    console.log(`🖼️ Изображений: ${results.successCount}`);
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
  }
}

// Запуск
if (require.main === module) {
  generateLandscapes();
}
