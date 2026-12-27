import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound, ArrowRight, IdCard, QrCode } from 'lucide-react'
import { PASSPORT_DOOR } from '@/config/serverDoors'
import { useLanguage } from '@/hooks/useLanguage'
import { loadPassport } from '@/lib/passport'
import { inviteCopy } from '@/components/Invite/copy'
import { passportCopy } from '@/components/Passport/copy'
import '@/pages/HiveAccount.css'

/**
 * Contribution controls and the digital passport remain available before the
 * profile's club onboarding. The passport's door shows to whom the
 * server opens it (DIGITAL_PASSPORT): the page guessed "admin" by itself before
 * it knew who was here, and the owner never saw the door (2026-12-27).
 */
export function HiveAccountLink({ isOwn }: { isOwn: boolean }) {
  const { t, lang } = useLanguage()
  const [passport, setPassport] = useState(false)
  useEffect(() => {
    if (!isOwn || !PASSPORT_DOOR) return
    let live = true
    loadPassport().then(
      () => live && setPassport(true),
      () => undefined // Closed for this person: there is no door to show.
    )
    return () => {
      live = false
    }
  }, [isOwn])
  if (!isOwn) return null
  return (
    <>
      {passport ? (
        <Link className="hive-account-entry" to="/passport">
          <IdCard size={20} aria-hidden="true" />
          <span>{passportCopy(lang).page}</span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      ) : null}
      <Link className="hive-account-entry" to="/game/account">
        <KeyRound size={20} aria-hidden="true" />
        <span>{t('hiveAccount.title')}</span>
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
      <Link className="hive-account-entry" to="/invite">
        <QrCode size={20} aria-hidden="true" />
        <span>{inviteCopy(lang).title}</span>
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </>
  )
}
