import { Scenes, Markup } from 'telegraf'
import { MyContext } from '@/types'
import { getAvailableModels } from '../../commands/selectModelCommand/getAvailableModels'
import { sendGenericErrorMessage } from '@/menu'
import { isRussian } from '@/helpers/language'
import { setModel } from '@/core/supabase'
import { handleHelpCancel } from '@/handlers'
<<<<<<< HEAD
import { getUserByTelegramId, updateUserLevelPlusOne } from '@/core/supabase'
import { ModeEnum } from '@/price/helpers/modelsCost'
import { Logger as logger } from '@/utils/logger'

=======
import { ModeEnum } from '@/types/modes'
import { logger } from '@/utils/logger'
//
>>>>>>> feature/digital-avatar-body-tests
export const selectModelWizard = new Scenes.WizardScene<MyContext>(
  ModeEnum.SelectModelWizard,
  async ctx => {
    const isRu = ctx.from?.language_code === 'ru'

    logger.info('🎯 Вход в сцену выбора модели', {
      description: 'Entering model selection scene',
      telegram_id: ctx.from?.id,
      language: ctx.from?.language_code,
    })

    try {
      const models = await getAvailableModels()
<<<<<<< HEAD
      logger.info('🔄 Получены доступные модели:', {
        description: 'Available models fetched',
        models
=======
      logger.info('✅ Получен список доступных моделей', {
        description: 'Retrieved available models',
        telegram_id: ctx.from?.id,
        models_count: models.length,
>>>>>>> feature/digital-avatar-body-tests
      })

      // Создаем кнопки для каждой модели, по 3 в ряд
      const buttons: string[][] = []
      for (let i = 0; i < models.length; i += 3) {
        const row: string[] = []
        if (models[i]) row.push(models[i])
        if (models[i + 1]) row.push(models[i + 1])
        if (models[i + 2]) row.push(models[i + 2])
        buttons.push(row)
      }

      // Добавляем кнопки "Отмена" и "Справка по команде" в конце
      const cancelHelpButtons = [
        isRu ? 'Справка по команде' : 'Help for the command',
        isRu ? 'Отмена' : 'Cancel',
      ]
      buttons.push(cancelHelpButtons)

      const keyboard = Markup.keyboard(buttons).resize().oneTime()

      await ctx.reply(
        isRu ? '🧠 Выберите модель:' : '🧠 Select AI Model:',
        keyboard
      )

      logger.info('✅ Отправлено меню выбора модели', {
        description: 'Sent model selection menu',
        telegram_id: ctx.from?.id,
        buttons_count: buttons.length,
      })

      return ctx.wizard.next()
    } catch (error) {
      logger.error('❌ Ошибка при создании меню выбора модели:', {
        description: 'Error creating model selection menu',
<<<<<<< HEAD
        error: error instanceof Error ? error.message : String(error)
      })
      await ctx.reply(
        isRu
          ? '❌ Ошибка при получении списка моделей'
          : '❌ Error fetching models list'
      )
=======
        telegram_id: ctx.from?.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      })
      await sendGenericErrorMessage(ctx, isRu, error as Error)
>>>>>>> feature/digital-avatar-body-tests
      return ctx.scene.leave()
    }
  },
  async ctx => {
    const isRu = isRussian(ctx)
    const message = ctx.message

    logger.info('📝 Получено сообщение в сцене выбора модели', {
      description: 'Received message in model selection scene',
      telegram_id: ctx.from?.id,
      message_content: message
        ? 'text' in message
          ? 'text'
          : 'non-text'
        : 'none',
    })

    if (!message || !('text' in message)) {
      logger.warn('⚠️ Получено не текстовое сообщение', {
        description: 'Non-text message received',
        telegram_id: ctx.from?.id,
        message_content: message ? 'non-text' : 'none',
      })
      await sendGenericErrorMessage(ctx, isRu)
      return ctx.scene.leave()
    }

<<<<<<< HEAD
    const isCancel = await handleHelpCancel(ctx)
    if (isCancel) {
      return ctx.scene.leave()
    }

    const model = message.text
    const models = await getAvailableModels()
    
    if (!models.includes(model)) {
      await ctx.reply(isRu ? '❌ Модель не найдена' : '❌ Model not found')
      return ctx.scene.leave()
    }

    const telegramId = ctx.from?.id.toString()
    if (!telegramId) {
      await ctx.reply(
        isRu
          ? '❌ Ошибка: не удалось получить ID пользователя'
          : '❌ Error: User ID not found'
      )
      return ctx.scene.leave()
    }

    try {
      // Проверяем существование пользователя
      const user = await getUserByTelegramIdString(telegramId)
      if (!user) {
        logger.error('❌ Пользователь не найден:', {
          description: 'User not found',
          telegramId
=======
    try {
      const isCancel = await handleHelpCancel(ctx)
      if (isCancel) {
        logger.info('🚫 Отмена выбора модели', {
          description: 'Model selection cancelled',
          telegram_id: ctx.from?.id,
        })
        return ctx.scene.leave()
      }

      const model = message.text
      const models = await getAvailableModels()

      if (!models.includes(model)) {
        logger.warn('⚠️ Выбрана несуществующая модель', {
          description: 'Invalid model selected',
          telegram_id: ctx.from?.id,
          selected_model: model,
        })
        await ctx.reply(isRu ? '❌ Модель не найдена' : '❌ Model not found')
        return ctx.scene.leave()
      }

      const telegramId = ctx.from?.id.toString()
      if (!telegramId) {
        logger.error('❌ Не удалось получить ID пользователя', {
          description: 'Failed to get user ID',
          telegram_id: ctx.from?.id,
>>>>>>> feature/digital-avatar-body-tests
        })
        await ctx.reply(
          isRu
            ? '❌ Ошибка: пользователь не найден'
            : '❌ Error: User not found'
        )
        return ctx.scene.leave()
      }

      // Устанавливаем модель
      await setModel(telegramId, model)
      logger.info('✅ Модель успешно установлена:', {
        description: 'Model successfully set',
        telegramId,
        model
      })

      // Обновляем уровень пользователя если нужно
      if (user.level === 5) {
        await updateUserLevelPlusOne(telegramId, user.level)
        logger.info('✅ Уровень пользователя обновлен:', {
          description: 'User level updated',
          telegramId,
          newLevel: user.level + 1
        })
      }

      logger.info('✅ Модель успешно установлена', {
        description: 'Model set successfully',
        telegram_id: telegramId,
        selected_model: model,
      })

      await ctx.reply(
        isRu
          ? `✅ Модель успешно изменена на ${model}`
          : `✅ Model successfully changed to ${model}`,
        {
          reply_markup: {
            remove_keyboard: true,
          },
        }
      )

<<<<<<< HEAD
      // Переходим в сцену чата с аватаром
      return ctx.scene.enter(ModeEnum.ChatWithAvatar)
    } catch (error) {
      logger.error('❌ Ошибка при установке модели:', {
        description: 'Error setting model',
        error: error instanceof Error ? error.message : String(error),
        telegramId,
        model
      })
      await ctx.reply(
        isRu
          ? '❌ Ошибка при установке модели'
          : '❌ Error setting model'
      )
=======
      // Сохраняем выбранную модель в сессии
      ctx.session.selected_model = model

      logger.info('✅ Модель выбрана, переход к проверке баланса', {
        description: 'Model selected, transitioning to balance check',
        telegram_id: telegramId,
        selected_model: model,
        mode: ctx.session.mode,
      })

      // Переходим к проверке баланса
      return ctx.scene.enter('check_balance_scene')
    } catch (error) {
      logger.error('❌ Ошибка при выборе модели:', {
        description: 'Error selecting model',
        telegram_id: ctx.from?.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      })
      await sendGenericErrorMessage(ctx, isRu, error as Error)
>>>>>>> feature/digital-avatar-body-tests
      return ctx.scene.leave()
    }
  }
)

export default selectModelWizard
