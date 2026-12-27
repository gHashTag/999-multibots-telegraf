import type { Lang } from '@/lib/studio'

const RU = {
  title: 'Автоответы', // cyrillic-ok
  offer:
    'Читаю, кто ждёт ответа в твоём Telegram, и готовлю ответ с короткой презентацией по теме переписки. Отправляю только после твоей проверки.', // cyrillic-ok
  works:
    'Слежу за перепиской. Готовые ответы ждут тебя здесь, без твоего нажатия ничего не уходит.', // cyrillic-ok
  start: 'Включить автоответы', // cyrillic-ok
  stop: 'Выключить', // cyrillic-ok
  look: 'Проверить сейчас', // cyrillic-ok
  looking: 'Читаю переписку', // cyrillic-ok
  none: 'Все отвечены.', // cyrillic-ok
  them: 'Клиент', // cyrillic-ok
  me: 'Ты', // cyrillic-ok
  text: 'Ответ', // cyrillic-ok
  drawing: 'Рисую слайды', // cyrillic-ok
  send: 'Отправить', // cyrillic-ok
  sending: 'Отправляю', // cyrillic-ok
  again: 'Переделать', // cyrillic-ok
  wish: 'Что изменить? Например: короче, без «вы», спроси про бюджет', // cyrillic-ok
  skip: 'Не отвечать', // cyrillic-ok
  went: 'Отправлено', // cyrillic-ok
  opens: (n: number) =>
    n ? `презентацию открыли: ${n}` : 'презентацию ещё не открыли', // cyrillic-ok
  errors: {
    moved:
      'Переписка уже пошла дальше, поэтому не отправил. Подготовлю новый ответ.', // cyrillic-ok
    gone: 'Этот ответ уже отправлен или убран.', // cyrillic-ok
    no_model: 'Модели сейчас не отвечают. Попробуй через минуту.', // cyrillic-ok
    unknown:
      'Сервер перезапустился во время отправки. Посмотри в чате, дошёл ли ответ.', // cyrillic-ok
  } as Record<string, string>,
  reconnect:
    'Твой Telegram отключился от сервера. Подключи его ниже, в «Продвижении», и я увижу переписку.', // cyrillic-ok
  other: 'Не получилось. Попробуй ещё раз.', // cyrillic-ok
}
export type RepliesCopy = typeof RU
const EN: RepliesCopy = {
  title: 'Auto replies',
  offer:
    'I read who waits for an answer in your Telegram and prepare one with a short presentation on the theme of the talk. It is sent only after your check.',
  works:
    'I watch the talks. Answers that are ready wait here, nothing leaves without your press.',
  start: 'Turn auto replies on',
  stop: 'Turn off',
  look: 'Look now',
  looking: 'Reading the talks',
  none: 'Everyone is answered.',
  them: 'Client',
  me: 'You',
  text: 'Answer',
  drawing: 'Drawing the slides',
  send: 'Send',
  sending: 'Sending',
  again: 'Make it again',
  wish: 'What to change? For example: shorter, ask about the budget',
  skip: 'Do not answer',
  went: 'Sent',
  opens: n => (n ? `presentation opened: ${n}` : 'presentation not opened yet'),
  errors: {
    moved:
      'The talk has moved on, so it was not sent. A new answer will be prepared.',
    gone: 'This answer has been sent or put away already.',
    no_model: 'The models do not answer now. Try in a minute.',
    unknown:
      'The server restarted while sending. Look in the chat whether it arrived.',
  },
  reconnect:
    'Your Telegram is disconnected from the server. Connect it below, in Promotion, and I will see the talks.',
  other: 'It did not work. Try again.',
}
export const repliesCopy = (lang: Lang): RepliesCopy =>
  lang === 'ru' ? RU : EN
