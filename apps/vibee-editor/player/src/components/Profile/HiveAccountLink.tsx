import { Link } from 'react-router-dom'
import { KeyRound, ArrowRight, IdCard } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { passportCopy } from '@/components/Passport/copy'
import '@/pages/HiveAccount.css'

/**
 * Contribution controls and the digital passport remain available before the
 * profile's club onboarding.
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
      <Link className="hive-account-entry" to="/passport">
        <IdCard size={20} aria-hidden="true" />
        <span>{passportCopy(lang).page}</span>
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </>
  )
}
