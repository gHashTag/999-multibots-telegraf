import { MyContext } from '@/types'
import { Markup, Scenes } from 'telegraf'
import {
  checkPaymentStatus,
  getReferalsCountAndUserData,
  getTranslation,
} from '@/core/supabase'
import { mainMenuButton } from '@/menu/mainMenu'
import { BOT_URLS } from '@/core/bot'
import { ModeEnum } from '@/types/modes'

async function sendTutorialMessage(ctx: MyContext, isRu: boolean) {
  const botName = ctx.botInfo.username
  let postUrl = ''
  console.log('postUrl', postUrl)
  if (Object.keys(BOT_URLS).includes(botName)) {
    postUrl = BOT_URLS[botName as keyof typeof BOT_URLS]
  } else {
    postUrl = BOT_URLS.neuro_blogger_bot
  }

  console.log('📹 Отправляем видео-инструкцию... [Sending tutorial video]')

  await ctx.reply(
    isRu
      ? '🎥 Смотри видео-инструкцию и узнай, как:\n- Создать цифрового двойника за 4 шага\n- Генерировать нейрофото из текста\n- Стать цифровым художником без навыков!'
      : '🎥 Watch tutorial and learn how to:\n- Create a digital twin in 4 steps\n- Generate a neural photo from text\n- Become a digital artist without skills!',
    {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: isRu
                ? '🎬 Посмотреть видео-инструкцию'
                : '🎬 Watch tutorial',
              url: postUrl,
            },
          ],
        ],
      },
      parse_mode: 'Markdown',
    }
  )
}

export const startScene = new Scenes.WizardScene<MyContext>(
  ModeEnum.StartScene,
  async ctx => {
    const isRu = ctx.from?.language_code === 'ru'
<<<<<<< HEAD
    const { translation, url } = await getTranslation('start', ctx)

    if (url) {
      await ctx.replyWithPhoto(url, {
        caption: translation,
        parse_mode: 'Markdown',
        reply_markup: Markup.keyboard([
          [
            Markup.button.text(
              isRu ? mainMenuButton.title_ru : mainMenuButton.title_en
            ),
          ],
        ])
          .resize()
          .oneTime().reply_markup,
      })
    } else {
      await ctx.reply(translation, {
        parse_mode: 'Markdown',
        reply_markup: Markup.keyboard([
          [
            Markup.button.text(
              isRu ? mainMenuButton.title_ru : mainMenuButton.title_en
            ),
          ],
        ])
          .resize()
          .oneTime().reply_markup,
      })
    }
=======
    const { translation, url } = await getTranslation({
      key: 'start',
      ctx,
      bot_name: ctx.botInfo.username,
    })

    await ctx.replyWithPhoto(url || '', {
      caption: translation,
      parse_mode: 'Markdown',
      reply_markup: Markup.keyboard([
        [
          Markup.button.text(
            isRu ? mainMenuButton.title_ru : mainMenuButton.title_en
          ),
        ],
      ])
        .resize()
        .oneTime().reply_markup,
    })
>>>>>>> feature/digital-avatar-body-tests

    await sendTutorialMessage(ctx, isRu)

    ctx.wizard.next()
  },
  async (ctx: MyContext) => {
    const isRu = ctx.from?.language_code === 'ru'
    const telegram_id = ctx.from?.id?.toString() || ''
    const { subscription, isExist } =
      await getReferalsCountAndUserData(telegram_id)
    console.log('isExist', isExist)
    if (!isExist) {
      await ctx.scene.enter(ModeEnum.CreateUserScene)
      return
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
    if (!subscription) {
      await ctx.scene.enter('subscriptionScene')
      return
    }
    const hasFullAccess = await checkPaymentStatus(ctx, subscription)
    if (hasFullAccess) {
      await ctx.scene.enter(ModeEnum.MenuScene)
    } else {
      await ctx.scene.enter('subscriptionScene')
    }
  }
)
