import { useLanguage } from '@/hooks/useLanguage'
import { useAtomValue } from 'jotai'
import { KeyRound, ArrowRight } from 'lucide-react'
import { KitCard, KitLink } from '../Kit/controls'
import { userAtom } from '@/atoms'

/** A door to one's own model-provider keys, placed on the profile next to
 * the other own-profile cards. On a stranger's page it renders nothing --
 * someone else's keys are not ours to look at. */
export interface KeysCardProps {
  isOwn: boolean
}

export function KeysCard({ isOwn }: KeysCardProps) {
  const { t } = useLanguage()
  const user = useAtomValue(userAtom)
  if (!isOwn || !user) return null
  return (
    <KitCard as="section" className="profile-topup" data-testid="profile-keys">
      <div className="profile-topup__head">
        <KeyRound size={18} aria-hidden="true" />
        <h3 className="profile-topup__title">{t('profile.keys.title')}</h3>
      </div>
      <p className="profile-topup__note">{t('profile.keys.note')}</p>
      <KitLink own className="profile-topup__pack" to="/game/account">
        {t('profile.keys.open')}
        <ArrowRight size={16} aria-hidden="true" />
      </KitLink>
    </KitCard>
  )
}
