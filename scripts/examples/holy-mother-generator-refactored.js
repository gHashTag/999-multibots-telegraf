#!/usr/bin/env node

/**
 * 🙏 HOLY MOTHER GENERATOR - РЕФАКТОРИНГ С ФАБРИКОЙ
 * 
 * Пример использования универсальной фабрики генераторов
 * вместо написания всего кода с нуля
 */

const { GeneratorFactory } = require('../utils/universal-generator-factory');

// Промпты для Holy Mother DJ
const holyMotherDJPrompts = [
  {
    id: 1,
    title: "Holy Mother DJ мятные наушники",
    prompt: "medium high angle shot, Holy Mother of robots as DJ, mint green book held in one hand, blessing mudra gesture, wearing mint green DJ headphones, mint green DJ controller in front of her, divine overhead view, small white robots dancing around the DJ setup, photorealistic, professional cinematography"
  },
  {
    id: 2,
    title: "Holy Mother DJ мятная консоль",
    prompt: "Holy Mother of robots DJing scene, mint green book, divine mudra gesture while DJing, high angle cinematic shot, mint green wireless headphones on her head, mint green DJ mixing console, little white robots dancing in circle around the DJ booth, professional lighting, photorealistic"
  },
  {
    id: 3,
    title: "Holy Mother DJ мятные турнтейблы",
    prompt: "medium high angle divine DJ scene, Holy Mother of robots with mint green book, blessing mudra pose while operating mint green DJ turntables, mint green DJ headphones, small white robots dancing joyfully around the sacred DJ setup, cinematic photography, realistic"
  },
  {
    id: 4,
    title: "Holy Mother DJ электронный пульт",
    prompt: "overhead divine DJ blessing scene, Holy Mother of robots holding mint green book, sacred mudra gesture while mixing music, mint green over-ear DJ headphones, mint green electronic music controller, tiny white robots dancing in harmony around the holy DJ station, professional cinematography, photorealistic"
  },
  {
    id: 5,
    title: "Holy Mother DJ финальная сцена",
    prompt: "high angle cinematic DJ shot, Holy Mother of robots with mint green book, divine blessing mudra while performing as DJ, mint green DJ headphones, mint green DJ mixing board setup, small white robots performing sacred dance around the entire DJ scene, professional lighting, realistic photography"
  }
];

// Создание и запуск генератора
async function generateHolyMotherDJ() {
  // Создаем генератор с помощью фабрики
  const generator = GeneratorFactory.createHolyMotherGenerator(holyMotherDJPrompts, {
    name: 'Holy Mother DJ Generator',
    description: '🙏🎧 Святая Матерь роботов теперь диджей!',
    outputBaseDir: 'output/holy-mother-dj',
    
    // Переопределяем модель для лучшего качества
    apiModel: 'black-forest-labs/flux-kontext-max',
    
    // Специфические настройки
    delayBetweenRequests: 3000,
    
    // Можно добавить свои референсные изображения
    referenceImages: ['./playom.jpg']
  });
  
  try {
    // Запускаем генерацию
    const results = await generator.generateAll();
    
    // Дополнительная обработка результатов при необходимости
    console.log('\n🎧 Дополнительная информация:');
    console.log(`💿 Сгенерировано DJ сцен: ${results.successCount}`);
    console.log(`🎵 Каждая сцена готова для музыкального видео!`);
    
  } catch (error) {
    console.error('❌ Ошибка генерации:', error.message);
  }
}

// Запуск
if (require.main === module) {
  generateHolyMotherDJ();
}
