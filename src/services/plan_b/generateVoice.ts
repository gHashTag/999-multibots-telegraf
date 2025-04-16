import { Telegraf } from 'telegraf'
import { generateVoiceWithElevenLabs } from '@/core/elevenlabs'
import { generateVoiceWithOpenAI } from '@/core/openai'

export const generateVoice = async (
  text: string,
  model_type: string,
  telegram_id: string,
  username: string,
  is_ru: boolean,
  bot: Telegraf,
  botName: string
) => {
  try {
    let audioBuffer: Buffer
    
    if (model_type === 'elevenlabs') {
      audioBuffer = await generateVoiceWithElevenLabs(text)
    } else {
      audioBuffer = await generateVoiceWithOpenAI(text)
    }

    // Отправляем аудио пользователю
    await bot.telegram.sendVoice(telegram_id, { source: audioBuffer })
    
    return { success: true, plan: 'B' }
  } catch (error) {
    console.error('Error in direct voice generation:', error)
    throw error
  }
} 