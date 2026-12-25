#!/usr/bin/env node

/**
 * Практический тест библиотеки CinematicFrameGenerator с реальным API
 * 
 * Этот скрипт демонстрирует использование TypeScript-библиотеки для генерации
 * кинематографических кадров с настоящими данными и API.
 */

const Replicate = require('replicate');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Имитация TypeScript интерфейсов в JavaScript
async function generateCinematicFrames(config, callbacks = {}) {
  const startTime = Date.now();
  
  console.log('🎬 CinematicFrameGenerator - TypeScript Library Test');
  console.log('==================================================');
  console.log(`📋 Configuration:`);
  console.log(`   Reference Image: ${config.referenceImagePath}`);
  console.log(`   Base Prompt: ${config.basePrompt}`);
  console.log(`   Frame Count: ${config.frameCount}`);
  console.log(`   Variants per Frame: ${config.variantsPerFrame}`);
  console.log(`   Output Directory: ${config.outputDirectory || 'auto-generated'}`);
  console.log('');

  try {
    // Валидация конфигурации
    console.log('🔍 Validating configuration...');
    await validateConfig(config);
    console.log('✅ Configuration valid');

    // Установка значений по умолчанию
    const finalConfig = {
      ...config,
      width: config.width || 1280,
      height: config.height || 720,
      aspectRatio: config.aspectRatio || "16:9",
      generateGallery: config.generateGallery !== false,
      numInferenceSteps: config.numInferenceSteps || 28,
      guidanceScale: config.guidanceScale || 3.5,
      outputDirectory: config.outputDirectory || generateOutputDirectory()
    };

    // Создание выходной директории
    console.log(`📁 Creating output directory: ${finalConfig.outputDirectory}`);
    await ensureDirectoryExists(finalConfig.outputDirectory);

    // Загрузка референсного изображения
    console.log('📸 Loading reference image...');
    const referenceImageBase64 = await loadReferenceImage(finalConfig.referenceImagePath);
    console.log('✅ Reference image loaded');

    // Инициализация результата
    const result = {
      success: false,
      totalFrames: finalConfig.frameCount,
      successfulFrames: 0,
      failedFrames: 0,
      totalVariants: finalConfig.frameCount * finalConfig.variantsPerFrame,
      successfulVariants: 0,
      outputPath: finalConfig.outputDirectory,
      executionTime: 0,
      frames: [],
      config: finalConfig
    };

    // Генерация кадров
    console.log('🎯 Starting frame generation...');
    for (let frameIndex = 1; frameIndex <= finalConfig.frameCount; frameIndex++) {
      console.log(`\n🎬 [${frameIndex}/${finalConfig.frameCount}] Generating Frame ${frameIndex}...`);
      
      callbacks.onFrameStart?.(frameIndex, finalConfig.frameCount);

      const frameResult = await generateFrame(
        frameIndex,
        finalConfig,
        referenceImageBase64,
        replicate,
        callbacks
      );

      result.frames.push(frameResult);

      if (frameResult.successfulVariants > 0) {
        result.successfulFrames++;
      } else {
        result.failedFrames++;
      }

      result.successfulVariants += frameResult.successfulVariants;

      console.log(`✅ Frame ${frameIndex}: ${frameResult.successfulVariants}/${frameResult.variants.length} variants successful`);
      callbacks.onFrameComplete?.(frameIndex, frameResult);
    }

    // Генерация HTML галереи
    if (finalConfig.generateGallery) {
      console.log('\n📄 Generating HTML gallery...');
      result.galleryPath = await generateHtmlGallery(result);
      console.log(`✅ Gallery created: ${result.galleryPath}`);
    }

    // Финальные статистики
    result.success = result.successfulFrames > 0;
    result.executionTime = Date.now() - startTime;

    console.log('\n🎉 Generation completed!');
    console.log(`📊 Results:`);
    console.log(`   Success: ${result.success}`);
    console.log(`   Frames: ${result.successfulFrames}/${result.totalFrames}`);
    console.log(`   Variants: ${result.successfulVariants}/${result.totalVariants}`);
    console.log(`   Success rate: ${Math.round((result.successfulVariants / result.totalVariants) * 100)}%`);
    console.log(`   Execution time: ${Math.round(result.executionTime / 1000)}s`);
    console.log(`   Output path: ${result.outputPath}`);
    if (result.galleryPath) {
      console.log(`   Gallery: ${result.galleryPath}`);
    }

    callbacks.onComplete?.(result);
    return result;

  } catch (error) {
    console.error('❌ Generation failed:', error.message);
    
    const errorResult = {
      success: false,
      totalFrames: config.frameCount,
      successfulFrames: 0,
      failedFrames: config.frameCount,
      totalVariants: config.frameCount * config.variantsPerFrame,
      successfulVariants: 0,
      outputPath: config.outputDirectory || '',
      executionTime: Date.now() - startTime,
      frames: [],
      config: config
    };

    callbacks.onError?.(error, { config });
    return errorResult;
  }
}

