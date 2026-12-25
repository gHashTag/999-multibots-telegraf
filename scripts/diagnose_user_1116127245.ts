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

const USER_ID = '1116127245' // Проблемный пользователь из резюме

async function diagnoseUser() {
  console.log(
    `🔍 Диагностика пользователя ${USER_ID} (проблемный пользователь из резюме)...\n`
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

    // 2. Проверяем все покупки подписок NEUROVIDEO
    console.log('\n2. Покупки подписок NEUROVIDEO:')
    const { data: neurovideoPurchases, error: neuroError } = await supabase
      .from('payments_v2')
      .select('*')
      .eq('telegram_id', USER_ID)
      .eq('subscription_type', 'NEUROVIDEO')
      .order('created_at', { ascending: false })

    if (neuroError) {
      console.error('❌ Ошибка получения подписок NEUROVIDEO:', neuroError)
    } else if (neurovideoPurchases && neurovideoPurchases.length > 0) {
      console.log(
        `✅ Найдено ${neurovideoPurchases.length} покупок NEUROVIDEO:`
      )
      neurovideoPurchases.forEach((purchase, index) => {
        console.log(`\n  Покупка ${index + 1}:`)
        console.log(`    Дата: ${purchase.created_at}`)
        console.log(`    Сумма: ${purchase.amount} ${purchase.currency}`)
        console.log(`    Звезды: ${purchase.stars}`)
        console.log(`    Статус: ${purchase.status}`)
        console.log(`    Тип: ${purchase.type}`)
        console.log(`    Метод: ${purchase.payment_method}`)
        console.log(`    Описание: ${purchase.description}`)
      })
    } else {
      console.log('⚠️ Покупки NEUROVIDEO не найдены')
    }

    // 3. Проверяем все платежи за последний месяц
    console.log('\n3. Все платежи за последние 30 дней:')
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const { data: recentPayments, error: recentError } = await supabase
      .from('payments_v2')
      .select('*')
      .eq('telegram_id', USER_ID)
      .gte('created_at', thirtyDaysAgo.toISOString())
      .order('created_at', { ascending: false })

    if (recentError) {
      console.error('❌ Ошибка получения недавних платежей:', recentError)
    } else if (recentPayments && recentPayments.length > 0) {
      console.log(
        `✅ Найдено ${recentPayments.length} платежей за последние 30 дней:`
      )
      recentPayments.forEach((payment, index) => {
        console.log(`\n  Платёж ${index + 1}:`)
        console.log(`    Дата: ${payment.created_at}`)
        console.log(`    Сумма: ${payment.amount} ${payment.currency}`)
        console.log(`    Звезды: ${payment.stars}`)
        console.log(`    Статус: ${payment.status}`)
        console.log(`    Тип: ${payment.type}`)
        console.log(`    Сервис: ${payment.service_type}`)
        console.log(`    Метод: ${payment.payment_method}`)
        console.log(`    Подписка: ${payment.subscription_type}`)
        console.log(`    Описание: ${payment.description}`)
      })
    } else {
      console.log('⚠️ Платежи за последние 30 дней не найдены')
    }

    // 4. Проверяем текущий баланс звезд
    console.log('\n4. Анализ баланса звезд:')
    if (userData && userData.stars !== undefined) {
      console.log(`💫 Текущий баланс: ${userData.stars} звезд`)

      if (userData.stars > 0) {
        console.log(
          '✅ Баланс положительный - денег достаточно для покупки подписки'
        )
      } else {
        console.log(
          '⚠️ Нулевой или отрицательный баланс - возможные проблемы с оплатой'
        )
      }
    } else {
      console.log('❓ Не удалось определить баланс звезд')
    }

    // 5. Проверяем статус подписки из таблицы users
    console.log('\n5. Анализ текущей подписки:')
    if (userData && userData.subscription) {
      console.log(`📋 Текущая подписка в users: ${userData.subscription}`)

      if (userData.subscription === 'NEUROVIDEO') {
        console.log('✅ Подписка NEUROVIDEO активна в таблице users')
      } else if (userData.subscription === 'NEUROTESTER') {
        console.log(
          '⚠️ Подписка NEUROTESTER (возможно устаревшая или тестовая)'
        )
      } else {
        console.log(`❓ Неизвестный тип подписки: ${userData.subscription}`)
      }
    } else {
      console.log('❌ Подписка отсутствует или не определена')
    }

    // 6. Ищем ошибки в логах (если есть)
    console.log('\n6. Поиск связанных проблем:')

    // Проверяем есть ли проблемы с переводами для этого бота
    const { data: translations, error: transError } = await supabase
      .from('translations')
      .select('key, language_code, translation')
      .eq('bot_name', 'NeurostylistShtogrina_bot')
      .eq('key', 'menu')

    if (transError) {
      console.error('❌ Ошибка получения переводов:', transError)
    } else if (translations && translations.length > 0) {
      console.log('✅ Переводы меню найдены:')
      translations.forEach((trans, index) => {
        console.log(
          `  ${index + 1}. ${trans.key} (${trans.language_code}): ${trans.translation ? 'ЕСТЬ' : 'ОТСУТСТВУЕТ'}`
        )
      })
    } else {
      console.log(
        '❌ Переводы меню не найдены - это может быть источником ошибки!'
      )
    }
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
  }
}

// Запускаем диагностику
diagnoseUser()
  .then(() => {
    console.log('\n🏁 Диагностика завершена')
    console.log(
      '\n💡 Возможные причины ошибки "❌ Error entering subscription.":'
    )
    console.log('   1. Отсутствие переводов меню для бота')
    console.log(
      '   2. Некорректная навигация между сценами (ctx.scene.leave/enter)'
    )
    console.log('   3. Проблемы в коде SubscriptionScene')
    console.log('   4. Блокирующие состояния в registerCommands.ts')
    process.exit(0)
  })
  .catch(error => {
    console.error('💥 Ошибка при запуске диагностики:', error)
    process.exit(1)
  })
