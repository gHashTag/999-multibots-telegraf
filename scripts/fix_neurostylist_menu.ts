#!/usr/bin/env ts-node
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

// Загружаем переменные окружения
dotenv.config()

const supabaseUrl = process.env.SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseKey) {
  console.error(
    '❌ Отсутствуют переменные окружения SUPABASE_URL или SUPABASE_SERVICE_ROLE_KEY'
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function fixNeurostylistMenu() {
  console.log(
    '🛠️ Добавляем недостающие переводы menu для NeurostylistShtogrina_bot...\n'
  )

  try {
    // Данные для добавления
    const menuTranslations = [
      {
        key: 'menu',
        language_code: 'ru',
        bot_name: 'NeurostylistShtogrina_bot',
        translation: '🏠 Главное меню\nВыберите нужный раздел 👇',
        url: null,
        buttons: '[]',
      },
      {
        key: 'menu',
        language_code: 'en',
        bot_name: 'NeurostylistShtogrina_bot',
        translation: '🏠 Main Menu\nSelect the section 👇',
        url: null,
        buttons: '[]',
      },
    ]

    console.log('1. Добавляем переводы...')

    for (const translation of menuTranslations) {
      console.log(
        `   Добавляем: ${translation.language_code} - "${translation.translation}"`
      )

      const { data, error } = await supabase
        .from('translations')
        .upsert(translation, {
          onConflict: 'key,language_code,bot_name',
          ignoreDuplicates: false,
        })
        .select()

      if (error) {
        console.error(
          `   ❌ Ошибка при добавлении ${translation.language_code}:`,
          error
        )
        continue
      }

      console.log(`   ✅ Успешно добавлен перевод ${translation.language_code}`)
    }

    // Проверяем результат
    console.log('\n2. Проверяем результат...')
    const { data: checkRecords, error: checkError } = await supabase
      .from('translations')
      .select('*')
      .eq('bot_name', 'NeurostylistShtogrina_bot')
      .eq('key', 'menu')
      .order('language_code', { ascending: true })

    if (checkError) {
      console.error('❌ Ошибка при проверке:', checkError)
      return
    }

    if (checkRecords && checkRecords.length > 0) {
      console.log('✅ Переводы успешно добавлены:')
      checkRecords.forEach((record, index) => {
        console.log(
          `   ${index + 1}. ${record.language_code}: "${record.translation}"`
        )
      })
    } else {
      console.log('⚠️ Переводы не найдены после добавления')
    }

    console.log('\n3. Проверяем все записи для NeurostylistShtogrina_bot...')
    const { data: allRecords, error: allError } = await supabase
      .from('translations')
      .select('key, language_code')
      .eq('bot_name', 'NeurostylistShtogrina_bot')
      .order('key', { ascending: true })
      .order('language_code', { ascending: true })

    if (allError) {
      console.error('❌ Ошибка при получении всех записей:', allError)
      return
    }

    if (allRecords && allRecords.length > 0) {
      console.log(
        `📋 Всего записей для NeurostylistShtogrina_bot: ${allRecords.length}`
      )
      const menuCount = allRecords.filter(r => r.key === 'menu').length
      console.log(`📋 Записей menu: ${menuCount}`)
    }
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
  }
}

// Запускаем исправление
fixNeurostylistMenu()
  .then(() => {
    console.log('\n🎉 Исправление завершено!')
    console.log('🔄 Теперь попробуйте перезапустить бота и проверить меню')
    process.exit(0)
  })
  .catch(error => {
    console.error('💥 Ошибка при запуске исправления:', error)
    process.exit(1)
  })
