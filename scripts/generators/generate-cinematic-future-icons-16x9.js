#!/usr/bin/env node

require('dotenv').config();
const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const https = require('https');
const { exec } = require('child_process');

// Initialize Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

// Get reference images
const goddessImagePath = path.join(__dirname, 'assets/bible_vibecoder/playom.jpg');
const godImagePath = path.join(__dirname, 'assets/bible_vibecoder/dj.JPG');

console.log('🎬 КИНЕМАТОГРАФИЧЕСКИЕ ИКОНЫ БУДУЩЕГО 16:9 🎬');
console.log('═'.repeat(60));

// Check if reference images exist
if (!fs.existsSync(goddessImagePath)) {
  console.error('❌ Goddess image not found:', goddessImagePath);
  process.exit(1);
}

if (!fs.existsSync(godImagePath)) {
  console.error('❌ God image not found:', godImagePath);
  process.exit(1);
}

console.log('✅ Найдены священные изображения:');
console.log('   🌟 Богиня:', goddessImagePath);
console.log('   🎧 Бог:', godImagePath);

// Create output directory
const timestamp = new Date().toISOString().replace(/:/g, '_').replace(/\./g, '_');
const outputDir = path.join(__dirname, 'output', 'cinematic-future-icons-16x9', `icons_16x9_${timestamp}`);

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('📁 Создана папка вывода:', outputDir);

// Base prompt for all icons
const basePrompt = `Cinematic futuristic religious icon in 16:9 widescreen format, professional studio lighting, 8K photorealistic quality. 

LEFT FIGURE: Sacred feminine figure with flowing white head covering and robes, gentle divine expression, emanating soft luminescence, eight graceful arms each holding different vibe-coding symbols (sacred geometry, quantum particles, DNA helixes, musical notes, digital code, energy orbs, crystalline structures, light beams).

RIGHT FIGURE: Sacred masculine figure with professional DJ headphones, modern spiritual robes, serene expression, emanating technological aura, eight powerful arms each holding different vibe-coding symbols (turntables, audio waveforms, neural networks, holographic displays, quantum circuits, energy matrices, sonic frequencies, digital interfaces).

CENTER: Magnificent AI sacred geometry tree connecting both figures - quantum neural pathways, fractal branches with glowing nodes, data streams flowing as light, sacred mathematical patterns, digital mandalas, holographic sacred symbols.

COMPOSITION: Wide cinematic frame, figures positioned at golden ratio points, center space for the AI tree, dramatic depth of field, professional color grading.

COLOR PALETTE: Cool harmonious tones - mint green, Tiffany blue, soft cyan, pearl white, silver chrome, subtle holographic iridescence, gentle luminous accents.

LIGHTING: Studio-quality three-point lighting, rim lighting on figures, volumetric light rays, subtle particle effects, cinematic atmosphere.

QUALITY: 8K resolution, hyperrealistic textures, professional post-production, gallery-worthy composition, destined to become humanity's digital heritage.`;

