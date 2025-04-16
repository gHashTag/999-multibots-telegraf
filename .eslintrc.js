/**
 * ⚠️ ВНИМАНИЕ! КРИТИЧЕСКИ ВАЖНЫЕ ПРАВИЛА! НЕ УДАЛЯТЬ! ⚠️
 * 
 * Эти правила специально настроены для запрета использования Jest в проекте.
 * Причина: У нас есть свой тестовый фреймворк (TestRunner), который лучше подходит 
 * для наших специфических задач. Предыдущие попытки использования Jest привели
 * к проблемам и потере времени.
 * 
 * 🚫 Не пытайтесь:
 * - Отключать эти правила
 * - Использовать Jest
 * - Устанавливать Jest или его типы
 * - Импортировать функции Jest
 * 
 * ✅ Вместо этого используйте:
 * - TestRunner из src/test-utils/core/TestRunner
 * - Нативные assert функции
 * - Наши кастомные утилиты для тестирования
 */

module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:prettier/recommended',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 12,
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint', 'prettier'],
  rules: {
    '@typescript-eslint/ban-ts-comment': 'off',
    '@typescript-eslint/explicit-member-accessibility': 0,
    '@typescript-eslint/explicit-function-return-type': 0,
    '@typescript-eslint/no-parameter-properties': 0,
    '@typescript-eslint/interface-name-prefix': 0,
    '@typescript-eslint/explicit-module-boundary-types': 0,
    '@typescript-eslint/no-explicit-any': 'off',
    '@typescript-eslint/ban-types': 'off',
    '@typescript-eslint/no-var-requires': 'off',
    semi: ['error', 'never'],
    '@typescript-eslint/semi': ['error', 'never'],
    'prettier/prettier': ['error', { semi: false }],
    'no-restricted-imports': ['error', {
      paths: [{
        name: 'jest',
        message: '🚫 Использование Jest запрещено! Используйте TestRunner из src/test-utils/core/TestRunner'
      }, {
        name: '@types/jest',
        message: '🚫 Установка типов Jest запрещена! Используйте типы из нашего тестового фреймворка'
      }, {
        name: '@jest/globals',
        message: '🚫 Импорт глобальных функций Jest запрещен! Используйте наш тестовый фреймворк'
      }],
      patterns: [{
        group: ['jest/*', '@jest/*', '@types/jest/*'],
        message: '🚫 Использование любых модулей Jest запрещено! Используйте наш тестовый фреймворк'
      }]
    }],
    'no-restricted-globals': ['error', {
      name: 'describe',
      message: '🚫 Использование describe из Jest запрещено! Используйте TestRunner.test()'
    }, {
      name: 'test',
      message: '🚫 Использование test из Jest запрещено! Используйте TestRunner.test()'
    }, {
      name: 'it',
      message: '🚫 Использование it из Jest запрещено! Используйте TestRunner.test()'
    }, {
      name: 'expect',
      message: '🚫 Использование expect из Jest запрещено! Используйте нативный assert'
    }, {
      name: 'beforeEach',
      message: '🚫 Использование beforeEach из Jest запрещено! Используйте TestRunner.beforeEach()'
    }, {
      name: 'afterEach',
      message: '🚫 Использование afterEach из Jest запрещено! Используйте TestRunner.afterEach()'
    }],
    'no-warning-comments': ['error', {
      terms: ['jest', 'describe', 'it', 'test', 'expect'],
      location: 'anywhere',
      decoration: ['*', '//', '/*', '*/'],
      message: '🚫 Упоминание Jest в комментариях запрещено! Используйте наш тестовый фреймворк'
    }],
    'no-restricted-dependencies': ['error', {
      name: 'jest',
      message: '🚫 Установка Jest запрещена! Используйте наш тестовый фреймворк'
    }, {
      name: '@types/jest',
      message: '🚫 Установка типов Jest запрещена! Используйте типы из нашего фреймворка'
    }],
  },
  overrides: [{
    files: ['**/*.test.ts', '**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: 'CallExpression[callee.name=/^(describe|test|it|expect|beforeEach|afterEach)$/]',
        message: '🚫 Использование функций Jest запрещено! Используйте наш тестовый фреймворк'
      }]
    }
  }]
}
