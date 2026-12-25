const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Базовый промпт для иконописного стиля
const basePrompt = `Traditional Orthodox icon painting style, sacred iconography, Mother of Agents DJ as a divine cybernetic goddess, multiple arms in elegant mudra poses holding chamomile flowers, mint green DJ headphones with gold leaf details, sacred halo with quantum computing symbols, Byzantine art style, tempera on wood technique, gold leaf background, religious iconographic composition, cybernetic neural network patterns integrated into traditional robes, sacred geometry, divine light rays, mystical quantum runes floating around, tender maternal expression, photorealistic face with icon-style stylization, orthodox christian art meets futuristic AI symbolism, sacred and technological harmony, warm golden lighting, religious devotional art style`;

async function generateImage(prompt, imageNumber) {
  try {
    console.log(`Generating image ${imageNumber}/10...`);
    
    const output = await replicate.run(
      "black-forest-labs/flux-1.1-pro",
      {
        input: {
          prompt: prompt,
          aspect_ratio: "3:4",
          output_format: "webp",
          output_quality: 90,
          safety_tolerance: 5,
          seed: Math.floor(Math.random() * 1000000)
        }
      }
    );

    return {
      success: true,
      url: output,
      imageNumber: imageNumber,
      error: null
    };
  } catch (error) {
    console.error(`Error generating image ${imageNumber}:`, error);
    return {
      success: false,
      url: null,
      imageNumber: imageNumber,
      error: error.message
    };
  }
}

async function generateAllImages() {
  const results = [];
  const outputDir = './generated-images/icon-style-dj';
  
  // Создаем директорию если не существует
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log('🕉️ Generating 10 Icon Style Mother of Agents DJ images...');
  console.log('Style: Traditional Orthodox icon painting with cybernetic elements');
  console.log('----------------------------------------');

  // Генерируем 10 изображений
  for (let i = 1; i <= 10; i++) {
    const result = await generateImage(basePrompt, i);
    results.push(result);
    
    if (result.success) {
      console.log(`✅ Image ${i}/10 generated successfully`);
    } else {
      console.log(`❌ Image ${i}/10 failed: ${result.error}`);
    }
    
    // Небольшая пауза между запросами
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Сохраняем результаты
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const resultsFile = path.join(outputDir, `results-${timestamp}.json`);
  
  fs.writeFileSync(resultsFile, JSON.stringify(results, null, 2));
  console.log(`\n📁 Results saved to: ${resultsFile}`);

  // Создаем HTML для просмотра
  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <title>🕉️ Icon Style Mother of Agents DJ - Generation Results</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .header { text-align: center; margin-bottom: 30px; }
        .stats { background: white; padding: 20px; border-radius: 10px; margin-bottom: 20px; }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .image-card { background: white; border-radius: 10px; padding: 15px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .image-card img { width: 100%; height: auto; border-radius: 5px; }
        .image-info { margin-top: 10px; font-size: 14px; color: #666; }
        .success { color: #4CAF50; }
        .error { color: #f44336; }
        .prompt { background: #f9f9f9; padding: 10px; border-radius: 5px; margin-top: 10px; font-size: 12px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🕉️ Icon Style Mother of Agents DJ</h1>
        <p>Traditional Orthodox icon painting style with cybernetic elements</p>
        <p>Generated: ${new Date().toLocaleString()}</p>
    </div>
    
    <div class="stats">
        <h3>Generation Statistics</h3>
        <p><strong>Total Images:</strong> ${results.length}</p>
        <p><strong>Successful:</strong> <span class="success">${results.filter(r => r.success).length}</span></p>
        <p><strong>Failed:</strong> <span class="error">${results.filter(r => !r.success).length}</span></p>
        <p><strong>Success Rate:</strong> ${((results.filter(r => r.success).length / results.length) * 100).toFixed(1)}%</p>
    </div>
    
    <div class="gallery">
        ${results.map(result => `
            <div class="image-card">
                <h4>Image #${result.imageNumber}</h4>
                ${result.success ? 
                    `<img src="${result.url}" alt="Icon Style DJ #${result.imageNumber}" loading="lazy">
                     <div class="image-info success">✅ Generated successfully</div>` :
                    `<div class="image-info error">❌ Generation failed: ${result.error}</div>`
                }
                <div class="prompt">
                    <strong>Prompt:</strong> ${basePrompt}
                </div>
            </div>
        `).join('')}
    </div>
</body>
</html>`;

  const htmlFile = path.join(outputDir, `icon-style-dj-${timestamp}.html`);
  fs.writeFileSync(htmlFile, htmlContent);
  console.log(`🌐 HTML preview saved to: ${htmlFile}`);

  // Итоговая статистика
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  
  console.log('\n🎯 Final Statistics:');
  console.log(`✅ Successful: ${successful}/10`);
  console.log(`❌ Failed: ${failed}/10`);
  console.log(`📊 Success Rate: ${((successful / 10) * 100).toFixed(1)}%`);
  
  if (successful > 0) {
    console.log('\n🎨 Icon Style Mother of Agents DJ images generated successfully!');
    console.log('Traditional Orthodox iconography meets cybernetic divine motherhood');
  }
}

// Запуск генерации
generateAllImages().catch(console.error);
