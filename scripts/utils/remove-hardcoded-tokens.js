#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const glob = require('glob');

// Паттерны для поиска токенов
const tokenPatterns = [
  /sk-[a-zA-Z0-9]{48}/g, // OpenAI tokens
  /r8_[a-zA-Z0-9]{40}/g, // Replicate tokens
  /hf_[a-zA-Z0-9]{40}/g, // HuggingFace tokens
  /apify_api_[a-zA-Z0-9]{48}/g, // Apify tokens
  /eyJ[a-zA-Z0-9._-]+/g, // JWT tokens
  /github_pat_[a-zA-Z0-9_]+/g, // GitHub PAT tokens
];

// Функция для замены токенов в файле
function replaceTokensInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let hasChanges = false;
  
  tokenPatterns.forEach(pattern => {
    if (pattern.test(content)) {
      hasChanges = true;
      content = content.replace(pattern, (match) => {
        // Определяем тип токена
        if (match.startsWith('sk-')) return 'process.env.OPENAI_API_KEY';
        if (match.startsWith('r8_')) return 'process.env.REPLICATE_API_TOKEN';
        if (match.startsWith('hf_')) return 'process.env.HUGGINGFACE_TOKEN';
        if (match.startsWith('apify_api_')) return 'process.env.APIFY_TOKEN';
        if (match.startsWith('eyJ')) return 'process.env.SUPABASE_KEY';
        if (match.startsWith('github_pat_')) return 'process.env.GITHUB_TOKEN';
        return 'process.env.API_TOKEN'; // По умолчанию
      });
    }
  });
  
  if (hasChanges) {
    console.log(`✅ Обновлен файл: ${filePath}`);
    fs.writeFileSync(filePath, content);
    return true;
  }
  
  return false;
}

// Функция для проверки всех JS файлов
function checkAndFixAllFiles() {
  console.log('🔍 Поиск жестко закодированных токенов...\n');
  
  const files = glob.sync('scripts/**/*.js', {
    ignore: ['**/node_modules/**', '**/dist/**']
  });
  
  let updatedCount = 0;
  
  files.forEach(file => {
    if (replaceTokensInFile(file)) {
      updatedCount++;
    }
  });
  
  console.log(`\n✨ Завершено! Обновлено файлов: ${updatedCount}`);
}

// Запуск
checkAndFixAllFiles();