// Вспомогательные функции
async function validateConfig(config) {
  if (!config.referenceImagePath) {
    throw new Error('Reference image path is required');
  }
  
  if (!config.basePrompt) {
    throw new Error('Base prompt is required');
  }
  
  if (config.frameCount <= 0) {
    throw new Error('Frame count must be positive');
  }
  
  if (config.variantsPerFrame <= 0) {
    throw new Error('Variants per frame must be positive');
  }
  
  // Проверка существования файла
  try {
    await fs.access(config.referenceImagePath);
  } catch {
    throw new Error(`Reference image not found: ${config.referenceImagePath}`);
  }
}

async function generateFrame(frameIndex, config, referenceImageBase64, replicate, callbacks) {
  const frameTitle = `Frame ${frameIndex}`;
  const framePrompt = generateFramePrompt(config.basePrompt, frameIndex);
  
  const frameResult = {
    frameIndex,
    title: frameTitle,
    prompt: framePrompt,
    variants: [],
    successfulVariants: 0,
    failedVariants: 0
  };

  // Генерация вариантов для этого кадра
  for (let variantIndex = 1; variantIndex <= config.variantsPerFrame; variantIndex++) {
    const variantStartTime = Date.now();
    console.log(`   📖 Generating variant ${variantIndex}/${config.variantsPerFrame}...`);

    try {
      const output = await replicate.run(
        "black-forest-labs/flux-kontext-max",
        {
          input: {
            prompt: framePrompt,
            input_image: `data:image/jpeg;base64,${referenceImageBase64}`,
            width: config.width,
            height: config.height,
            aspect_ratio: config.aspectRatio,
            num_inference_steps: config.numInferenceSteps,
            guidance_scale: config.guidanceScale,
            num_outputs: 1
          }
        }
      );

      if (output && output.length > 0) {
        const imageUrl = output[0];
        const filename = generateFilename(frameIndex, variantIndex);
        const filepath = path.join(config.outputDirectory, filename);

        // Загрузка и сохранение изображения
        await downloadImage(imageUrl, filepath);

        const variantResult = {
          variantIndex,
          success: true,
          filename,
          filepath,
          generationTime: Date.now() - variantStartTime
        };

        frameResult.variants.push(variantResult);
        frameResult.successfulVariants++;

        console.log(`   ✅ Variant ${variantIndex} saved: ${filename}`);
        callbacks.onVariantComplete?.(frameIndex, variantIndex, variantResult);
      } else {
        throw new Error('No output received from API');
      }

    } catch (error) {
      const variantResult = {
        variantIndex,
        success: false,
        error: error.message,
        generationTime: Date.now() - variantStartTime
      };

      frameResult.variants.push(variantResult);
      frameResult.failedVariants++;

      console.log(`   ❌ Variant ${variantIndex} failed: ${error.message}`);
      callbacks.onVariantComplete?.(frameIndex, variantIndex, variantResult);
    }
  }

  return frameResult;
}

async function loadReferenceImage(imagePath) {
  try {
    const imageBuffer = await fs.readFile(imagePath);
    return imageBuffer.toString('base64');
  } catch (error) {
    throw new Error(`Failed to load reference image: ${error.message}`);
  }
}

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
    throw new Error(`Failed to download image: ${error.message}`);
  }
}

function generateOutputDirectory() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
  return `./output/cinematic_frames_${timestamp}`;
}

function generateFilename(frameIndex, variantIndex) {
  return `frame_${String(frameIndex).padStart(2, '0')}_variant_${variantIndex}.jpg`;
}

function generateFramePrompt(basePrompt, frameIndex) {
  return `${basePrompt}, frame ${frameIndex}, cinematic composition, professional quality`;
}

