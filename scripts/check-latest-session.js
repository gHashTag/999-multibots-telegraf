require('dotenv').config()
const { createClient } = require('@supabase/supabase-js')

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function checkLatestSession() {
  console.log('🔍 Проверяем последнюю AI Reels сессию...\n')

  const { data, error } = await supabase
    .from('ai_reels_sessions')
    .select('*')
    .eq('telegram_id', '144022504')
    .order('created_at', { ascending: false })
    .limit(1)

  if (error) {
    console.error('❌ Ошибка:', error)
    return
  }

  if (!data || data.length === 0) {
    console.log('❌ Сессии не найдены')
    return
  }

  const session = data[0]
  console.log('🎬 ПОСЛЕДНЯЯ СЕССИЯ:')
  console.log('   📋 ID:', session.session_id)
  console.log('   📊 Статус:', session.status)
  console.log('   🎨 Стиль:', session.style)
  console.log('   📝 Промптов:', session.prompts?.length || 0)
  console.log('   🖼️ Изображений:', session.images?.length || 0)
  console.log('   🎥 Видео:', session.videos?.length || 0)
  console.log(
    '   📅 Создано:',
    new Date(session.created_at).toLocaleString('ru-RU')
  )
  console.log(
    '   📝 Описание:',
    session.task_description?.substring(0, 80) + '...'
  )

  if (session.prompts && session.prompts.length > 0) {
    console.log('\n📝 ПРОМПТЫ:')
    session.prompts.forEach((prompt, i) => {
      console.log(`   ${i + 1}. ${prompt}`)
    })
  }

  if (session.images && session.images.length > 0) {
    console.log('\n🖼️ ИЗОБРАЖЕНИЯ:')
    session.images.forEach((img, i) => {
      console.log(`   ${i + 1}. URL: ${img.url?.substring(0, 60)}...`)
      if (img.status) console.log(`       Статус: ${img.status}`)
    })
  }

  if (session.videos && session.videos.length > 0) {
    console.log('\n🎥 ВИДЕО:')
    session.videos.forEach((video, i) => {
      console.log(`   ${i + 1}. URL: ${video.url?.substring(0, 60)}...`)
      if (video.status) console.log(`       Статус: ${video.status}`)
    })
  }

  if (session.final_video_url) {
    console.log('\n🏆 ФИНАЛЬНОЕ ВИДЕО:')
    console.log(`   🎬 URL: ${session.final_video_url.substring(0, 60)}...`)
  }

  if (session.error_message) {
    console.log('\n❌ ОШИБКА:')
    console.log(`   ${session.error_message}`)
  }
}

checkLatestSession().catch(console.error)
