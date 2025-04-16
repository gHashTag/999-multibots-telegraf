export * from './models.interface'
export * from './payments.interface'
export * from './cost.interface'
export * from './telegram-bot.interface'
export * from './supabase.interface'
export * from './api.interface'
export * from './translations.interface'

export interface GenerationResult {
  url?: string;
  localPath?: string;
  image?: Buffer;
  output: string[];
  error?: string;
  status: string;
  promptId?: string;
}
