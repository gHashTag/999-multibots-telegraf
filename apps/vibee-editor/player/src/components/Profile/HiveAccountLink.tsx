import { Link } from 'react-router-dom'
import { KeyRound, ArrowRight, IdCard } from 'lucide-react'
import { isAdmin } from '@/config/admin'
import { PASSPORT_DOOR } from '@/config/serverDoors'
import { useLanguage } from '@/hooks/useLanguage'
import { passportCopy } from '@/components/Passport/copy'
import '@/pages/HiveAccount.css'

/**
 * Contribution controls and the digital passport remain available before the
 * profile's club onboarding. The passport's door is closed twice over: the
 * server keeps it shut (DIGITAL_PASSPORT) and the server build that answers
 * `/api/passport` is not shipped yet, so PASSPORT_DOOR hides the link until
 * it is. See src/config/serverDoors.ts.
 */
export function HiveAccountLink({ isOwn }: { isOwn: boolean }) {
  const { t, lang } = useLanguage()
  if (!isOwn) return null
  return (
    <>
      <Link className="hive-account-entry" to="/game/account">
        <KeyRound size={20} aria-hidden="true" />
        <span>{t('hiveAccount.title')}</span>
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
      {isAdmin() && PASSPORT_DOOR && (
        <Link className="hive-account-entry" to="/passport">
          <IdCard size={20} aria-hidden="true" />
          <span>{passportCopy(lang).page}</span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      )}
    </>
  )
}
