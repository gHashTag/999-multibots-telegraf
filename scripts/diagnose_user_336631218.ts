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

const USER_ID = '336631218' // АдмИнна Школы Имиджа

async function diagnoseUser() {
  console.log(
    `🔍 Диагностика пользователя ${USER_ID} (АдмИнна Школы Имиджа)...\n`
  )

  try {
    // 1. Проверяем данные пользователя в таблице users
    console.log('1. Данные пользователя в таблице users:')
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('telegram_id', USER_ID)
      .single()

    if (userError) {
      console.error('❌ Ошибка получения данных пользователя:', userError)
    } else if (userData) {
      console.log('✅ Пользователь найден:', {
        telegram_id: userData.telegram_id,
        username: userData.username,
        stars: userData.stars,
        subscription: userData.subscription,
        created_at: userData.created_at,
        language_code: userData.language_code,
      })
    } else {
      console.log('⚠️ Пользователь не найден в таблице users')
    }

    // 2. Проверяем подписки в таблице payments_v2
    console.log('\n2. Активные подписки в таблице payments_v2:')
    const { data: subscriptions, error: subError } = await supabase
      .from('payments_v2')
      .select('*')
      .eq('telegram_id', USER_ID)
      .eq('subscription_active', true)
      .order('created_at', { ascending: false })

    if (subError) {
      console.error('❌ Ошибка получения подписок:', subError)
    } else if (subscriptions && subscriptions.length > 0) {
      console.log('✅ Активные подписки найдены:')
      subscriptions.forEach((sub, index) => {
        console.log(`  ${index + 1}. Тип: ${sub.subscription_type}`)
        console.log(`     Дата начала: ${sub.subscription_start_date}`)
        console.log(`     Дата окончания: ${sub.subscription_end_date}`)
        console.log(`     Активна: ${sub.subscription_active}`)
        console.log()
      })
    } else {
      console.log('⚠️ Активные подписки не найдены')
    }

    // 3. Проверяем все подписки (включая неактивные)
    console.log('3. Все подписки (включая неактивные):')
    const { data: allSubs, error: allSubError } = await supabase
      .from('payments_v2')
      .select(
        'subscription_type, subscription_active, subscription_start_date, subscription_end_date, created_at'
      )
      .eq('telegram_id', USER_ID)
      .order('created_at', { ascending: false })
      .limit(10)

    if (allSubError) {
      console.error('❌ Ошибка получения всех подписок:', allSubError)
    } else if (allSubs && allSubs.length > 0) {
      console.log('📋 Последние 10 подписок:')
      allSubs.forEach((sub, index) => {
        console.log(
          `  ${index + 1}. ${sub.subscription_type} (${sub.subscription_active ? 'АКТИВНА' : 'НЕАКТИВНА'})`
        )
        console.log(
          `     Период: ${sub.subscription_start_date} - ${sub.subscription_end_date}`
        )
        console.log(`     Создана: ${sub.created_at}`)
        console.log()
      })
    } else {
      console.log('⚠️ Подписки не найдены')
    }

    // 4. Проверяем платежи
    console.log('4. Последние платежи:')
    const { data: payments, error: payError } = await supabase
      .from('payments_v2')
      .select('*')
      .eq('telegram_id', USER_ID)
      .order('created_at', { ascending: false })
      .limit(5)

    if (payError) {
      console.error('❌ Ошибка получения платежей:', payError)
    } else if (payments && payments.length > 0) {
      console.log('💳 Последние 5 платежей:')
      payments.forEach((payment, index) => {
        console.log(
          `  ${index + 1}. Сумма: ${payment.OutSum} ${payment.currency}`
        )
        console.log(`     Звезды: ${payment.stars}`)
        console.log(`     Статус: ${payment.status}`)
        console.log(`     Тип: ${payment.type}`)
        console.log(`     Дата: ${payment.created_at}`)
        console.log()
      })
    } else {
      console.log('⚠️ Платежи не найдены')
    }

    // 5. Проверяем переводы для NeurostylistShtogrina_bot
    console.log('5. Переводы для NeurostylistShtogrina_bot:')
    const { data: translations, error: transError } = await supabase
      .from('translations')
      .select('key, language_code, translation, buttons')
      .eq('bot_name', 'NeurostylistShtogrina_bot')
      .order('key', { ascending: true })

    if (transError) {
      console.error('❌ Ошибка получения переводов:', transError)
    } else if (translations && translations.length > 0) {
      console.log('📝 Доступные переводы:')
      translations.forEach((trans, index) => {
        console.log(
          `  ${index + 1}. Ключ: ${trans.key} (${trans.language_code})`
        )
        if (trans.key === 'menu') {
          console.log(
            `     🔍 MENU: "${trans.translation?.substring(0, 50)}..."`
          )
          console.log(`     🔍 BUTTONS: ${trans.buttons ? 'ЕСТЬ' : 'НЕТ'}`)
        }
      })
    } else {
      console.log('⚠️ Переводы не найдены')
    }
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
  }
}

// Запускаем диагностику
diagnoseUser()
  .then(() => {
    console.log('\n🏁 Диагностика завершена')
    process.exit(0)
  })
  .catch(error => {
    console.error('💥 Ошибка при запуске диагностики:', error)
    process.exit(1)
  })