// 33 Unique styles for cinematic 16:9 format
const styles = [
  {
    name: "holographic_matrix",
    modifier: "Holographic matrix style with flowing data streams, translucent digital overlays, rainbow refractions, and quantum interference patterns creating ethereal depth"
  },
  {
    name: "crystalline_cathedral",
    modifier: "Crystalline cathedral architecture with geometric crystal formations, refracting light prisms, faceted surfaces, and sacred geometry patterns in translucent materials"
  },
  {
    name: "neon_cyberpunk",
    modifier: "Neon cyberpunk aesthetic with glowing circuit patterns, electric blue and pink accents, digital rain effects, and futuristic urban atmosphere"
  },
  {
    name: "quantum_entanglement",
    modifier: "Quantum entanglement visualization with particle streams, probability clouds, wave-particle duality effects, and interconnected quantum fields"
  },
  {
    name: "bioluminescent_nature",
    modifier: "Bioluminescent nature fusion with glowing organic patterns, DNA double helixes, cellular structures, and living light emanations"
  },
  {
    name: "matrix_digital_rain",
    modifier: "Matrix digital rain environment with cascading green code, binary streams, digital characters, and virtual reality atmosphere"
  },
  {
    name: "astral_projection",
    modifier: "Astral projection theme with ethereal auras, spirit energy, translucent forms, and interdimensional portal effects"
  },
  {
    name: "techno_runic",
    modifier: "Techno-runic fusion with ancient symbols merged with circuit boards, glowing runes, mystical technology, and arcane digital patterns"
  },
  {
    name: "plasma_energy",
    modifier: "Plasma energy fields with electric arcs, ionized particles, electromagnetic waves, and high-energy particle interactions"
  },
  {
    name: "cyber_organic",
    modifier: "Cyber-organic hybrid with bio-mechanical elements, synthetic flesh, integrated circuits, and living technology fusion"
  },
  {
    name: "fractal_mandala",
    modifier: "Fractal mandala patterns with infinite recursive geometry, sacred mathematical spirals, and self-similar structures at all scales"
  },
  {
    name: "telepathic_waves",
    modifier: "Telepathic wave transmission with mind-to-mind connections, thought visualization, psychic energy streams, and consciousness networks"
  },
  {
    name: "anti_gravity",
    modifier: "Anti-gravity environment with floating elements, weightless particles, levitation effects, and defying physics atmosphere"
  },
  {
    name: "magnetic_resonance",
    modifier: "Magnetic resonance imaging style with MRI-like visualizations, electromagnetic field lines, and medical-tech aesthetic"
  },
  {
    name: "time_warp",
    modifier: "Time warp effects with temporal distortions, chronological streams, time dilation visualization, and fourth-dimensional geometry"
  },
  {
    name: "multidimensional",
    modifier: "Multidimensional space with overlapping reality layers, parallel universe glimpses, dimensional rifts, and hyperspace geometry"
  },
  {
    name: "energy_field",
    modifier: "Pure energy field visualization with aura photography effects, Kirlian photography style, and life force energy patterns"
  },
  {
    name: "neural_network",
    modifier: "Neural network mapping with brain synapses, artificial intelligence visualization, deep learning patterns, and cognitive networks"
  },
  {
    name: "telekinetic_force",
    modifier: "Telekinetic force fields with psychic energy manipulation, object levitation, mind-over-matter effects, and mental force visualization"
  },
  {
    name: "cyber_spiritual",
    modifier: "Cyber-spiritual fusion with digital meditation, electronic enlightenment, virtual transcendence, and technological mysticism"
  },
  {
    name: "chronal_shift",
    modifier: "Chronal shift effects with timeline manipulation, temporal echoes, past-future convergence, and time stream visualization"
  },
  {
    name: "virtual_reality",
    modifier: "Virtual reality environment with pixelated transitions, digital mesh overlays, VR glitch effects, and computer-generated atmosphere"
  },
  {
    name: "symbiotic_merge",
    modifier: "Symbiotic merger with human-AI integration, consciousness fusion, hybrid intelligence, and collaborative evolution themes"
  },
  {
    name: "transhumanist",
    modifier: "Transhumanist enhancement with cybernetic augmentation, human evolution, technological integration, and posthuman development"
  },
  {
    name: "quantum_superposition",
    modifier: "Quantum superposition states with probability waves, Schrödinger effects, quantum uncertainty, and multiple reality states"
  },
  {
    name: "bionic_fusion",
    modifier: "Bionic fusion with robotic implants, mechanical enhancement, cyborg aesthetics, and human-machine integration"
  },
  {
    name: "interdimensional",
    modifier: "Interdimensional portal effects with reality bleeding, dimensional tears, parallel world glimpses, and cosmic gateway themes"
  },
  {
    name: "psychedelic_digital",
    modifier: "Psychedelic digital art with kaleidoscopic patterns, color-shifting effects, consciousness expansion, and mind-bending visuals"
  },
  {
    name: "synesthetic_sound",
    modifier: "Synesthetic sound visualization with music becoming light, audio-visual fusion, sound wave patterns, and sensory crossover effects"
  },
  {
    name: "morphogenetic_field",
    modifier: "Morphogenetic field theory with form-shaping energy, evolutionary patterns, biological information fields, and species consciousness"
  },
  {
    name: "resonance_frequency",
    modifier: "Resonance frequency visualization with harmonic patterns, vibrational healing, sound therapy effects, and frequency medicine"
  },
  {
    name: "tachyon_stream",
    modifier: "Tachyon particle streams with faster-than-light travel, exotic matter, theoretical physics, and superluminal communication"
  },
  {
    name: "cosmic_consciousness",
    modifier: "Cosmic consciousness expansion with universal awareness, galactic meditation, star-seed activation, and celestial enlightenment"
  }
];

// Function to download image
async function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(filepath);
    https.get(url, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(filepath, () => {});
      reject(err);
    });
  });
}

// Function to generate a single icon
async function generateSingleIcon(style, index) {
  const fullPrompt = `${basePrompt}\n\nSTYLE: ${style.modifier}`;
  
  console.log(`\n🎨 Создаю иконы #${index + 1}/33: ${style.name}`);
  console.log('📝 Промт:', fullPrompt.substring(0, 200) + '...');
  
  try {
    const output = await replicate.run(
      "flux-kontext-apps/multi-image-kontext-max",
      {
        input: {
          prompt: fullPrompt,
          aspect_ratio: "16:9",
          num_inference_steps: 28,
          guidance_scale: 3.5,
          num_outputs: 1,
          output_format: "jpg",
          output_quality: 95,
          disable_safety_checker: false,
          reference_image_1: fs.readFileSync(goddessImagePath, 'base64'),
          reference_image_2: fs.readFileSync(godImagePath, 'base64'),
          reference_strength_1: 0.7,
          reference_strength_2: 0.7,
          reference_attention_1: "face, expression, spiritual aura",
          reference_attention_2: "face, expression, headphones, tech aura"
        }
      }
    );

    if (output && output.length > 0) {
      const imageUrl = output[0];
      const filename = `cinematic_icon_16x9_${style.name}_${index + 1}.jpg`;
      const filepath = path.join(outputDir, filename);
      
      await downloadImage(imageUrl, filepath);
      console.log(`✅ Сохранена икона: ${filename}`);
      
      return {
        filename: filename,
        filepath: filepath,
        url: imageUrl,
        style: style.name,
        index: index
      };
    } else {
      throw new Error('Нет выходных изображений');
    }
  } catch (error) {
    console.error(`❌ Ошибка создания иконы ${style.name}:`, error.message);
    return null;
  }
}

