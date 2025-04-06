import { supabase } from '@/core/supabase'
import { logger } from '@/utils/logger'

export const updateUserSubscription = async (
  telegram_id: string,
  subscription: string
): Promise<void> => {
  try {
    const { error } = await supabase
      .from('users')
      .update({ 
        subscription,
        last_payment_date: new Date().toISOString()
      })
      .eq('telegram_id', telegram_id)

    if (error) {
      logger.error('❌ Ошибка при обновлении подписки пользователя:', {
        description: 'Error updating user subscription',
        error: error.message,
        telegram_id,
        subscription
      })
      throw new Error('Не удалось обновить подписку пользователя')
    }

    logger.info('✅ Подписка пользователя обновлена:', {
      description: 'User subscription updated successfully',
      telegram_id,
      subscription
    })
  } catch (error) {
    logger.error('❌ Ошибка при обновлении подписки пользователя:', {
      description: 'Error in updateUserSubscription function',
      error: error instanceof Error ? error.message : String(error),
      telegram_id,
      subscription
    })
    throw new Error('Не удалось обновить подписку пользователя')
  }
}
