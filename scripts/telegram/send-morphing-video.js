require('dotenv').config()
const { createClient } = require('@supabase/supabase-js')
const fetch = require('node-fetch')

// Конфигурация
const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_KEY
const botToken = process.env.BOT_TOKEN
const userId = '144022504'

const supabase = createClient(supabaseUrl, supabaseKey)

async function sendMorphingVideo() {
  console.log('🎬 Отправка готового морфинг видео в Telegram...\n')

  try {
    // Debug: Сначала проверим все сессии
    console.log('🔍 Debug: Проверяем все сессии пользователя...')
    const { data: allSessions, error: allError } = await supabase
      .from('ai_reels_sessions')
      .select('id, status, created_at')
      .eq('telegram_id', userId)
      .order('created_at', { ascending: false })
      .limit(10)

    if (allError) {
      console.error('❌ Ошибка получения всех сессий:', allError.message)
      return
    }

    console.log(
      '📋 Все сессии:',
      allSessions.map(s => ({
        id: String(s.id).substring(0, 30) + '...',
        status: s.status,
        created: s.created_at,
      }))
    )

    // 1. Получаем последнюю готовую сессию (попробуем разные статусы)
    const { data: sessions, error: sessionError } = await supabase
      .from('ai_reels_sessions')
      .select('*')
      .eq('telegram_id', userId)
      .in('status', ['videos_ready', 'completed', 'ready']) // попробуем разные статусы
      .order('created_at', { ascending: false })
      .limit(1)

    if (sessionError) {
      console.error('❌ Ошибка получения сессии:', sessionError.message)
      return
    }

    if (!sessions || sessions.length === 0) {
      console.log('❌ Нет готовых сессий для отправки')

      // Попробуем найти самую свежую сессию с любым статусом
      const { data: latestSessions } = await supabase
        .from('ai_reels_sessions')
        .select('*')
        .eq('telegram_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)

      if (latestSessions && latestSessions.length > 0) {
        console.log('📊 Последняя сессия:', {
          id: latestSessions[0].id,
          status: latestSessions[0].status,
          created: latestSessions[0].created_at,
        })
      }
      return
    }

    const session = sessions[0]
    console.log('📊 Найдена готовая сессия:', {
      id: session.id,
      status: session.status,
      created: session.created_at,
      updated: session.updated_at,
    })

    // 2. Проверяем есть ли final_video в сессии
    if (!session.final_video || !session.final_video.url) {
      console.log('❌ Финальное видео не найдено в сессии')
      console.log('📋 Структура сессии:', {
        has_videos: !!session.videos,
        videos_count: session.videos ? session.videos.length : 0,
        has_final_video: !!session.final_video,
        has_images: !!session.images,
        images_count: session.images ? session.images.length : 0,
      })
      return
    }

    const finalVideo = session.final_video
    console.log('🎯 Найдено финальное морфинг видео:', {
      id: finalVideo.id,
      url: finalVideo.url,
      duration: finalVideo.duration,
      file_size: finalVideo.file_size,
      model_used: finalVideo.model_used,
      created_at: finalVideo.created_at,
    })

    // 3. Отправляем видео в Telegram
    const telegramUrl = `https://api.telegram.org/bot${botToken}/sendVideo`

    const telegramData = {
      chat_id: userId,
      video: finalVideo.url,
      caption: `🎬 Ваш AI Reels морфинг готов!

🌟 Тип: ${finalVideo.model_used}
⏱️ Длительность: ${finalVideo.duration} сек
📏 Размер: ${Math.round(finalVideo.file_size / 1024 / 1024)} MB
🎯 Сессия: ${session.session_id}
📅 Создано: ${new Date(finalVideo.created_at).toLocaleString('ru-RU')}

#AIReels #Morphing #Трансформация`,
      parse_mode: 'HTML',
    }

    console.log('📤 Отправляю морфинг видео в Telegram...')
    const telegramResponse = await fetch(telegramUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(telegramData),
    })

    const result = await telegramResponse.json()

    if (result.ok) {
      console.log('✅ Морфинг видео успешно отправлено!')
      console.log('📬 Детали:', {
        message_id: result.result.message_id,
        date: result.result.date,
        file_id: result.result.video?.file_id,
        duration: result.result.video?.duration,
        file_size: result.result.video?.file_size,
      })

      // 4. Обновляем статус сессии
      await supabase
        .from('ai_reels_sessions')
        .update({
          status: 'delivered',
          updated_at: new Date().toISOString(),
        })
        .eq('id', session.id)

      console.log('🚀 Сессия отмечена как доставленная!')
    } else {
      console.error('❌ Ошибка отправки в Telegram:', result)
    }
  } catch (error) {
    console.error('❌ Критическая ошибка:', error.message)
  }
}

// Запускаем функцию
sendMorphingVideo()
