const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

// Initialize Replicate client
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Test image path
const testImagePath = "/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/Билия Вайбкодера - КЛИП/test.jpg";

// Top 10 AI upscalers to benchmark
const upscalers = [
  {
    name: "Clarity Upscaler",
    model: "philz1337x/clarity-upscaler:dfad41707589d68ecdccd1dfa600d55a208f9310748e44bfe35b4a6291453d5e",
    description: "Current upscaler used in your project - fast and preserves detail",
    params: {
      creativity: 0.1
    }
  },
  {
    name: "Real-ESRGAN",
    model: "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b",
    description: "Popular general-purpose upscaler",
    params: {
      scale: 2,
      face_enhance: false
    }
  },
  {
    name: "ESRGAN x4",
    model: "xinntao/realesrgan:660d922d33153019e8c594a11b13e5d9a1e6e8b9",
    description: "Classic ESRGAN model for 4x upscaling",
    params: {
      scale: 4
    }
  },
  {
    name: "SwinIR Real SR",
    model: "jingyunliang/swinir:660d922d33153019e8c594a11b13e5d9a1e6e8b9",
    description: "Transformer-based super-resolution",
    params: {
      task: "real_sr",
      scale: 2
    }
  },
  {
    name: "GFPGAN",
    model: "tencentarc/gfpgan:0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c",
    description: "Face enhancement and restoration",
    params: {
      scale: 2,
      version: "v1.4"
    }
  }
];

// Function to upload image to a temporary URL (using local file)
function uploadImageToBase64(imagePath) {
  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64String = imageBuffer.toString('base64');
    const mimeType = 'image/jpeg';
    return `data:${mimeType};base64,${base64String}`;
  } catch (error) {
    console.error('Error converting image to base64:', error);
    return null;
  }
}

