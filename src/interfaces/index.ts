export * from './models.interface'
export * from './payments.interface'
export * from './cost.interface'
export * from './telegram-bot.interface'
export * from './supabase.interface'
export * from './api.interface'
export * from './inngest.interface'

export interface SuccessfulPayment {
  total_amount: number
  invoice_payload: string
}
