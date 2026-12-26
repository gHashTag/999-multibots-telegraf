import { STARS_SUBSCRIPTION_MAX } from '../../../../packages/vibee-atoms/src/agent-packages'

/** One price for all agents: the club subscription, at Telegram's own ceiling. */
export const ALL_AGENTS_STARS = STARS_SUBSCRIPTION_MAX

export const allAgentsPrice = (lang: 'en' | 'ru'): string =>
  ALL_AGENTS_STARS.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')
