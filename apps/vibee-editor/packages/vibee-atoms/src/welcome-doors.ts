import type { LocalizedText } from './agent-marketplace'
import * as SPEC from './spec/welcome-doors.gen'

/**
 * THE ENTRANCES OF THE CLIENT BOTS: a thin reader of automation/welcome-doors.t27.
 *
 * What a door is, what it promises and how a bot opens it is in the spec. Here
 * are only the look-up and the Russian text, which a spec cannot hold (ASCII).
 */
export type DoorId = (typeof SPEC.DOOR_IDS)[number]
export const DOOR_IDS = SPEC.DOOR_IDS

export interface Door {
  id: DoorId
  name: string
  icon: (typeof SPEC.DOOR_ICONS)[number]
  title: LocalizedText
  lead: LocalizedText
  lines: readonly LocalizedText[]
  /** The cover in star particles. */
  cover: LocalizedText
  /** One short beat for each line, drawn in particles with its icon. */
  beats: readonly { text: LocalizedText; icon: string }[]
  gift: LocalizedText
  sellHint: LocalizedText
}

interface Words {
  title: string
  lead: string
  lines: readonly [string, string, string, string]
  cover: string
  beats: readonly [string, string, string, string]
  gift: string
  sellHint: string
}

const RU: Record<DoorId, Words> = {
  t27: {
    title: 'Цифровой двойник, который ведёт твой Telegram за тебя',
    lead: 'Не чат-бот в одном окне. Агент, который говорит твоим голосом, держит ленту живой и знает, что ты продаёшь.',
    lines: [
      'Отвечает в личке и группах от твоего имени, помнит разговор, не теряет клиента',
      'Делает рилсы, картинки и озвучку в твоём стиле: не стоковые, твои',
      'Ведёт контент-план и публикует по расписанию, пока ты работаешь',
      'Пишет блог и читает аналитику, чтобы следующий пост был лучше прошлого',
    ],
    cover: 'Цифровой двойник',
    beats: ['Отвечает за тебя', 'Снимает рилсы', 'Ведёт план', 'Пишет блог'],
    gift: 'Презентация на твою тему',
    sellHint: 'Услуга, продукт, партнёрки: ради чего твой контент',
  },
  givel: {
    title: 'Цифровой двойник брокера по недвижимости',
    lead: 'Отвечает клиентам твоим голосом, пока ты на показе.',
    lines: [
      'Отвечает на заявки в личке и группах, помнит бюджет, район и даты клиента',
      'Ведёт заявки в CRM и показывает, кто ещё ждёт ответа',
      'Делает рилсы об объектах с твоим лицом и голосом',
      'Пишет посты об объектах и публикует их по плану',
    ],
    cover: 'Двойник брокера',
    beats: [
      'Отвечает клиентам',
      'Ведёт заявки',
      'Снимает виллы',
      'Пишет посты',
    ],
    gift: 'Презентация объекта',
    sellHint:
      'Продажа и аренда вилл и квартир, районы, которые знаешь лучше всего',
  },
  goodtime: {
    title: 'Цифровой двойник организатора мероприятий',
    lead: 'Отвечает гостям твоим голосом, пока ты готовишь событие.',
    lines: [
      'Отвечает гостям о дате, месте и цене, помнит разговор',
      'Ведёт заявки гостей в CRM и показывает, кто ещё ждёт ответа',
      'Делает рилсы-анонсы с твоим лицом и голосом',
      'Пишет анонсы и публикует их по плану',
    ],
    cover: 'Двойник организатора',
    beats: ['Отвечает гостям', 'Ведёт заявки', 'Снимает анонсы', 'Пишет посты'],
    gift: 'Презентация мероприятия',
    sellHint: 'Вечеринки, конференции, свадьбы: что организуешь и для кого',
  },
}

const at = (id: DoorId) => (SPEC.DOOR_IDS as readonly string[]).indexOf(id)

/** The door of this name, or null when the table has no such row. */
export function doorId(raw: unknown): DoorId | null {
  const id = String(raw ?? '').toLowerCase()
  return (SPEC.DOOR_IDS as readonly string[]).includes(id)
    ? (id as DoorId)
    : null
}

/** `in_givel`, as a bot's button carries it. */
export function doorOfStart(param: unknown): DoorId | null {
  const s = String(param ?? '')
  return s.startsWith(SPEC.DOOR_START_PREFIX)
    ? doorId(s.slice(SPEC.DOOR_START_PREFIX.length))
    : null
}

/** The start parameter that brings a person in through this door. */
export const doorStart = (id: DoorId): string =>
  `${SPEC.DOOR_START_PREFIX}${id}`
export const doorPath = (id: DoorId): string => `${SPEC.DOOR_PATH}${id}`

export function doorOf(id: DoorId): Door {
  const i = at(id)
  const ru = RU[id]
  const first = i * SPEC.LINES_PER_DOOR
  return {
    id,
    name: SPEC.DOOR_NAMES[i],
    icon: SPEC.DOOR_ICONS[i],
    title: { en: SPEC.TITLES[i], ru: ru.title },
    lead: { en: SPEC.LEADS[i], ru: ru.lead },
    lines: ru.lines.map((line, k) => ({ en: SPEC.LINES[first + k], ru: line })),
    cover: { en: SPEC.COVERS[i], ru: ru.cover },
    beats: ru.beats.map((text, k) => ({
      text: { en: SPEC.BEATS[first + k], ru: text },
      icon: SPEC.BEAT_ICONS[first + k],
    })),
    gift: { en: SPEC.GIFTS[i], ru: ru.gift },
    sellHint: { en: SPEC.SELL_HINTS[i], ru: ru.sellHint },
  }
}
