#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// 🕉️ Священный Порядок Именования - НейроКодер
// Организует файлы в папке "Билия Вайбкодера - КЛИП" по единой системе

const BASE_PATH = path.join(__dirname, '..', 'assets', 'bible_vibecoder', 'Билия Вайбкодера - КЛИП');

// Функция для очистки имени файла
function cleanFileName(name) {
  return name
    .replace(/[—–-]+/g, '_')  // Заменяем тире на подчеркивания
    .replace(/\s+/g, '_')      // Заменяем пробелы на подчеркивания
    .replace(/[^\w\-_.]/g, '') // Удаляем специальные символы
    .replace(/_+/g, '_')       // Убираем двойные подчеркивания
    .replace(/^_|_$/g, '');    // Убираем подчеркивания в начале и конце
}

// Функция для определения типа файла
function determineFileType(filename) {
  const lower = filename.toLowerCase();
  
  if (lower.includes('classical') || lower.includes('класс')) return 'classical';
  if (lower.includes('neon') || lower.includes('неон')) return 'neon';
  if (lower.includes('sacred') || lower.includes('священ')) return 'sacred';
  if (lower.includes('dj') || lower.includes('дж')) return 'dj';
  if (lower.includes('portrait') || lower.includes('портрет')) return 'portrait';
  if (lower.includes('frame') || lower.includes('кадр')) return 'scene';
  if (lower.includes('shot') || lower.includes('шот')) return 'scene';
  if (lower.includes('closeup') || lower.includes('крупный')) return 'closeup';
  if (lower.includes('holy') || lower.includes('святой')) return 'holy';
  if (lower.includes('hindu') || lower.includes('индуист')) return 'hindu';
  if (lower.includes('mother') || lower.includes('мать')) return 'mother';
  if (lower.includes('vibecoding') || lower.includes('вайбкод')) return 'vibecoding';
  if (lower.includes('cybernetic') || lower.includes('кибер')) return 'cyber';
  if (lower.includes('concert') || lower.includes('концерт')) return 'concert';
  
  return 'misc';
}

// Функция для переименования файлов в директории
function renameFilesInDirectory(dirPath, prefix) {
  try {
    const files = fs.readdirSync(dirPath).filter(file => {
      return !file.startsWith('.') && file.toLowerCase().endsWith('.jpg');
    });
    
    console.log(`\n🔄 Обрабатываю ${prefix}: ${files.length} файлов`);
    
    // Группируем файлы по типам
    const filesByType = {};
    files.forEach(file => {
      const type = determineFileType(file);
      if (!filesByType[type]) filesByType[type] = [];
      filesByType[type].push(file);
    });
    
    let totalRenamed = 0;
    
    // Переименовываем файлы по типам
    Object.keys(filesByType).forEach(type => {
      const typeFiles = filesByType[type];
      typeFiles.forEach((file, index) => {
        const ext = path.extname(file);
        const counter = String(index + 1).padStart(2, '0');
        const newName = `${prefix}_${counter}_${type}${ext}`;
        
        const oldPath = path.join(dirPath, file);
        const newPath = path.join(dirPath, newName);
        
        // Проверяем, что новое имя не совпадает со старым
        if (file !== newName) {
          try {
            fs.renameSync(oldPath, newPath);
            console.log(`✅ ${file} → ${newName}`);
            totalRenamed++;
          } catch (error) {
            console.log(`❌ Ошибка переименования ${file}: ${error.message}`);
          }
        }
      });
    });
    
    console.log(`📊 Переименовано: ${totalRenamed} файлов`);
    return totalRenamed;
    
  } catch (error) {
    console.error(`❌ Ошибка в директории ${dirPath}: ${error.message}`);
    return 0;
  }
}

// Основная функция
function organizeFiles() {
  console.log('🕉️ НейроКодер: Начинаю Священный Процесс Упорядочивания Файлов');
  console.log(`📁 Базовый путь: ${BASE_PATH}`);
  
  if (!fs.existsSync(BASE_PATH)) {
    console.error('❌ Базовая директория не найдена!');
    return;
  }
  
  let totalFiles = 0;
  
  // Обрабатываем icons
  const iconsPath = path.join(BASE_PATH, 'icons');
  if (fs.existsSync(iconsPath)) {
    totalFiles += renameFilesInDirectory(iconsPath, 'icon');
  }
  
  // Обрабатываем 9_16 (вертикальные)
  const verticalPath = path.join(BASE_PATH, '9_16');
  if (fs.existsSync(verticalPath)) {
    totalFiles += renameFilesInDirectory(verticalPath, 'vertical');
  }
  
  // Обрабатываем 16_9 (горизонтальные)
  const horizontalPath = path.join(BASE_PATH, '16_9');
  if (fs.existsSync(horizontalPath)) {
    totalFiles += renameFilesInDirectory(horizontalPath, 'horizontal');
  }
  
  console.log(`\n🎉 Процесс завершен! Всего переименовано: ${totalFiles} файлов`);
  console.log('🕉️ Дхарма цифрового порядка восстановлена! ॐ');
}

// Запуск скрипта
if (require.main === module) {
  organizeFiles();
}

module.exports = { organizeFiles }; 