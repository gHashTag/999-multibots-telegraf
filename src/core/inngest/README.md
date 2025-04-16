# 🚀 Inngest Functions Documentation

## 📋 Список функций

### 🤖 Основные функции
1. **helloWorldFunction** (`hello.ts`)
   - Тестовая функция для проверки работы Inngest
   - Событие: `test/hello.world`
   - Тесты: ✅

2. **broadcastFunction** (`functions.ts`)
   - Рассылка сообщений пользователям
   - Событие: `broadcast/message`
   - Тесты: ⚠️ TODO

3. **broadcastMessage** (`broadcastMessage.ts`)
   - Расширенная версия рассылки с поддержкой медиа
   - Событие: `broadcast/media`
   - Тесты: ⚠️ TODO

### 🎨 Нейрогенерация
1. **neuroImageGeneration** (`neuroImageGeneration.ts`)
   - Генерация изображений
   - Событие: `neuro/image.generate`
   - Тесты: ⚠️ TODO

2. **neuroPhotoV2Generation** (`neuroPhotoV2Generation.ts`)
   - Улучшенная версия генерации фото
   - Событие: `neuro/photo.v2.generate`
   - Тесты: ⚠️ TODO

3. **textToImageFunction** (`textToImage.inngest.ts`)
   - Преобразование текста в изображение
   - Событие: `text-to-image/generate`
   - Тесты: ⚠️ TODO

4. **imageToPromptFunction** (`imageToPrompt.ts`)
   - Анализ изображения и генерация промпта
   - Событие: `image-to-prompt/generate`
   - Тесты: ⚠️ TODO

### 🎥 Видео функции
1. **textToVideoFunction** (`textToVideo.inngest.ts`)
   - Создание видео из текста
   - Событие: `text-to-video/generate`
   - Тесты: ⚠️ TODO

2. **imageToVideoFunction** (`imageToVideo.inngest.ts`)
   - Преобразование изображения в видео
   - Событие: `image-to-video/generate`
   - Тесты: ⚠️ TODO

### 🗣️ Голосовые функции
1. **createVoiceAvatarFunction** (`createVoiceAvatar.inngest.ts`)
   - Создание голосового аватара
   - Событие: `voice-avatar/create`
   - Тесты: ⚠️ TODO

2. **voiceToTextProcessor** (`voiceToText.inngest.ts`)
   - Преобразование голоса в текст
   - Событие: `voice-to-text/process`
   - Тесты: ⚠️ TODO

3. **textToSpeechFunction** (`textToSpeech.inngest.ts`)
   - Преобразование текста в речь
   - Событие: `text-to-speech/generate`
   - Тесты: ⚠️ TODO

### 💰 Платежи и подписки
1. **paymentProcessor** (`paymentProcessor.ts`)
   - Обработка платежей
   - Событие: `payment/process`
   - Тесты: ⚠️ TODO

2. **ruPaymentProcessPayment** (`ruPayment.service.ts`)
   - Обработка российских платежей
   - Событие: `ru-payment/process`
   - Тесты: ⚠️ TODO

3. **handleSubscriptionCreation** (`subscription.ts`)
   - Создание подписки
   - Событие: `subscription/create`
   - Тесты: ⚠️ TODO

4. **handleSubscriptionUpdate** (`subscription.ts`)
   - Обновление подписки
   - Событие: `subscription/update`
   - Тесты: ⚠️ TODO

5. **handleSubscriptionCancellation** (`subscription.ts`)
   - Отмена подписки
   - Событие: `subscription/cancel`
   - Тесты: ⚠️ TODO

6. **handleSuccessfulPayment** (`payment.ts`)
   - Обработка успешного платежа
   - Событие: `payment/success`
   - Тесты: ⚠️ TODO

7. **handleFailedPayment** (`payment.ts`)
   - Обработка неудачного платежа
   - Событие: `payment/failed`
   - Тесты: ⚠️ TODO

### 👥 Партнерская программа
1. **ambassadorPaymentNotificationHandler** (`ambassadorNotification.ts`)
   - Уведомления о партнерских выплатах
   - Событие: `ambassador/payment.notification`
   - Тесты: ⚠️ TODO

### 🎓 Обучение моделей
1. **generateModelTraining** (`generateModelTraining.ts`)
   - Обучение моделей
   - Событие: `model/train`
   - Тесты: ⚠️ TODO

2. **modelTrainingV2** (`modelTrainingV2.ts`)
   - Улучшенная версия обучения моделей
   - Событие: `model/train.v2`
   - Тесты: ⚠️ TODO

## 📁 Структура тестов

```typescript
src/test-utils/
  ├── inngest/                    # Все тесты Inngest функций
  │   ├── hello.test.ts          # Тесты для hello функции
  │   ├── broadcast.test.ts      # Тесты для broadcast функции
  │   ├── neuro/                 # Тесты нейрогенерации
  │   │   ├── image.test.ts
  │   │   └── video.test.ts
  │   ├── voice/                 # Тесты голосовых функций
  │   │   ├── avatar.test.ts
  │   │   └── speech.test.ts
  │   ├── payment/               # Тесты платежей
  │   │   ├── processor.test.ts
  │   │   └── subscription.test.ts
  │   └── ambassador/            # Тесты партнерской программы
  │       └── notification.test.ts
```

## 🧪 Запуск тестов

```bash
# Запуск всех тестов Inngest
pnpm test:inngest

# Запуск тестов определенной категории
pnpm test:inngest:neuro
pnpm test:inngest:voice
pnpm test:inngest:payment

# Запуск конкретного теста
pnpm test:inngest -- hello.test.ts
```

## 📊 Статус тестирования

- ✅ Базовая структура тестов настроена
- ✅ Тестовый движок `InngestTestEngine` работает
- ⚠️ Требуется реализовать тесты для всех функций
- ⚠️ Необходимо добавить интеграционные тесты
- ⚠️ Нужно реализовать тесты производительности

## 🎯 План тестирования

1. **Этап 1: Базовые тесты**
   - Реализовать тесты для каждой функции
   - Проверить основные сценарии
   - Добавить проверку ошибок

2. **Этап 2: Интеграционные тесты**
   - Тестирование взаимодействия функций
   - Проверка цепочек событий
   - Тестирование с реальными данными

3. **Этап 3: Нагрузочные тесты**
   - Проверка производительности
   - Тестирование параллельных вызовов
   - Мониторинг памяти и CPU

## 🔄 Обновление тестов

При добавлении новой Inngest функции:
1. Создать тестовый файл в соответствующей директории
2. Использовать `InngestTestEngine`
3. Реализовать все необходимые тест-кейсы
4. Обновить документацию

## 🐛 Отладка тестов

```typescript
// Пример отладки с использованием logger
logger.debug('🔍 Test data:', { event, result });
logger.error('❌ Test failed:', error);
```

## 📈 Метрики тестирования

- Покрытие кода: >80%
- Время выполнения: <5s на тест
- Успешность прохождения: 100%
- Отсутствие flaky тестов 