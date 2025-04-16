import { Inngest } from 'inngest'
import { logger } from '@/utils/logger'

// Initialize Inngest client
export const inngest = new Inngest({
  id: 'neuro-blogger-2.0',
  eventKey: process.env.INNGEST_EVENT_KEY,
  signingKey: process.env.INNGEST_SIGNING_KEY,
  baseUrl: process.env.NODE_ENV === 'production' 
    ? 'https://api.inngest.com' 
    : 'http://localhost:8288',
  customFetch: true
})

logger.info('✅ Inngest client created:', {
  env: process.env.NODE_ENV,
  eventKeyAvailable: !!process.env.INNGEST_EVENT_KEY,
  signingKeyAvailable: !!process.env.INNGEST_SIGNING_KEY
}) 