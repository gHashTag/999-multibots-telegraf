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

interface TranslationRecord {
  id: number
  key: string
  language_code: string
  bot_name: string
  translation: string
  url?: string
  buttons?: any
  created_at: string
}

async function diagnoseTranslations() {
  console.log('🔍 Начинаем диагностику проблем с переводами...\n')

  try {
    // 1. Проверяем подключение к базе данных
    console.log('1. Проверяем подключение к базе данных...')
    const { count: recordCount, error: healthError } = await supabase
      .from('translations')
      .select('*', { count: 'exact', head: true })

    if (healthError) {
      console.error('❌ Ошибка подключения к базе данных:', healthError)
      return
    }
    console.log('✅ Подключение к базе данных успешно')
    console.log(
      `📊 Всего записей в таблице translations: ${recordCount || 0}\n`
    )

    // 2. Ищем все записи для ключа 'menu'
    console.log('2. Проверяем записи для ключа "menu"...')
    const { data: menuRecords, error: menuError } = await supabase
      .from('translations')
      .select('*')
      .eq('key', 'menu')
      .order('bot_name', { ascending: true })
      .order('language_code', { ascending: true })

    if (menuError) {
      console.error('❌ Ошибка при получении записей menu:', menuError)
      return
    }

    console.log(
      `📋 Найдено записей для ключа "menu": ${menuRecords?.length || 0}`
    )
    if (menuRecords && menuRecords.length > 0) {
      console.log('📄 Записи:')
      menuRecords.forEach((record: TranslationRecord, index) => {
        console.log(
          `  ${index + 1}. ID: ${record.id}, Bot: ${record.bot_name}, Lang: ${record.language_code}`
        )
        console.log(
          `     Translation: "${record.translation?.substring(0, 50)}..."`
        )
        console.log(
          `     Buttons: ${record.buttons ? JSON.stringify(record.buttons).substring(0, 50) + '...' : 'null'}`
        )
        console.log(`     Created: ${record.created_at}`)
        console.log()
      })
    } else {
      console.log('⚠️ Записи для ключа "menu" не найдены!')
    }

    // 3. Ищем дублирующие записи
    console.log('3. Поиск дублирующих записей...')
    const { data: allRecords, error: allError } = await supabase
      .from('translations')
      .select('*')
      .order('key', { ascending: true })
      .order('bot_name', { ascending: true })
      .order('language_code', { ascending: true })

    if (allError) {
      console.error('❌ Ошибка при получении всех записей:', allError)
      return
    }

    if (allRecords) {
      const duplicates = new Map<string, TranslationRecord[]>()

      allRecords.forEach((record: TranslationRecord) => {
        const key = `${record.key}|${record.bot_name}|${record.language_code}`
        if (!duplicates.has(key)) {
          duplicates.set(key, [])
        }
        duplicates.get(key)!.push(record)
      })

      const duplicateGroups = Array.from(duplicates.entries()).filter(
        ([_, records]) => records.length > 1
      )

      if (duplicateGroups.length > 0) {
        console.log(
          `⚠️ Найдено групп дублирующих записей: ${duplicateGroups.length}`
        )
        duplicateGroups.forEach(([key, records]) => {
          console.log(`\n🔄 Дубликаты для: ${key}`)
          records.forEach((record, index) => {
            console.log(
              `  ${index + 1}. ID: ${record.id}, Created: ${record.created_at}`
            )
          })
        })
      } else {
        console.log('✅ Дублирующих записей не найдено')
      }
    }

    // 4. Проверяем записи для конкретных ботов
    console.log('\n4. Проверяем записи для основных ботов...')
    const botNames = ['NeurostylistShtogrina_bot', 'neuro_blogger_bot']

    for (const botName of botNames) {
      console.log(`\n🤖 Бот: ${botName}`)
      const { data: botRecords, error: botError } = await supabase
        .from('translations')
        .select('key, language_code, translation')
        .eq('bot_name', botName)
        .order('key', { ascending: true })
        .order('language_code', { ascending: true })

      if (botError) {
        console.error(`❌ Ошибка для бота ${botName}:`, botError)
        continue
      }

      if (botRecords && botRecords.length > 0) {
        console.log(`  📋 Записей: ${botRecords.length}`)
        const menuRecord = botRecords.find(r => r.key === 'menu')
        if (menuRecord) {
          console.log(
            `  ✅ Есть запись menu (${menuRecord.language_code}): "${menuRecord.translation?.substring(0, 30)}..."`
          )
        } else {
          console.log(`  ❌ Отсутствует запись menu`)
        }
      } else {
        console.log(`  ⚠️ Записей не найдено`)
      }
    }
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
  }
}

// Запускаем диагностику
diagnoseTranslations()
  .then(() => {
    console.log('\n🏁 Диагностика завершена')
    process.exit(0)
  })
  .catch(error => {
    console.error('💥 Ошибка при запуске диагностики:', error)
    process.exit(1)
  })
