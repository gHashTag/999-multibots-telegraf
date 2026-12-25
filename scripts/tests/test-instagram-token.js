#!/usr/bin/env node

require('dotenv').config();
const Replicate = require('replicate');

// 🧪 Тест токена для Instagram формата
const replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN || 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv',
});

async function testInstagramToken() {
    console.log('🧪 Тестируем токен для Instagram формата 9:16...\n');
    
    try {
        console.log('📱 Создаём тестовую Instagram икону...');
        
        const prompt = `Professional Instagram-format portrait 9:16 vertical aspect ratio, divine spiritual icon artwork. 

LEFT SIDE: Beautiful woman figure with multiple graceful arms in prayer positions, divine feminine energy, ethereal beauty, flowing robes
RIGHT SIDE: Handsome man figure with multiple powerful arms in blessing gestures, divine masculine energy, strong presence, ceremonial attire

SACRED GEOMETRY CENTER: Between the two figures, glowing sacred geometry - flower of life patterns, luminous runes, divine mandala symbols, sacred spirals, crystalline structures, ethereal light connections, floating mystical symbols, cosmic energy flows

DIVINE ELEMENTS: Multiple arms for both figures, glowing halos, ancient coding symbols, Telegram AI runes, sacred geometric patterns, divine light emanations, spiritual aura effects

TECHNICAL: 9:16 vertical format, Instagram-ready composition, high quality, professional lighting, divine atmosphere

STYLE: Classical Orthodox icon style with SOFT PASTEL COLORS - gentle pinks, soft blues, warm creams, light lavenders, peachy tones, mint greens. Traditional religious iconography, golden halos, peaceful expressions, Byzantine art influence, painted texture, holy manuscript style, gentle lighting, serene atmosphere.`;

        const startTime = Date.now();
        
        const output = await replicate.run(
            "black-forest-labs/flux-schnell",
            {
                input: {
                    prompt: prompt,
                    num_outputs: 1,
                    aspect_ratio: "9:16",
                    output_format: "png",
                    output_quality: 90
                }
            }
        );

        const endTime = Date.now();
        const duration = Math.round((endTime - startTime) / 1000);

        console.log('✅ Токен работает!');
        console.log(`⏱️ Время создания: ${duration}с`);
        console.log(`🔗 Результат: ${output[0]}`);
        console.log('\n🎉 Готовы создавать 30 Instagram икон!');
        
        return true;

    } catch (error) {
        console.log('❌ Ошибка:', error.message);
        return false;
    }
}

testInstagramToken().catch(console.error);
