#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

const testFile = process.argv[2];
if (!testFile) {
  console.error('❌ Укажите путь к тестовому файлу!');
  process.exit(1);
}

const tsNodePath = path.resolve(__dirname, '../node_modules/.bin/ts-node');
const tsConfigPath = path.resolve(__dirname, '../tsconfig.json');

const child = spawn(tsNodePath, [
  '-r', 'tsconfig-paths/register',
  '--project', tsConfigPath,
  testFile
], {
  stdio: 'inherit'
});

child.on('exit', (code) => {
  process.exit(code);
}); 