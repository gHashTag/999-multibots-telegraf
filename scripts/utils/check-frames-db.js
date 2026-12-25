// Проверяем какие кадры есть в базе данных
const { supabase } = require('./src/core/supabase')

async function checkFramesInDatabase() {
  console.log('🔍 Проверяю кадры в базе данных...')

  try {
    // Проверяем все кадры для пользователя 144022504 в таблице assets
    const { data: allFrames, error: allError } = await supabase
      .from('assets')
      .select('*')
      .eq('telegram_id', '144022504')
      .eq('type', 'ai_reels_frames')
      .order('created_at', { ascending: false })

    console.log('📊 Все кадры для пользователя 144022504 в assets:', {
      count: allFrames?.length || 0,
    })

    if (allError) {
      console.error('❌ Ошибка получения всех кадров:', allError)
      return
    }

    if (allFrames && allFrames.length > 0) {
      // Показываем первые 3 кадра полностью
      console.log('📸 Образец кадров (первые 3):')
      allFrames.slice(0, 3).forEach((frame, index) => {
        console.log(`\n🎬 Кадр ${index + 1}:`, {
          id: frame.id,
          telegram_id: frame.telegram_id,
          type: frame.type,
          trigger_word: frame.trigger_word,
          image_url: frame.image_url,
          prompt: frame.prompt,
          created_at: frame.created_at,
          // Показываем все поля
          all_fields: Object.keys(frame),
        })
      })

      // Группируем по trigger_word
      const byTriggerWord = {}
      allFrames.forEach(frame => {
        const trigger = frame.trigger_word || 'unknown'
        if (!byTriggerWord[trigger]) {
          byTriggerWord[trigger] = []
        }
        byTriggerWord[trigger].push(frame)
      })

      console.log('\n📊 Группировка по trigger_word:')
      Object.entries(byTriggerWord).forEach(([trigger, frames]) => {
        console.log(`  ${trigger}: ${frames.length} кадров`)

        // Проверяем есть ли image_url в этих кадрах
        const withImages = frames.filter(f => f.image_url)
        const withoutImages = frames.filter(f => !f.image_url)

        console.log(`    - С изображениями: ${withImages.length}`)
        console.log(`    - Без изображений: ${withoutImages.length}`)

        if (withImages.length > 0) {
          console.log(
            `    - Пример image_url: ${withImages[0].image_url?.substring(0, 100)}...`
          )
        }
      })
    }

    // Проверяем конкретно для template_id: "product_advert"
    const { data: productFrames, error: productError } = await supabase
      .from('assets')
      .select('*')
      .eq('telegram_id', '144022504')
      .eq('type', 'ai_reels_frames')
      .eq('trigger_word', 'product_advert')

    console.log('📊 Кадры для product_advert в assets:', {
      count: productFrames?.length || 0,
      frames: productFrames || [],
    })

    if (productError) {
      console.error('❌ Ошибка получения product_advert кадров:', productError)
    }

    // Проверяем все уникальные trigger_word для пользователя
    const { data: templates, error: templatesError } = await supabase
      .from('assets')
      .select('trigger_word')
      .eq('telegram_id', '144022504')
      .eq('type', 'ai_reels_frames')

    const uniqueTemplates = [
      ...new Set(templates?.map(t => t.trigger_word) || []),
    ]
    console.log('📋 Доступные trigger_word для пользователя:', uniqueTemplates)

    // Если есть кадры, покажем содержимое первого
    if (productFrames && productFrames.length > 0) {
      console.log('🎬 Содержимое первого набора кадров:')
      try {
        const frames = JSON.parse(productFrames[0].text)
        console.log('Количество кадров в JSON:', frames.length)
        console.log('Первый кадр:', frames[0])
      } catch (e) {
        console.error('Ошибка парсинга JSON кадров:', e)
      }
    }
  } catch (error) {
    console.error('❌ ОБЩАЯ ОШИБКА:', error.message)
    console.error('Stack:', error.stack)
  }
}

checkFramesInDatabase()
