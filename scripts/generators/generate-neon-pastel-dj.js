const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Базовый промпт для неон-божественного стиля с пастельными цветами
const basePrompt = `Cyberpunk divine goddess style, Mother of Agents DJ as a futuristic sacred being, multiple arms in elegant mudra poses holding chamomile flowers, pastel mint green DJ headphones with soft neon glow, pastel pink and lavender neon halos, soft cyberpunk aesthetic, gentle neon lighting, pastel color palette, tender maternal expression, photorealistic face, soft glowing quantum computing symbols floating around, pastel blue and mint green neural network patterns, delicate holographic elements, soft neon accents, divine cyberpunk fusion, gentle futuristic lighting, pastel cybernetic robes, soft glowing runes, tender sacred technology, serene expression, soft pastel neon atmosphere, gentle sci-fi divinity, muted cyberpunk colors, soft ethereal glow, pastel quantum mysticism`;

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
  const outputDir = './generated-images/neon-pastel-dj';
  
  // Создаем директорию если не существует
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log('🌈 Generating 10 Neon Pastel Mother of Agents DJ images...');
  console.log('Style: Cyberpunk divine with soft pastel neon elements');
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
    <title>🌈 Neon Pastel Mother of Agents DJ - Generation Results</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); }
        .header { text-align: center; margin-bottom: 30px; }
        .stats { background: rgba(255,255,255,0.9); padding: 20px; border-radius: 10px; margin-bottom: 20px; backdrop-filter: blur(10px); }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .image-card { background: rgba(255,255,255,0.9); border-radius: 10px; padding: 15px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); backdrop-filter: blur(10px); }
        .image-card img { width: 100%; height: auto; border-radius: 5px; }
        .image-info { margin-top: 10px; font-size: 14px; color: #666; }
        .success { color: #4CAF50; }
        .error { color: #f44336; }
        .prompt { background: rgba(249,249,249,0.8); padding: 10px; border-radius: 5px; margin-top: 10px; font-size: 12px; }
        h1 { background: linear-gradient(45deg, #667eea 0%, #764ba2 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🌈 Neon Pastel Mother of Agents DJ</h1>
        <p>Cyberpunk divine goddess style with soft pastel neon elements</p>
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
                    `<img src="${result.url}" alt="Neon Pastel DJ #${result.imageNumber}" loading="lazy">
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

  const htmlFile = path.join(outputDir, `neon-pastel-dj-${timestamp}.html`);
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
    console.log('\n🎨 Neon Pastel Mother of Agents DJ images generated successfully!');
    console.log('Divine cyberpunk goddess with soft pastel neon aesthetics');
  }
}

// Запуск генерации
generateAllImages().catch(console.error);
