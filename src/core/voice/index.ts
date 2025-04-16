import { generateVoiceWithElevenLabs } from '../elevenlabs'
import { generateVoiceWithOpenAI } from '../openai'

export type VoiceProvider = 'elevenlabs' | 'openai'

export const generateVoice = async (text: string, provider: VoiceProvider = 'openai'): Promise<Buffer> => {
  try {
    switch (provider) {
      case 'elevenlabs':
        return await generateVoiceWithElevenLabs(text)
      case 'openai':
        return await generateVoiceWithOpenAI(text)
      default:
        throw new Error(`Unsupported voice provider: ${provider}`)
    }
  } catch (error) {
    console.error(`Error generating voice with ${provider}:`, error)
    throw error
  }
} 