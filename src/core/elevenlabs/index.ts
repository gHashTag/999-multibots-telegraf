import { ElevenLabsClient } from 'elevenlabs'
import axios from 'axios'

// Используем мок в тестовом окружении
let elevenlabs: ElevenLabsClient

if (process.env.NODE_ENV === 'test') {
  const {
    elevenlabs: mockElevenlabs,
  } = require('@/test-utils/mocks/elevenlabs.mock')
  elevenlabs = mockElevenlabs
} else {
  try {
    elevenlabs = new ElevenLabsClient({
      apiKey: process.env.ELEVENLABS_API_KEY || '',
    })
  } catch (error) {
    console.error('Failed to initialize ElevenLabs client:', error)
    throw error
  }
}

export { elevenlabs }

export const generateVoiceWithElevenLabs = async (text: string): Promise<Buffer> => {
  try {
    const ELEVEN_LABS_API_KEY = process.env.ELEVEN_LABS_API_KEY
    const VOICE_ID = process.env.ELEVEN_LABS_VOICE_ID || 'default'
    
    const response = await axios({
      method: 'POST',
      url: `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`,
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': ELEVEN_LABS_API_KEY
      },
      data: {
        text,
        model_id: 'eleven_monolingual_v1',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5
        }
      },
      responseType: 'arraybuffer'
    })

    return Buffer.from(response.data)
  } catch (error) {
    console.error('Error generating voice with ElevenLabs:', error)
    throw error
  }
}
