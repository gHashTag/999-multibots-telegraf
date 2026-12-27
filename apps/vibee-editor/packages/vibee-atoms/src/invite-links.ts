/** The thin host of invite-links.t27: the code inside a link, a start parameter or an address. */
import * as SPEC from './spec/invite-links.gen'

const CODE = new RegExp(`^[${SPEC.CODE_FROM}]{${SPEC.CODE_LEN}}$`)
export const inviteCode = (raw: unknown): string | null => {
  const s = String(raw ?? '')
  return CODE.test(s) ? s : null
}
export const codeOfStart = (param: unknown): string | null => {
  const s = String(param ?? '')
  return s.startsWith(SPEC.START_PREFIX)
    ? inviteCode(s.slice(SPEC.START_PREFIX.length))
    : null
}
export const inviteLink = (code: string): string => `${SPEC.LINK}${code}`
export const inviteStart = (code: string): string =>
  `${SPEC.START_PREFIX}${code}`

export {
  CODE_FROM,
  CODE_LEN,
  DUST,
  KEEP_DAYS,
  LAST_SHOWN,
  NEW_WITHIN_H,
  QR_ALONE,
  QR_SIDE,
  REWARD_PC,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
} from './spec/invite-links.gen'