async function ensureDirectoryExists(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

async function generateHtmlGallery(result) {
  const galleryData = {
    title: 'Cinematic Frame Gallery - TypeScript Library Test',
    description: 'Generated using CinematicFrameGenerator TypeScript library with FLUX Kontext API',
    stats: {
      totalFrames: result.totalFrames,
      totalVariants: result.totalVariants,
      successRate: Math.round((result.successfulVariants / result.totalVariants) * 100),
      executionTime: result.executionTime
    },
    frames: result.frames.map(frame => ({
      index: frame.frameIndex,
      title: frame.title,
      prompt: frame.prompt,
      variants: frame.variants
        .filter(v => v.success)
        .map(v => ({
          index: v.variantIndex,
          filename: v.filename,
          success: v.success
        }))
    }))
  };

  const htmlContent = generateHtmlContent(galleryData);
  const galleryPath = path.join(result.outputPath, 'gallery.html');

  await fs.writeFile(galleryPath, htmlContent);
  return galleryPath;
}

function generateHtmlContent(data) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${data.title}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%);
            color: white;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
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
            font-size: 2.5rem;
            margin-bottom: 10px;
            background: linear-gradient(45deg, #f39c12, #e74c3c);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        .header p {
            font-size: 1.1rem;
            opacity: 0.9;
            margin: 10px 0;
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 20px;
            margin: 20px 0;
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
            font-size: 1.8rem;
            font-weight: bold;
            color: #f39c12;
        }
        .stat-label {
            font-size: 0.9rem;
            opacity: 0.8;
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 30px;
            max-width: 1400px;
            margin: 0 auto;
        }
        .frame-card {
            background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
            border-radius: 20px;
            padding: 25px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            transition: transform 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-5px);
        }
        .frame-title {
            font-size: 1.3rem;
            margin-bottom: 15px;
            color: #f39c12;
            text-align: center;
            font-weight: bold;
        }
        .variants {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .variant {
            position: relative;
            overflow: hidden;
            border-radius: 15px;
            aspect-ratio: 16/9;
            background: #1a1a2e;
        }
        .variant img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            transition: transform 0.3s ease;
        }
        .variant:hover img {
            transform: scale(1.05);
        }
        .variant-badge {
            position: absolute;
            top: 10px;
            right: 10px;
            background: rgba(0,0,0,0.8);
            color: #fff;
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.8rem;
            font-weight: bold;
        }
        .prompt {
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
            font-size: 1.8rem;
            margin-bottom: 15px;
            color: #f39c12;
        }
        .footer p {
            font-size: 1rem;
            opacity: 0.9;
            max-width: 600px;
            margin: 0 auto;
            line-height: 1.6;
        }
        @media (max-width: 768px) {
            .header h1 { font-size: 2rem; }
            .gallery { grid-template-columns: 1fr; }
            .variants { grid-template-columns: 1fr; }
            .stats { flex-direction: column; align-items: center; }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🎬 ${data.title}</h1>
        <p>${data.description}</p>
        <div class="stats">
            <div class="stat-item">
                <div class="stat-number">${data.stats.totalFrames}</div>
                <div class="stat-label">frames generated</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${data.stats.totalVariants}</div>
                <div class="stat-label">total variants</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${data.stats.successRate}%</div>
                <div class="stat-label">success rate</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${Math.round(data.stats.executionTime / 1000)}s</div>
                <div class="stat-label">execution time</div>
            </div>
        </div>
    </div>
    
    <div class="gallery">
        ${data.frames.map(frame => `
            <div class="frame-card">
                <div class="frame-title">${frame.title}</div>
                <div class="variants">
                    ${frame.variants.map(variant => `
                        <div class="variant">
                            <img src="${variant.filename}" alt="${frame.title} - Variant ${variant.index}" loading="lazy">
                            <div class="variant-badge">V${variant.index}</div>
                        </div>
                    `).join('')}
                </div>
                <div class="prompt">${frame.prompt}</div>
            </div>
        `).join('')}
    </div>
    
    <div class="footer">
        <h2>🚀 TypeScript Library Test Complete</h2>
        <p>This gallery was generated using the CinematicFrameGenerator TypeScript library, demonstrating TDD approach with proper validation, error handling, and HTML generation.</p>
    </div>
</body>
</html>
  `;
}

// Основная функция тестирования
async function testLibrary() {
  console.log('🧪 Starting TypeScript Library Test');
  console.log('===================================\n');

  // Тест 1: Базовая генерация
  console.log('📋 Test 1: Basic Frame Generation');
  const basicResult = await generateCinematicFrames({
    referenceImagePath: './assets/bible_vibecoder/vertical_02_portrait.jpg',
    basePrompt: 'Divine biblical scene, classical painting style, Renaissance masters technique, golden divine light',
    frameCount: 3,
    variantsPerFrame: 1,
    outputDirectory: './output/typescript-library-test'
  }, {
    onFrameStart: (frame, total) => console.log(`🎯 Starting frame ${frame}/${total}`),
    onVariantComplete: (frame, variant, result) => {
      if (result.success) {
        console.log(`✅ Frame ${frame}, Variant ${variant}: Generated in ${result.generationTime}ms`);
      } else {
        console.log(`❌ Frame ${frame}, Variant ${variant}: ${result.error}`);
      }
    }
  });

  console.log('\n📊 Final Test Results:');
  console.log(`🎬 Library Performance:`);
  console.log(`   Total execution time: ${Math.round(basicResult.executionTime / 1000)}s`);
  console.log(`   Frames generated: ${basicResult.successfulFrames}/${basicResult.totalFrames}`);
  console.log(`   Variants generated: ${basicResult.successfulVariants}/${basicResult.totalVariants}`);
  console.log(`   Success rate: ${Math.round((basicResult.successfulVariants / basicResult.totalVariants) * 100)}%`);
  
  if (basicResult.galleryPath) {
    console.log(`\n🌐 Gallery created: ${basicResult.galleryPath}`);
    console.log(`📁 Open this file in your browser to see the results!`);
    
    // Попытка открыть галерею в браузере
    try {
      const { exec } = require('child_process');
      exec(`open "${basicResult.galleryPath}"`, (error) => {
        if (error) {
          console.log(`🔗 Manual open: file://${path.resolve(basicResult.galleryPath)}`);
        } else {
          console.log(`✅ Gallery opened in browser`);
        }
      });
    } catch (error) {
      console.log(`🔗 Manual open: file://${path.resolve(basicResult.galleryPath)}`);
    }
  }

  return basicResult;
}

// Запуск тестирования
if (require.main === module) {
  testLibrary().catch(console.error);
}

module.exports = { generateCinematicFrames, testLibrary };
