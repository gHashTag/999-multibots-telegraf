/** The words of /invite. */
const COPY = {
  ru: {
    title: 'Пригласить', // cyrillic-ok
    lead: 'Твоя ссылка и QR. Кто пришёл по ним и кто оплатил, считается здесь.', // cyrillic-ok
    copy: 'Скопировать', // cyrillic-ok
    copied: 'Скопировано', // cyrillic-ok
    story: 'Скачать сторис 9:16', // cyrillic-ok
    qr: 'Скачать только QR', // cyrillic-ok
    drawing: 'Рисую…', // cyrillic-ok
    preview: 'Картинка для сторис с твоим QR', // cyrillic-ok
    visits: 'Открыли ссылку', // cyrillic-ok
    people: 'Пришли', // cyrillic-ok
    paid: 'Оплатили', // cyrillic-ok
    tokens: 'Купили токенов', // cyrillic-ok
    before: (n: number) => `Раньше, по ссылке бота: ${n}`, // cyrillic-ok
    counted: 'Каждый новый человек засчитывается один раз.', // cyrillic-ok
    reward:
      'Награда за приглашение пока не назначена: сейчас ведётся только учёт.', // cyrillic-ok
    percent: (n: number) => `Награда: ${n}% с оплаты.`, // cyrillic-ok
    last: 'Кто пришёл', // cyrillic-ok
    none: 'Пока никто не пришёл.', // cyrillic-ok
    bought: (n: number) =>
      n ? `${n.toLocaleString('ru-RU')} токенов` : 'без оплаты', // cyrillic-ok
    signIn: 'Войти', // cyrillic-ok
    failed: 'Не загрузилось. Попробуй ещё раз.', // cyrillic-ok
    again: 'Ещё раз', // cyrillic-ok
    words: {
      title: 'Язык T27', // cyrillic-ok
      line: 'Одна спека: код для программ и чипов', // cyrillic-ok
      free: 'Презентация у агента бесплатно', // cyrillic-ok
      aim: 'Наведи камеру или сделай скриншот', // cyrillic-ok
    },
  },
  en: {
    title: 'Invite',
    lead: 'Your link and QR. Who came by them and who paid is counted here.',
    copy: 'Copy',
    copied: 'Copied',
    story: 'Download a 9:16 story',
    qr: 'Download the QR alone',
    drawing: 'Drawing…',
    preview: 'A picture for a story with your QR',
    visits: 'Opened the link',
    people: 'Came',
    paid: 'Paid',
    tokens: 'Tokens bought',
    before: (n: number) => `Earlier, by the link of the bot: ${n}`,
    counted: 'Every new person counts once.',
    reward: 'No reward has been named yet: for now this only keeps the count.',
    percent: (n: number) => `Reward: ${n}% of a payment.`,
    last: 'Who came',
    none: 'Nobody yet.',
    bought: (n: number) =>
      n ? `${n.toLocaleString('en-US')} tokens` : 'no payment',
    signIn: 'Sign in',
    failed: 'It did not load. Try again.',
    again: 'Again',
    words: {
      title: 'The T27 language',
      line: 'One spec: code for programs and chips',
      free: 'A presentation by the agent is free',
      aim: 'Point a camera or take a screenshot',
    },
  },
}

export const inviteCopy = (lang: string) => COPY[lang === 'ru' ? 'ru' : 'en']
