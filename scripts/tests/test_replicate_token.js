#!/usr/bin/env node
require('dotenv').config();
const Replicate = require('replicate');

async function testReplicateToken() {
    // Принудительное обновление переменной окружения
    process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';
    
    const replicate = new Replicate({
        auth: process.env.REPLICATE_API_TOKEN,
    });

    console.log('🔍 Тестирование Replicate API токена...');
    console.log(`Username: ${process.env.REPLICATE_USERNAME}`);
    console.log(`Token: ${process.env.REPLICATE_API_TOKEN?.substring(0, 8)}...`);

    try {
        // Тест генерации одного кадра
        console.log('\n🎨 Тестирование генерации кадра...');
        const input = {
            prompt: "A beautiful sunset over the ocean, cinematic, 8k, highly detailed",
            width: 1024,
            height: 768,
            num_inference_steps: 4,
            num_outputs: 1
        };

        const output = await replicate.run("black-forest-labs/flux-schnell", { input });
        console.log('✅ Генерация успешна!');
        console.log('🖼️ Результат:', output);
        
        return true;
    } catch (error) {
        console.error('❌ Ошибка:', error.message);
        if (error.status === 401) {
            console.error('🔐 Проблема с аутентификацией - токен недействителен');
        }
        return false;
    }
}

// Запуск теста
testReplicateToken()
    .then(success => {
        if (success) {
            console.log('\n🎉 Токен полностью работает! Можно запускать основные скрипты.');
        } else {
            console.log('\n💥 Токен не работает. Нужно проверить настройки.');
        }
        process.exit(success ? 0 : 1);
    })
    .catch(error => {
        console.error('💥 Критическая ошибка:', error);
        process.exit(1);
    });
