/** The platform's bots, from the same variables auth.ts checks signatures with. */
export function telegramBotTokens(): string[] {
  const names = [
    'TELEGRAM_BOT_TOKEN',
    'T27AI_BOT_TOKEN',
    ...Array.from({ length: 20 }, (_, i) => `BOT_TOKEN_${i + 1}`),
  ]
  const found = names.map(n => (process.env[n] ?? '').trim()).filter(Boolean)
  return [...new Set(found)]
}
