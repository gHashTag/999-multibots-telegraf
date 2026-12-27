import type { Lang } from '@/lib/studio'

export interface VoiceCopy {
  voice: string
  noSample: string
  consent: string
  agree: string
  no: string
  speaking: string
  save: string
  again: string
  away: string
  errors: Record<string, string>
}
const RU: VoiceCopy = {
  voice: 'Озвучить моим голосом', // cyrillic-ok
  noSample: 'Записать образец голоса в паспорт', // cyrillic-ok
  consent:
    'Согласен, чтобы мой голос из паспорта синтезировали поверх моих видео. Голос создаёт наша модель на нашем сервере. Согласие с датой появится в паспорте, отозвать его можно там же в любой момент.', // cyrillic-ok
  agree: 'Согласен, озвучить', // cyrillic-ok
  no: 'Не сейчас', // cyrillic-ok
  speaking:
    'Озвучиваю твоим голосом. Это около десяти минут, чат можно закрыть: видео появится здесь.', // cyrillic-ok
  save: 'Сохранить с голосом', // cyrillic-ok
  again: 'Озвучить заново', // cyrillic-ok
  away: 'Озвучка не отвечает. Проверить ещё раз', // cyrillic-ok
  errors: {
    busy: 'Уже озвучиваю другое видео. Попробуй, когда оно будет готово.', // cyrillic-ok
    day_limit: 'На сегодня озвучек достаточно, продолжим завтра.', // cyrillic-ok
    upload:
      'Сервер не принял видео, поэтому голос не добавить. Обычно это значит, что на нём кончилось место.', // cyrillic-ok
    no_sample: 'В паспорте нет образца голоса.', // cyrillic-ok
    consent_required: 'Согласие на голос отозвано, поэтому не озвучиваю.', // cyrillic-ok
    restarted: 'Сервер перезапустился посреди работы. Запусти ещё раз.', // cyrillic-ok
    other: 'Не получилось озвучить. Попробуй ещё раз.', // cyrillic-ok
  },
}
const EN: VoiceCopy = {
  voice: 'Speak it in my voice',
  noSample: 'Record a voice sample in the passport',
  consent:
    'I agree that my voice from the passport is synthesised over my films. It is made by our own model on our own server. The consent stands in the passport with its date and can be withdrawn there at any time.',
  agree: 'I agree, speak it',
  no: 'Not now',
  speaking:
    'Speaking in your voice. It takes about ten minutes, you may close the chat: the film will appear here.',
  save: 'Save with the voice',
  again: 'Speak it again',
  away: 'The voice does not answer. Try again',
  errors: {
    busy: 'Another film is being spoken. Try when it is ready.',
    day_limit: 'Enough for today, we go on tomorrow.',
    upload:
      'The server did not take the film, so there is nothing to speak over. Usually its disk is full.',
    no_sample: 'There is no voice sample in the passport.',
    consent_required:
      'The consent to speak was withdrawn, so nothing is spoken.',
    restarted: 'The server restarted in the middle. Start again.',
    other: 'It could not be spoken. Try again.',
  },
}
export const voiceCopy = (lang: Lang): VoiceCopy => (lang === 'ru' ? RU : EN)
