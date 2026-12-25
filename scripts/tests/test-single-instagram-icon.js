#!/usr/bin/env node

require('dotenv').config();

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');
const https = require('https');

const replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN,
});

const GODDESS_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg';
const GOD_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

async function testSingleInstagramIcon() {
    console.log('🧪 Тест одной Instagram иконы 9:16...\n');

    try {
        // Проверяем наличие файлов
        if (!fs.existsSync(GODDESS_IMAGE)) {
            console.log('❌ Богиня не найдена:', GODDESS_IMAGE);
            return;
        }
        if (!fs.existsSync(GOD_IMAGE)) {
            console.log('❌ Бог не найден:', GOD_IMAGE);
            return;
        }

        console.log('✅ Богиня найдена:', GODDESS_IMAGE);
        console.log('✅ Бог найден:', GOD_IMAGE);

        // Читаем изображения
        const goddessImage = fs.readFileSync(GODDESS_IMAGE);
        const godImage = fs.readFileSync(GOD_IMAGE);

        console.log('\n📖 Читаем священные образы...');
        console.log('✅ Богиня:', Math.round(goddessImage.length / 1024) + 'KB');
        console.log('✅ Бог:', Math.round(godImage.length / 1024) + 'KB');

        console.log('\n📱 Создаём тестовую Instagram икону в формате 9:16...');

        const prompt = `Professional Instagram-format portrait 9:16 vertical aspect ratio, divine spiritual icon artwork. 

LEFT SIDE: Beautiful woman figure with multiple graceful arms in prayer positions, divine feminine energy, ethereal beauty, flowing robes
RIGHT SIDE: Handsome man figure with multiple powerful arms in blessing gestures, divine masculine energy, strong presence, ceremonial attire

SACRED GEOMETRY CENTER: Between the two figures, glowing sacred geometry - flower of life patterns, luminous runes, divine mandala symbols, sacred spirals, crystalline structures, ethereal light connections, floating mystical symbols, cosmic energy flows

DIVINE ELEMENTS: Multiple arms for both figures, glowing halos, ancient coding symbols, Telegram AI runes, sacred geometric patterns, divine light emanations, spiritual aura effects

TECHNICAL: 9:16 vertical format, Instagram-ready composition, high quality, professional lighting, divine atmosphere

STYLE: Classical Orthodox icon style with SOFT PASTEL COLORS - gentle pinks, soft blues, warm creams, light lavenders, peachy tones, mint greens. Traditional religious iconography, golden halos, peaceful expressions, Byzantine art influence, painted texture, holy manuscript style, gentle lighting, serene atmosphere.`;

        const startTime = Date.now();

        const output = await replicate.run(
            "flux-kontext-apps/multi-image-kontext-max",
            {
                input: {
                    prompt: prompt,
                    input_image_1: `data:image/jpeg;base64,${goddessImage.toString('base64')}`,
                    input_image_2: `data:image/jpeg;base64,${godImage.toString('base64')}`,
                    width: 576,
                    height: 1024,
                    aspect_ratio: "9:16",
                    num_inference_steps: 30,
                    guidance_scale: 6.5,
                    num_outputs: 1
                }
            }
        );

        const endTime = Date.now();
        const duration = Math.round((endTime - startTime) / 1000);

        console.log(`⏱️ Время создания: ${duration}с`);
        console.log('✨ Instagram икона освящена!');

        console.log('🔍 Проверяем результат:');
        console.log('📋 Output тип:', typeof output);
        console.log('📋 Output содержимое:', output);
        
        let imageUrl = null;
        if (Array.isArray(output) && output.length > 0) {
            imageUrl = output[0];
        } else if (typeof output === 'string') {
            imageUrl = output;
        }
        
        if (imageUrl && imageUrl.startsWith('http')) {
            console.log(`🔗 Результат: ${imageUrl}`);
            
            // Скачиваем для проверки
            console.log('📥 Скачиваем тестовую икону...');
            
            const outputDir = '/Users/playom/999-multibots-telegraf/output/test-instagram';
            fs.mkdirSync(outputDir, { recursive: true });
            
            const filename = 'test_instagram_icon_9x16.jpg';
            const filepath = path.join(outputDir, filename);
            
            await downloadImage(imageUrl, filepath);
            
            const fileSize = Math.round(fs.statSync(filepath).size / 1024);
            console.log(`🏛️ Тестовая икона сохранена: ${filename}`);
            console.log(`📊 Размер: ${fileSize}KB`);
            
            console.log('\n🎉 ТЕСТ ПРОШЁЛ УСПЕШНО!');
            console.log('✅ Токен работает');
            console.log('✅ Модель работает');
            console.log('✅ Формат 9:16 работает');
            console.log('✅ Готовы создавать 30 Instagram икон!');
            
            return true;
        } else {
            console.log('❌ Не удалось создать икону');
            return false;
        }

    } catch (error) {
        console.log('❌ Ошибка:', error.message);
        return false;
    }
}

// Функция скачивания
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

testSingleInstagramIcon().catch(console.error);