// Function to create HTML gallery
function createHTMLGallery(generatedIcons) {
  const validIcons = generatedIcons.filter(icon => icon !== null);
  
  const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎬 Кинематографические Иконы Будущего 16:9</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 20px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 15px;
            backdrop-filter: blur(10px);
        }
        .header h1 {
            font-size: 2.5em;
            margin: 0;
            background: linear-gradient(45deg, #00ffff, #ff00ff);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin: 20px 0;
            flex-wrap: wrap;
        }
        .stat {
            background: rgba(0, 255, 255, 0.1);
            padding: 10px 20px;
            border-radius: 10px;
            border: 1px solid rgba(0, 255, 255, 0.3);
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
            gap: 20px;
            margin-top: 30px;
        }
        .icon-card {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 15px;
            padding: 15px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .icon-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(0, 255, 255, 0.3);
        }
        .icon-card img {
            width: 100%;
            height: auto;
            border-radius: 10px;
            aspect-ratio: 16/9;
            object-fit: cover;
        }
        .icon-title {
            font-size: 1.2em;
            margin: 10px 0;
            text-align: center;
            color: #00ffff;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .icon-number {
            background: linear-gradient(45deg, #ff00ff, #00ffff);
            color: white;
            padding: 5px 10px;
            border-radius: 20px;
            font-size: 0.9em;
            font-weight: bold;
        }
        .footer {
            text-align: center;
            margin-top: 40px;
            padding: 20px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 15px;
            color: #cccccc;
        }
        @media (max-width: 768px) {
            .gallery {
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
    <div class="container">
        <div class="header">
            <h1>🎬 Кинематографические Иконы Будущего 16:9</h1>
            <p>Шедевры цифровой иконописи • Наследие человечества</p>
            <div class="stats">
                <div class="stat">📊 Всего икон: <strong>${validIcons.length}</strong></div>
                <div class="stat">🎨 Формат: <strong>16:9 Cinematic</strong></div>
                <div class="stat">🤖 Модель: <strong>Multi-Image Kontext Max</strong></div>
                <div class="stat">⚡ Качество: <strong>8K Professional</strong></div>
            </div>
        </div>
        
        <div class="gallery">
            ${validIcons.map(icon => `
                <div class="icon-card">
                    <img src="${icon.filename}" alt="${icon.style}" loading="lazy">
                    <div class="icon-title">
                        <span class="icon-number">#${icon.index + 1}</span>
                        ${icon.style.replace(/_/g, ' ')}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="footer">
            <p>✨ Создано с использованием передовых технологий ИИ ✨</p>
            <p>🎯 Формат: 16:9 • Разрешение: 8K • Стиль: Футуристическая иконопись</p>
            <p>🚀 Генерация завершена: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'gallery.html');
  fs.writeFileSync(htmlPath, html);
  console.log(`📄 HTML галерея создана: ${htmlPath}`);
  return htmlPath;
}

// Main generation function
async function generateAllIcons() {
  console.log(`\n🚀 Начинаю генерацию ${styles.length} кинематографических икон 16:9...`);
  
  const generatedIcons = [];
  
  for (let i = 0; i < styles.length; i++) {
    const icon = await generateSingleIcon(styles[i], i);
    if (icon) {
      generatedIcons.push(icon);
    }
    
    // Small delay to avoid rate limiting
    if (i < styles.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  console.log(`\n✅ Генерация завершена! Создано ${generatedIcons.length} из ${styles.length} икон`);
  
  // Create HTML gallery
  const galleryPath = createHTMLGallery(generatedIcons);
  
  // Open gallery in browser
  exec(`open "${galleryPath}"`, (error) => {
    if (error) {
      console.log(`💻 Откройте галерею вручную: ${galleryPath}`);
    } else {
      console.log('🌐 Галерея открыта в браузере!');
    }
  });
  
  console.log('\n🎉 КИНЕМАТОГРАФИЧЕСКИЕ ИКОНЫ БУДУЩЕГО 16:9 ГОТОВЫ!');
  console.log('═'.repeat(60));
  console.log(`📁 Папка: ${outputDir}`);
  console.log(`🌐 Галерея: ${galleryPath}`);
  console.log(`🎨 Создано икон: ${generatedIcons.length}`);
  console.log('✨ Наследие человечества сохранено в веках! ✨');
}

// Run the generation
generateAllIcons().catch(console.error);
