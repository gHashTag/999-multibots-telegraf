const Replicate = require('replicate');
const fs = require('fs').promises;
const path = require('path');

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Базовое изображение в base64 (то же референсное изображение)
const base64Image = `data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=`;

// Создание директории с временной меткой
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outputDir = `white-dress-focal-point-${timestamp}`;

// Базовый промпт
const basePrompt = "woman in white dress as focal point of dance floor, mint green lights radiating from her position, Burning Man White Party climax, desert celebration peak, Nevada festival highlight";

// Вариации для 33 кадров
const promptVariations = [
  `${basePrompt}, extreme close-up of her serene face with mint reflections`,
  `${basePrompt}, wide shot showing her central position on vast dance floor`,
  `${basePrompt}, medium shot of her graceful movement, fabric flowing`,
  `${basePrompt}, overhead view of mint lights creating circles around her`,
  `${basePrompt}, low angle shot emphasizing her ethereal presence`,
  `${basePrompt}, profile shot with desert mountains in background`,
  `${basePrompt}, close-up of her hands raised in dance, mint glow`,
  `${basePrompt}, full body shot showing white dress against desert night`,
  `${basePrompt}, artistic shot through mint-colored smoke and lights`,
  `${basePrompt}, dynamic angle capturing her spin, dress swirling`,
  `${basePrompt}, intimate moment, eyes closed in dance euphoria`,
  `${basePrompt}, wide angle showing crowd gravitating toward her energy`,
  `${basePrompt}, close-up of dress fabric with mint light patterns`,
  `${basePrompt}, dramatic silhouette against bright mint backdrop`,
  `${basePrompt}, medium shot of her joyful expression, arms extended`,
  `${basePrompt}, artistic composition with geometric mint light beams`,
  `${basePrompt}, close-up of her feet dancing on desert sand`,
  `${basePrompt}, panoramic view of the entire White Party scene`,
  `${basePrompt}, detail shot of mint light reflecting off white fabric`,
  `${basePrompt}, emotional close-up showing pure dance bliss`,
  `${basePrompt}, wide shot emphasizing her as the visual anchor`,
  `${basePrompt}, artistic angle through translucent white fabric`,
  `${basePrompt}, medium shot of her graceful arm movements`,
  `${basePrompt}, low angle showing her against star-filled sky`,
  `${basePrompt}, close-up of her radiant smile in mint lighting`,
  `${basePrompt}, full scene with her as the luminous centerpiece`,
  `${basePrompt}, artistic shot of mint lights creating halo effect`,
  `${basePrompt}, dynamic capture of her hair flowing in desert breeze`,
  `${basePrompt}, wide angle showing the energy emanating from her`,
  `${basePrompt}, intimate portrait with soft mint glow on skin`,
  `${basePrompt}, architectural shot of light patterns around her`,
  `${basePrompt}, final moment of dance ecstasy, arms to sky`,
  `${basePrompt}, epic wide shot of her as the party's spiritual center`
];

