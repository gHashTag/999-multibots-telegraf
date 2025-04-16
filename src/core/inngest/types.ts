import { z } from 'zod'
import { ModeEnum } from '@/interfaces/modes'
import { TransactionType } from '@/interfaces/payments.interface'

// Базовые типы событий
export const BaseEventSchema = z.object({
  userId: z.string(),
  timestamp: z.string().optional(),
  requestId: z.string().optional(),
})

// Схема события пользователя
export const UserEventSchema = BaseEventSchema.extend({
  email: z.string().email().optional(),
  username: z.string().optional(),
  telegram_id: z.string(),
  is_ru: z.boolean().optional(),
  bot_name: z.string(),
})

// Схема события платежа
export const PaymentEventSchema = UserEventSchema.extend({
  amount: z.number(),
  type: z.nativeEnum(TransactionType),
  description: z.string(),
  metadata: z.record(z.unknown()).optional(),
})

// Схема события генерации медиа
export const MediaGenerationEventSchema = UserEventSchema.extend({
  prompt: z.string(),
  model_type: z.string(),
  mode: z.nativeEnum(ModeEnum),
  num_items: z.number().optional(),
  aspect_ratio: z.string().optional(),
})

// Схема события задачи
export const TaskEventSchema = BaseEventSchema.extend({
  taskId: z.string(),
  status: z.enum(['completed', 'failed', 'in_progress']),
})

// Типы на основе схем
export type UserEvent = z.infer<typeof UserEventSchema>
export type PaymentEvent = z.infer<typeof PaymentEventSchema>
export type MediaGenerationEvent = z.infer<typeof MediaGenerationEventSchema>
export type TaskEvent = z.infer<typeof TaskEventSchema>

// Все события системы
export type Events = {
  'user/created': { data: UserEvent };
  'user/updated': { data: UserEvent };
  'payment/process': { data: PaymentEvent };
  'payment/refund': { data: PaymentEvent };
  'media/generate.image': { data: MediaGenerationEvent };
  'media/generate.video': { data: MediaGenerationEvent };
  'task/status': { data: TaskEvent };
}

