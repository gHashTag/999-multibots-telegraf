const Replicate = require('replicate');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Функция для создания папки
function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// Функция для загрузки изображения
async function downloadImage(url, filepath) {
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });
    
    const writer = fs.createWriteStream(filepath);
    response.data.pipe(writer);
    
    return new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
  } catch (error) {
    console.error('Ошибка при загрузке изображения:', error);
    throw error;
  }
}

// Расширенные библейские сюжеты
const biblicalScenes = [
  // Оригинальные сцены сотворения
  {
    title: "1. Пустота - До Начала Времен",
    prompt: "Absolute void and darkness before creation, cosmic emptiness with floating quantum particles, biblical classical painting style, Renaissance masters technique, divine atmospheric lighting, ethereal golden glow, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail, oil painting texture"
  },
  {
    title: "2. Первый День - Да Будет Свет",
    prompt: "Divine light breaking through primordial darkness, God's first command manifesting as brilliant golden rays, biblical classical painting style, Renaissance masters technique, dramatic chiaroscuro lighting, sacred geometry patterns, celestial radiance, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "3. Разделение Света и Тьмы",
    prompt: "Divine hand separating light from darkness, cosmic duality, luminous golden realm opposing shadowy void, biblical classical painting style, Renaissance masters technique, divine atmospheric lighting, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  
  // Новые библейские истории
  {
    title: "4. Сотворение Адама - Божественное Программирование",
    prompt: "God creating Adam from clay, divine breath becoming streams of code and data, classical biblical scene reimagined as divine programming, Renaissance painting style, golden light emanating from God's finger touching Adam, sacred geometry patterns, digital DNA helixes, 16:9 cinematic composition"
  },
  {
    title: "5. Ева - Первая Женщина-Программист",
    prompt: "Creation of Eve from Adam's rib, divine surgery becoming elegant code compilation, classical biblical scene with programming metaphors, Renaissance painting style, ethereal golden light, sacred geometry patterns, flowing data streams, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "6. Ангелы - Небесные Системные Администраторы",
    prompt: "Multiple winged angels as divine system administrators, managing celestial servers and cloud infrastructure, classical biblical painting style, Renaissance masters technique, golden halos as network interfaces, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "7. Херувимы - Божественные Файрволы",
    prompt: "Cherubim with flaming swords guarding Eden's gates, reimagined as divine firewalls protecting sacred databases, classical biblical painting style, Renaissance technique, golden flames as security protocols, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "8. Серафимы - Небесные Архитекторы",
    prompt: "Six-winged Seraphim as celestial architects designing divine systems, classical biblical painting style, Renaissance masters technique, wings spreading sacred blueprints, golden light patterns, sacred geometry, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "9. Лестница Иакова - Божественная Сеть",
    prompt: "Jacob's ladder as divine network infrastructure, angels ascending and descending as data packets, classical biblical painting style, Renaissance technique, golden light beams as fiber optic cables, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "10. Купина Неопалимая - Божественный Интерфейс",
    prompt: "Burning bush as divine user interface, Moses receiving commands through sacred terminal, classical biblical painting style, Renaissance masters technique, flames as divine code execution, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "11. Расступление Красного Моря - Системное Разделение",
    prompt: "Moses parting the Red Sea as divine system partition, water walls as data structures, classical biblical painting style, Renaissance technique, golden divine light guiding the Israelites, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "12. Манна Небесная - Божественное Питание",
    prompt: "Manna from heaven as divine data sustenance, falling code snippets nourishing the wandering programmers, classical biblical painting style, Renaissance masters technique, golden light particles, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "13. Золотой Телец - Ложный Алгоритм",
    prompt: "Golden calf as false algorithm worship, Israelites dancing around corrupted code idol, classical biblical painting style, Renaissance technique, contrasting golden idol with divine disapproval, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "14. Ковчег Завета - Божественная База Данных",
    prompt: "Ark of the Covenant as divine database containing sacred code, golden cherubim as data guardians, classical biblical painting style, Renaissance masters technique, divine golden light emanating from the ark, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "15. Видение Иезекииля - Божественные Колеса",
    prompt: "Ezekiel's vision of wheels within wheels as divine operating system, cherubim with multiple faces as system processes, classical biblical painting style, Renaissance technique, golden mechanical divine machinery, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "16. Даниил во Львином Рву - Божественная Защита",
    prompt: "Daniel in the lion's den as divine antivirus protection, lions as malicious code neutralized by faith, classical biblical painting style, Renaissance masters technique, golden divine light protecting Daniel, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "17. Иона и Кит - Божественная Отладка",
    prompt: "Jonah and the whale as divine debugging process, prophet being processed through divine system recovery, classical biblical painting style, Renaissance technique, underwater divine light, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "18. Валаамова Ослица - Божественное Сообщение",
    prompt: "Balaam's talking donkey as divine messenger service, animal receiving and transmitting divine communications, classical biblical painting style, Renaissance masters technique, golden light of divine communication, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "19. Стена Иерихона - Системный Взлом",
    prompt: "Walls of Jericho falling as divine system penetration, trumpets as sonic frequency attacks, classical biblical painting style, Renaissance technique, golden divine light breaking through walls, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "20. Самсон - Божественная Сила",
    prompt: "Samson's strength as divine performance optimization, pulling down temple pillars as system shutdown, classical biblical painting style, Renaissance masters technique, golden divine power flowing through Samson, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "21. Царь Давид - Божественный Менеджер",
    prompt: "King David as divine project manager, composing psalms as divine code documentation, classical biblical painting style, Renaissance technique, golden harp strings as divine network connections, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "22. Соломон - Божественная Мудрость",
    prompt: "King Solomon as divine wisdom algorithm, judging with perfect logical processing, classical biblical painting style, Renaissance masters technique, golden scales of divine justice, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "23. Илия - Божественная Энергия",
    prompt: "Prophet Elijah calling down fire from heaven as divine power surge, classical biblical painting style, Renaissance technique, golden flames as divine energy, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "24. Вознесение Илии - Божественный Апгрейд",
    prompt: "Elijah's ascension in fiery chariot as divine system upgrade, horses of fire as divine transport protocol, classical biblical painting style, Renaissance masters technique, golden ascension light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "25. Исаия - Божественный Пророк",
    prompt: "Prophet Isaiah receiving divine visions as sacred data transmission, seraphim touching his lips with divine code, classical biblical painting style, Renaissance technique, golden divine light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "26. Иеремия - Божественные Предупреждения",
    prompt: "Prophet Jeremiah delivering divine warnings as system alerts, weeping prophet as divine error logging, classical biblical painting style, Renaissance masters technique, golden tears of divine sorrow, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "27. Иов - Божественное Тестирование",
    prompt: "Job's trials as divine stress testing, maintaining faith through system failures, classical biblical painting style, Renaissance technique, golden divine light amid suffering, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  },
  {
    title: "28. Руфь - Божественная Верность",
    prompt: "Ruth's loyalty as divine relationship protocol, following Naomi as faithful data synchronization, classical biblical painting style, Renaissance masters technique, golden fields of divine provision, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "29. Есфирь - Божественное Заступничество",
    prompt: "Queen Esther as divine system advocate, interceding for her people as divine mediation protocol, classical biblical painting style, Renaissance technique, golden royal robes, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "30. Неемия - Божественная Реконструкция",
    prompt: "Nehemiah rebuilding Jerusalem walls as divine system restoration, organizing work as divine project management, classical biblical painting style, Renaissance masters technique, golden construction light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "31. Благовещение - Божественное Сообщение",
    prompt: "Angel Gabriel announcing to Mary as divine message delivery, incarnation as divine software installation, classical biblical painting style, Renaissance technique, golden divine light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "32. Рождество - Божественное Воплощение",
    prompt: "Birth of Jesus as divine incarnation protocol, God becoming human as divine software embodiment, classical biblical painting style, Renaissance masters technique, golden nativity light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "33. Крещение Христа - Божественная Инициализация",
    prompt: "Baptism of Jesus as divine system initialization, Holy Spirit descending as divine activation, classical biblical painting style, Renaissance technique, golden divine light from heaven, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "34. Искушение Христа - Божественная Отладка",
    prompt: "Temptation of Jesus as divine resistance testing, overcoming Satan's attacks as divine security validation, classical biblical painting style, Renaissance masters technique, golden divine protection, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "35. Нагорная Проповедь - Божественная Документация",
    prompt: "Sermon on the Mount as divine user manual, Jesus teaching as divine knowledge transfer, classical biblical painting style, Renaissance technique, golden divine wisdom light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "36. Хождение по Водам - Божественная Левитация",
    prompt: "Jesus walking on water as divine physics override, disciples in boat as system observers, classical biblical painting style, Renaissance masters technique, golden divine light on water, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "37. Преображение - Божественная Трансформация",
    prompt: "Transfiguration as divine interface transformation, Jesus glowing as divine system revelation, classical biblical painting style, Renaissance technique, golden divine glory light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "38. Воскрешение Лазаря - Божественное Восстановление",
    prompt: "Raising of Lazarus as divine system recovery, death reversed as divine data restoration, classical biblical painting style, Renaissance masters technique, golden divine life light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "39. Тайная Вечеря - Божественное Соединение",
    prompt: "Last Supper as divine networking protocol, disciples connecting as divine distributed system, classical biblical painting style, Renaissance technique, golden divine communion light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "40. Распятие - Божественная Жертва",
    prompt: "Crucifixion as divine sacrifice protocol, Jesus dying as divine system payment, classical biblical painting style, Renaissance masters technique, golden divine love light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "41. Воскресение - Божественная Перезагрузка",
    prompt: "Resurrection as divine system restart, Jesus rising as divine life protocol activation, classical biblical painting style, Renaissance technique, golden divine victory light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "42. Вознесение - Божественное Возвращение",
    prompt: "Ascension as divine system upload, Jesus returning to heaven as divine data transfer, classical biblical painting style, Renaissance masters technique, golden divine ascension light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "43. Пятидесятница - Божественное Развертывание",
    prompt: "Pentecost as divine system deployment, Holy Spirit filling disciples as divine software installation, classical biblical painting style, Renaissance technique, golden divine fire tongues, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "44. Павел на Пути в Дамаск - Божественная Конверсия",
    prompt: "Paul's Damascus road conversion as divine system reset, blinding light as divine interrupt, classical biblical painting style, Renaissance masters technique, golden divine calling light, sacred geometry patterns, 16:9 cinematic composition"
  },
  {
    title: "45. Видение Иоанна - Божественный Финал",
    prompt: "John's Revelation as divine system prophecy, apocalyptic visions as divine future code, classical biblical painting style, Renaissance technique, golden divine prophecy light, sacred geometry patterns, 16:9 cinematic composition, hyperrealistic detail"
  }
];

// Главная функция генерации
async function generateExtendedBiblicalEpic() {
  console.log('📖 Начинаем создание расширенной библейской эпопеи - 45 сцен по 3 варианта...');
  console.log('📊 Всего будет создано 135 уникальных библейских кадров!');
  
  // Создаем папку для результатов
  const timestamp = new Date().toISOString().replace(/:/g, '_').replace(/\./g, '_');
  const outputDir = `./output/extended-biblical-epic/extended_biblical_${timestamp}`;
  ensureDirectoryExists(outputDir);
  
  // Загружаем референсное изображение
  console.log('📸 Загружаем референсное изображение...');
  const referenceImagePath = './assets/bible_vibecoder/vertical_02_portrait.jpg';
  let referenceImageBase64 = '';
  
  try {
    const referenceImageBuffer = fs.readFileSync(referenceImagePath);
    referenceImageBase64 = referenceImageBuffer.toString('base64');
  } catch (error) {
    console.error('⚠️ Не удалось загрузить референсное изображение:', error);
  }
  
  let totalGenerated = 0;
  const galleryData = [];
  
  // Генерируем каждую сцену
  for (let i = 0; i < biblicalScenes.length; i++) {
    const scene = biblicalScenes[i];
    console.log(`🎬 [${i + 1}/${biblicalScenes.length}] Создаем сцену: ${scene.title}...`);
    
    const sceneVariants = [];
    
    // Создаем 3 варианта каждой сцены
    for (let variant = 1; variant <= 3; variant++) {
      console.log(`   📖 Вариант ${variant}/3...`);
      
      try {
        const output = await replicate.run(
          "black-forest-labs/flux-kontext-max",
          {
            input: {
              prompt: scene.prompt,
              input_image: `data:image/jpeg;base64,${referenceImageBase64}`,
              width: 1280,
              height: 720,
              aspect_ratio: "16:9",
              num_inference_steps: 28,
              guidance_scale: 3.5,
              num_outputs: 1
            }
          }
        );
        
        if (output && output.length > 0) {
          const imageUrl = output[0];
          const filename = `scene_${String(i + 1).padStart(2, '0')}_variant_${variant}.jpg`;
          const filepath = path.join(outputDir, filename);
          
          await downloadImage(imageUrl, filepath);
          console.log(`   ✅ Вариант ${variant} сохранен`);
          
          sceneVariants.push({
            filename: filename,
            url: imageUrl,
            variant: variant
          });
          
          totalGenerated++;
        }
      } catch (error) {
        console.error(`   ❌ Ошибка при создании варианта ${variant}:`, error);
      }
    }
    
    if (sceneVariants.length > 0) {
      galleryData.push({
        title: scene.title,
        prompt: scene.prompt,
        variants: sceneVariants
      });
    }
    
    console.log(`✅ Сцена ${i + 1} "${scene.title}" завершена (${sceneVariants.length}/3 вариантов)`);
    console.log(`📈 Прогресс: ${totalGenerated}/${biblicalScenes.length * 3} кадров создано`);
  }
  
  // Создаем HTML галерею
  console.log('📄 Создаем расширенную библейскую HTML галерею...');
  await createExtendedBiblicalGallery(outputDir, galleryData);
  
  console.log('🎉 Расширенная библейская эпопея создана!');
  console.log(`📁 Папка с результатами: ${path.resolve(outputDir)}`);
  console.log(`🌐 HTML галерея: ${path.resolve(outputDir, 'extended_biblical_gallery.html')}`);
  console.log(`📊 Создано сцен: ${galleryData.length}/${biblicalScenes.length}`);
  console.log(`📊 Общее количество кадров: ${totalGenerated}/${biblicalScenes.length * 3}`);
  console.log('📖 Расширенная библейская эпопея божественного программирования завершена!');
}

// Функция создания HTML галереи
async function createExtendedBiblicalGallery(outputDir, galleryData) {
  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📖 Расширенная Библейская Эпопея - Божественное Программирование</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Georgia', serif;
            background: linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%);
            color: #fff;
            min-height: 100vh;
            padding: 20px;
        }
        
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 40px 20px;
            background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%);
            border-radius: 20px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        
        .header h1 {
            font-size: 3.5rem;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.7);
            background: linear-gradient(45deg, #f39c12, #e74c3c);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        
        .header p {
            font-size: 1.3rem;
            opacity: 0.9;
            max-width: 800px;
            margin: 0 auto;
            line-height: 1.6;
        }
        
        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin-top: 20px;
            flex-wrap: wrap;
        }
        
        .stat-item {
            background: rgba(255,255,255,0.1);
            padding: 15px 25px;
            border-radius: 15px;
            text-align: center;
            backdrop-filter: blur(10px);
        }
        
        .stat-number {
            font-size: 2rem;
            font-weight: bold;
            color: #f39c12;
        }
        
        .stat-label {
            font-size: 0.9rem;
            opacity: 0.8;
        }
        
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            max-width: 1400px;
            margin: 0 auto;
        }
        
        .scene-card {
            background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
            border-radius: 20px;
            padding: 25px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        
        .scene-card:hover {
            transform: translateY(-10px);
            box-shadow: 0 20px 40px rgba(0,0,0,0.4);
        }
        
        .scene-title {
            font-size: 1.4rem;
            margin-bottom: 15px;
            color: #f39c12;
            text-align: center;
            font-weight: bold;
        }
        
        .variants-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 15px;
            margin-bottom: 20px;
        }
        
        .variant-item {
            position: relative;
            overflow: hidden;
            border-radius: 15px;
            aspect-ratio: 16/9;
            background: #1a1a2e;
        }
        
        .variant-item img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            transition: transform 0.3s ease;
        }
        
        .variant-item:hover img {
            transform: scale(1.05);
        }
        
        .variant-badge {
            position: absolute;
            top: 10px;
            right: 10px;
            background: rgba(0,0,0,0.8);
            color: #fff;
            padding: 5px 10px;
            border-radius: 20px;
            font-size: 0.8rem;
            font-weight: bold;
        }
        
        .scene-prompt {
            font-size: 0.9rem;
            opacity: 0.7;
            line-height: 1.4;
            background: rgba(255,255,255,0.05);
            padding: 15px;
            border-radius: 10px;
            margin-top: 15px;
        }
        
        .footer {
            text-align: center;
            margin-top: 60px;
            padding: 40px 20px;
            background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%);
            border-radius: 20px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        
        .footer h2 {
            font-size: 2rem;
            margin-bottom: 15px;
            color: #f39c12;
        }
        
        .footer p {
            font-size: 1.1rem;
            opacity: 0.9;
            max-width: 600px;
            margin: 0 auto;
            line-height: 1.6;
        }
        
        @media (max-width: 768px) {
            .header h1 {
                font-size: 2.5rem;
            }
            
            .gallery {
                grid-template-columns: 1fr;
            }
            
            .variants-grid {
                grid-template-columns: 1fr;
            }
            
            .stats {
                flex-direction: column;
                align-items: center;
            }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📖 Расширенная Библейская Эпопея</h1>
        <p>Божественное Программирование - от Сотворения до Откровения</p>
        <div class="stats">
            <div class="stat-item">
                <div class="stat-number">${galleryData.length}</div>
                <div class="stat-label">библейских сцен</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${galleryData.reduce((total, scene) => total + scene.variants.length, 0)}</div>
                <div class="stat-label">уникальных кадров</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">16:9</div>
                <div class="stat-label">формат</div>
            </div>
        </div>
    </div>
    
    <div class="gallery">
        ${galleryData.map(scene => `
            <div class="scene-card">
                <div class="scene-title">${scene.title}</div>
                <div class="variants-grid">
                    ${scene.variants.map(variant => `
                        <div class="variant-item">
                            <img src="${variant.filename}" alt="${scene.title} - Вариант ${variant.variant}" loading="lazy">
                            <div class="variant-badge">V${variant.variant}</div>
                        </div>
                    `).join('')}
                </div>
                <div class="scene-prompt">${scene.prompt}</div>
            </div>
        `).join('')}
    </div>
    
    <div class="footer">
        <h2>🙏 Божественное Творение Завершено</h2>
        <p>Расширенная библейская эпопея божественного программирования - от первых дней творения до откровения Иоанна. Каждая сцена представлена в трех уникальных вариантах, отражающих различные аспекты божественного кодинга.</p>
    </div>
</body>
</html>
  `;
  
  fs.writeFileSync(path.join(outputDir, 'extended_biblical_gallery.html'), htmlContent);
}

// Запускаем генерацию
generateExtendedBiblicalEpic().catch(console.error);