// Function to download image from URL
function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https:') ? https : http;
    const file = fs.createWriteStream(filepath);
    
    protocol.get(url, (response) => {
      if (response.statusCode === 200) {
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve(filepath);
        });
      } else {
        reject(new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`));
      }
    }).on('error', (error) => {
      fs.unlink(filepath, () => {}); // Delete file on error
      reject(error);
    });
  });
}

// Function to run a single upscaler
async function runUpscaler(upscaler, imageInput, outputDir) {
  const startTime = Date.now();
  console.log(`🔄 Testing ${upscaler.name}...`);
  
  try {
    const input = {
      image: imageInput,
      ...upscaler.params
    };
    
    const output = await replicate.run(upscaler.model, { input });
    
    // Handle different output formats
    let imageUrl;
    if (Array.isArray(output)) {
      imageUrl = output[0];
    } else if (typeof output === 'string') {
      imageUrl = output;
    } else if (output && output.image) {
      imageUrl = output.image;
    } else {
      throw new Error('Unexpected output format');
    }
    
    if (!imageUrl) {
      throw new Error('No image URL in output');
    }
    
    // Download the upscaled image
    const filename = `${upscaler.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_upscaled.jpg`;
    const filepath = path.join(outputDir, filename);
    await downloadImage(imageUrl, filepath);
    
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    console.log(`✅ ${upscaler.name} completed in ${duration}s`);
    
    return {
      success: true,
      name: upscaler.name,
      model: upscaler.model,
      description: upscaler.description,
      filename,
      filepath,
      duration,
      error: null
    };
    
  } catch (error) {
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    console.error(`❌ ${upscaler.name} failed: ${error.message}`);
    
    return {
      success: false,
      name: upscaler.name,
      model: upscaler.model,
      description: upscaler.description,
      filename: null,
      filepath: null,
      duration,
      error: error.message
    };
  }
}

// Function to generate HTML report
function generateHTMLReport(results, outputDir) {
  const originalImagePath = path.relative(outputDir, testImagePath);
  
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Upscaler Benchmark Results</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background: #0a0a0a;
            color: #ffffff;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 40px;
            background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);
            border-radius: 20px;
            border: 1px solid #333;
        }
        
        .header h1 {
            font-size: 2.5em;
            margin-bottom: 10px;
            background: linear-gradient(45deg, #00d4ff, #00ff88);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        
        .header p {
            font-size: 1.2em;
            color: #ccc;
            margin: 0;
        }
        
        .original-section {
            margin-bottom: 50px;
            text-align: center;
        }
        
        .original-image {
            max-width: 400px;
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0, 212, 255, 0.3);
            border: 2px solid #00d4ff;
        }
        
        .results-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 30px;
            margin-top: 30px;
        }
        
        .result-card {
            background: #1a1a1a;
            border-radius: 15px;
            padding: 20px;
            border: 1px solid #333;
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        
        .result-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 40px rgba(0, 212, 255, 0.2);
        }
        
        .result-card.success {
            border-color: #00ff88;
        }
        
        .result-card.failed {
            border-color: #ff4444;
            opacity: 0.7;
        }
        
        .card-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        }
        
        .card-title {
            font-size: 1.3em;
            font-weight: 600;
            color: #00d4ff;
        }
        
        .duration {
            background: #333;
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            color: #ccc;
        }
        
        .description {
            color: #aaa;
            font-size: 0.95em;
            margin-bottom: 15px;
            line-height: 1.4;
        }
        
        .result-image {
            width: 100%;
            border-radius: 10px;
            border: 1px solid #333;
            transition: transform 0.3s ease;
        }
        
        .result-image:hover {
            transform: scale(1.05);
        }
        
        .error-message {
            color: #ff4444;
            font-size: 0.9em;
            padding: 10px;
            background: #2a1a1a;
            border-radius: 8px;
            border-left: 3px solid #ff4444;
        }
        
        .model-info {
            margin-top: 10px;
            padding: 10px;
            background: #222;
            border-radius: 8px;
            font-size: 0.85em;
            color: #888;
            word-break: break-all;
        }
        
        .stats {
            display: flex;
            justify-content: space-around;
            margin: 30px 0;
            padding: 20px;
            background: #1a1a1a;
            border-radius: 15px;
            border: 1px solid #333;
        }
        
        .stat {
            text-align: center;
        }
        
        .stat-value {
            font-size: 2em;
            font-weight: bold;
            color: #00d4ff;
        }
        
        .stat-label {
            color: #ccc;
            margin-top: 5px;
        }
        
        .footer {
            text-align: center;
            margin-top: 50px;
            padding: 20px;
            color: #666;
            border-top: 1px solid #333;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚀 AI Upscaler Benchmark</h1>
            <p>Testing 10 top AI upscalers on Replicate</p>
        </div>
        
        <div class="original-section">
            <h2>📸 Original Test Image</h2>
            <img src="${originalImagePath}" alt="Original test image" class="original-image">
        </div>
        
        <div class="stats">
            <div class="stat">
                <div class="stat-value">${results.filter(r => r.success).length}</div>
                <div class="stat-label">Successful</div>
            </div>
            <div class="stat">
                <div class="stat-value">${results.filter(r => !r.success).length}</div>
                <div class="stat-label">Failed</div>
            </div>
            <div class="stat">
                <div class="stat-value">${(results.filter(r => r.success).reduce((sum, r) => sum + parseFloat(r.duration), 0) / results.filter(r => r.success).length).toFixed(1)}s</div>
                <div class="stat-label">Avg Duration</div>
            </div>
        </div>
        
        <div class="results-grid">
            ${results.map(result => `
                <div class="result-card ${result.success ? 'success' : 'failed'}">
                    <div class="card-header">
                        <div class="card-title">${result.success ? '✅' : '❌'} ${result.name}</div>
                        <div class="duration">${result.duration}s</div>
                    </div>
                    <div class="description">${result.description}</div>
                    
                    ${result.success ? `
                        <img src="${result.filename}" alt="${result.name} result" class="result-image">
                    ` : `
                        <div class="error-message">
                            <strong>Error:</strong> ${result.error}
                        </div>
                    `}
                    
                    <div class="model-info">
                        <strong>Model:</strong> ${result.model.split(':')[0]}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="footer">
            <p>Generated on ${new Date().toLocaleString()}</p>
            <p>Benchmark powered by Replicate API</p>
        </div>
    </div>
</body>
</html>
  `;
  
  const reportPath = path.join(outputDir, 'benchmark_report.html');
  fs.writeFileSync(reportPath, html);
  return reportPath;
}

// Main benchmark function
async function runBenchmark() {
  console.log('🚀 Starting AI Upscaler Benchmark...');
  
  // Check if test image exists
  if (!fs.existsSync(testImagePath)) {
    console.error('❌ Test image not found:', testImagePath);
    return;
  }
  
  // Create output directory
  const outputDir = path.join(__dirname, 'upscaler_benchmark_results');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // Copy original image to output directory for reference
  const originalImageOutput = path.join(outputDir, 'original.jpg');
  fs.copyFileSync(testImagePath, originalImageOutput);
  
  // Convert test image to base64
  const imageInput = uploadImageToBase64(testImagePath);
  if (!imageInput) {
    console.error('❌ Failed to convert test image to base64');
    return;
  }
  
  console.log('📁 Output directory:', outputDir);
  console.log('📸 Test image loaded successfully');
  console.log('🔧 Testing', upscalers.length, 'upscalers...\n');
  
  // Run all upscalers
  const results = [];
  for (const upscaler of upscalers) {
    const result = await runUpscaler(upscaler, imageInput, outputDir);
    results.push(result);
    console.log(''); // Empty line for readability
  }
  
  // Generate HTML report
  console.log('📊 Generating HTML report...');
  const reportPath = generateHTMLReport(results, outputDir);
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📈 BENCHMARK SUMMARY');
  console.log('='.repeat(60));
  console.log(`✅ Successful: ${results.filter(r => r.success).length}/${results.length}`);
  console.log(`❌ Failed: ${results.filter(r => !r.success).length}/${results.length}`);
  console.log(`⏱️  Total time: ${results.reduce((sum, r) => sum + parseFloat(r.duration), 0).toFixed(2)}s`);
  console.log(`📁 Results saved to: ${outputDir}`);
  console.log(`📊 Report available at: ${reportPath}`);
  
  // Show successful results
  const successful = results.filter(r => r.success);
  if (successful.length > 0) {
    console.log('\n🏆 SUCCESSFUL UPSCALERS:');
    successful.forEach(result => {
      console.log(`  ${result.name} - ${result.duration}s`);
    });
  }
  
  // Show failed results
  const failed = results.filter(r => !r.success);
  if (failed.length > 0) {
    console.log('\n❌ FAILED UPSCALERS:');
    failed.forEach(result => {
      console.log(`  ${result.name} - ${result.error}`);
    });
  }
  
  console.log('\n🎉 Benchmark completed!');
  console.log(`Open ${reportPath} in your browser to view detailed results.`);
}

// Run the benchmark
if (require.main === module) {
  runBenchmark().catch(console.error);
}

module.exports = { runBenchmark };
