import { snowsOn } from '../../../../packages/vibee-atoms/src/chat-studio'

/** Snow behind a page, in its season only. */
export function KitSnow() {
  return snowsOn(new Date()) ? (
    <div className="kit-snow" aria-hidden="true" data-testid="kit-snow" />
  ) : null
}