// Функция для создания HTML отчета
async function createHTMLReport(results, outputDir) {
  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>White Dress Focal Point - Burning Man Scenes</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #f0ffff 0%, #e0f7fa 100%);
            color: #333;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #4dd0e1 0%, #00acc1 100%);
            border-radius: 15px;
            color: white;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }
        .header h1 {
            margin: 0;
            font-size: 2.5em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .header p {
            margin: 10px 0 0 0;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .stats {
            display: flex;
            justify-content: space-around;
            margin-bottom: 40px;
            padding: 20px;
            background: rgba(255,255,255,0.8);
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
        }
        .stat-item {
            text-align: center;
        }
        .stat-number {
            font-size: 2em;
            font-weight: bold;
            color: #00acc1;
        }
        .stat-label {
            color: #666;
            margin-top: 5px;
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-bottom: 40px;
        }
        .scene-card {
            background: rgba(255,255,255,0.9);
            border-radius: 10px;
            padding: 15px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .scene-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        }
        .scene-card img {
            width: 100%;
            height: auto;
            border-radius: 8px;
            margin-bottom: 10px;
        }
        .scene-title {
            font-weight: bold;
            color: #00acc1;
            margin-bottom: 5px;
        }
        .scene-description {
            font-size: 0.9em;
            color: #666;
            line-height: 1.4;
        }
        .error {
            color: #e74c3c;
            font-style: italic;
        }
        .success {
            color: #27ae60;
            font-weight: bold;
        }
        .footer {
            text-align: center;
            margin-top: 40px;
            padding: 20px;
            background: rgba(255,255,255,0.6);
            border-radius: 10px;
            color: #666;
        }
        .mint-accent {
            color: #4dd0e1;
            font-weight: bold;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🤍 White Dress Focal Point Scenes</h1>
            <p>Burning Man White Party - Woman as Central Dance Energy</p>
            <p>Generated on ${new Date().toLocaleString()}</p>
        </div>

        <div class="stats">
            <div class="stat-item">
                <div class="stat-number">${results.length}</div>
                <div class="stat-label">Total Scenes</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${results.filter(r => r.success).length}</div>
                <div class="stat-label">Successful</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${results.filter(r => !r.success).length}</div>
                <div class="stat-label">Failed</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">16:9</div>
                <div class="stat-label">Aspect Ratio</div>
            </div>
        </div>

        <div class="gallery">
            ${results.map((result, index) => `
                <div class="scene-card">
                    <div class="scene-title">Scene ${index + 1}</div>
                    ${result.success ? 
                        `<img src="${result.localPath}" alt="Scene ${index + 1}" />
                         <div class="scene-description success">✅ Generated successfully</div>` :
                        `<div class="scene-description error">❌ Error: ${result.error}</div>`
                    }
                    <div class="scene-description">
                        <strong>Prompt:</strong> ${result.prompt}
                    </div>
                    ${result.success ? 
                        `<div class="scene-description">
                            <strong>File:</strong> ${result.localPath}<br>
                            <strong>Original URL:</strong> <a href="${result.originalUrl}" target="_blank">View</a>
                        </div>` : ''
                    }
                </div>
            `).join('')}
        </div>

        <div class="footer">
            <p>Generated using <span class="mint-accent">Replicate FLUX Kontext Pro</span></p>
            <p>Format: 1280x720 (16:9) | Style: <span class="mint-accent">Burning Man White Party</span></p>
        </div>
    </div>
</body>
</html>
  `;

  await fs.writeFile(path.join(outputDir, 'report.html'), htmlContent);
}

// Функция для скачивания изображения
async function downloadImage(url, filepath) {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const buffer = await response.arrayBuffer();
    await fs.writeFile(filepath, new Uint8Array(buffer));
    return true;
  } catch (error) {
    console.error(`Error downloading image: ${error}`);
    return false;
  }
}

// Основная функция
async function generateWhiteDressFocalPointScenes() {
  try {
    // Создание директории
    await fs.mkdir(outputDir, { recursive: true });
    console.log(`📁 Created directory: ${outputDir}`);

    const results = [];

    // Генерация изображений
    for (let i = 0; i < promptVariations.length; i++) {
      const prompt = promptVariations[i];
      const sceneNumber = i + 1;
      
      console.log(`\n🎬 Generating scene ${sceneNumber}/33...`);
      console.log(`📝 Prompt: ${prompt}`);

      try {
        const input = {
          prompt: prompt,
          image: base64Image,
          width: 1280,
          height: 720,
          num_outputs: 1,
          aspect_ratio: "16:9",
          output_format: "webp",
          output_quality: 80,
          prompt_strength: 0.8,
          num_inference_steps: 28
        };

        const output = await replicate.run("black-forest-labs/flux-1.1-pro", { input });
        
        if (output && output.length > 0) {
          const imageUrl = output[0];
          const filename = `scene_${sceneNumber.toString().padStart(2, '0')}_white_dress_focal.webp`;
          const filepath = path.join(outputDir, filename);
          
          const downloaded = await downloadImage(imageUrl, filepath);
          
          if (downloaded) {
            results.push({
              success: true,
              prompt: prompt,
              originalUrl: imageUrl,
              localPath: filename,
              sceneNumber: sceneNumber
            });
            console.log(`✅ Scene ${sceneNumber} saved as ${filename}`);
          } else {
            results.push({
              success: false,
              prompt: prompt,
              error: 'Failed to download image',
              sceneNumber: sceneNumber
            });
            console.log(`❌ Scene ${sceneNumber} failed to download`);
          }
        } else {
          results.push({
            success: false,
            prompt: prompt,
            error: 'No output from API',
            sceneNumber: sceneNumber
          });
          console.log(`❌ Scene ${sceneNumber} - no output from API`);
        }

        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000));

      } catch (error) {
        results.push({
          success: false,
          prompt: prompt,
          error: error.message,
          sceneNumber: sceneNumber
        });
        console.log(`❌ Scene ${sceneNumber} error: ${error.message}`);
      }
    }

    // Создание HTML отчета
    console.log('\n📊 Creating HTML report...');
    await createHTMLReport(results, outputDir);

    // Финальный отчет
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log('\n🎉 WHITE DRESS FOCAL POINT GENERATION COMPLETE!');
    console.log(`📁 Output directory: ${outputDir}`);
    console.log(`✅ Successful: ${successful}/33`);
    console.log(`❌ Failed: ${failed}/33`);
    console.log(`📊 HTML report: ${path.join(outputDir, 'report.html')}`);
    
    if (successful > 0) {
      console.log(`\n🎬 Generated ${successful} cinematic frames of woman in white dress as focal point of Burning Man White Party dance floor`);
      console.log(`🎨 Style: Mint green lights radiating from central position`);
      console.log(`📐 Format: 1280x720 (16:9) - perfect for video editing`);
    }

  } catch (error) {
    console.error('Fatal error:', error);
  }
}

// Запуск если файл выполняется напрямую
if (require.main === module) {
  generateWhiteDressFocalPointScenes();
}

module.exports = { generateWhiteDressFocalPointScenes };
