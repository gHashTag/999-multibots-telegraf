import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAtomValue, useSetAtom } from 'jotai'
import { UserX, Lock } from 'lucide-react'
import {
  viewedProfileAtom,
  profileLoadingAtom,
  profileErrorAtom,
  loadProfileAtom,
} from '@/atoms'
import { useLanguage } from '@/hooks/useLanguage'
import { Header } from '@/components/Header'
import {
  ProfileHeader,
  ProfileTabs,
  ProfileEdit,
  BotsCard,
  CrmCard,
  StoryCard,
  TriWalletCard,
  TriClaimCard,
} from '@/components/Profile'
import { loadPassport } from '@/lib/passport'
import { HiveAccountLink } from '@/components/Profile/HiveAccountLink'
import { SoulCard } from '@/components/Profile/SoulCard'
import { useIsOwnProfile } from '@/components/Profile/useIsOwnProfile'
import { WelcomeOnboarding } from '@/components/Profile/WelcomeOnboarding'
import { AdminScreenBadge } from '@/components/Profile/AdminScreenBadge'
import type { WelcomeStep } from '@/components/Profile/welcomeSteps'
import { shouldAskClubPrice } from '@/components/Profile/profileGate'
import { screenVerdict } from '@/components/Profile/screenVerdict'
import { isAdmin } from '@/config/admin'
import { WELCOME_ADMIN_TOOLS } from '@/config/serverDoors'
import {
  agentTelegramConnectedAtom,
  loadAgentTelegramStatusAtom,
} from '@/atoms/agentTelegram'
import { clubErrorAtom, clubStatusAtom, loadClubStatusAtom } from '@/atoms/club'
import { reportRoad } from '@/lib/road'
import { cloneReadyAtom, loadCloneStatusAtom } from '@/atoms/clone'
import { useTokenTopUp } from '@/hooks/useTokenTopUp'
import { TokenTopUpCard } from '@/components/Profile/TokenTopUpCard'
import { CloneNetworksCard } from '@/components/Profile/CloneNetworksCard'
import { MetaConnectCard } from '@/components/Profile/MetaConnectCard'
import { loadSoulAtom, soulAtom, soulLoadedAtom } from '@/atoms/soul'
import '@/components/Profile/Profile.css'

export function ProfilePage() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const { username } = useParams<{ username: string }>()

  const profile = useAtomValue(viewedProfileAtom)
  const своя = useIsOwnProfile()
  const isOwn = своя // cyrillic-ok: the existing identifier of this file
  const loading = useAtomValue(profileLoadingAtom)
  const error = useAtomValue(profileErrorAtom)
  const loadProfile = useSetAtom(loadProfileAtom)
  const [showEdit, setShowEdit] = useState(false)
  const connected = useAtomValue(agentTelegramConnectedAtom)
  const loadConnected = useSetAtom(loadAgentTelegramStatusAtom)
  const club = useAtomValue(clubStatusAtom)
  const clubError = useAtomValue(clubErrorAtom)
  const loadClub = useSetAtom(loadClubStatusAtom)
  const soul = useAtomValue(soulAtom)
  const soulLoaded = useAtomValue(soulLoadedAtom)
  const loadSoul = useSetAtom(loadSoulAtom)
  const cloneReady = useAtomValue(cloneReadyAtom)
  /*
   * THE SAME TOP-UP THE CHAT USES, not a second one. The profile is where a
   * person looks at their balance, and until now it was the one screen that
   * showed the number and offered no way to change it.
   */
  const topUp = useTokenTopUp()
  const loadClone = useSetAtom(loadCloneStatusAtom)
  // The welcome road has no "later" (owner, 2026-09-09, evening): the
  // profile opens only when club, Telegram and SOUL are all in place and the
  // person pressed the last button. Until then every visit lands on the road.
  const [onRoad, setOnRoad] = useState(false)
  /*
   * A step an admin opened on purpose from the badge. A free pass makes the
   * club active, so the road skips the paywall and the till is unreachable
   * for the one person who needs to test it (owner, 2026-09-22). This is the
   * override, and it is the only thing that reads it.
   */
  const [forcedStep, setForcedStep] = useState<WelcomeStep | null>(null)
  /*
   * AN ADMIN WHO PASSED STEPS STILL GETS THE PROFILE. The facts did not change
   * (nothing was paid or connected), so the gate would put the road straight
   * back. Kept for this visit only; the server's list or the launch user says
   * who is an admin.
   */
  const viewerIsAdmin = club?.admin === true || isAdmin()
  const [roadClosed, setRoadClosed] = useState(false)
  /*
   * A PERSON WITH AN ACTIVE PASSPORT IS NOT AT STEP ONE OF EIGHT. The road
   * asks about the club and the session of Telegram; the soul, the voice and
   * the face are already given, and the profile hid them behind its first
   * screen every time (owner, 2026-12-27: "I never saw it work").
   */
  useEffect(() => {
    if (!isOwn) return
    let live = true
    loadPassport().then(
      d => live && d.passport.status === 'active' && setRoadClosed(true),
      () => undefined
    )
    return () => {
      live = false
    }
  }, [isOwn])
  const finishWelcome = () => {
    setOnRoad(false)
    setForcedStep(null)
    if (viewerIsAdmin) setRoadClosed(true)
  }

  useEffect(() => {
    if (username) {
      loadProfile(username)
    }
  }, [username, loadProfile])

  /*
   * CONNECT FIRST, THEN THE PROFILE.
   *
   * Owner, 2026-09-09: "the profile must not show until the person signed in
   * by phone — a mandatory step, otherwise the agent does not work". The status
   * is asked once per session, only for your own profile; ConnectTelegram
   * flips the same atom when the person finishes or disconnects. Which screen
   * that yields is decided in profileGate.ts, with its reasons.
   */
  useEffect(() => {
    if (isOwn && connected === null) void loadConnected()
  }, [isOwn, connected, loadConnected])

  /*
   * THE WELCOME ROAD NEEDS TWO MORE FACTS (owner, 2026-09-09: value -> club ->
   * Telegram -> SOUL). Club status is asked once per session for the own
   * profile; the SOUL only once the club and the phone are in place, because
   * soul_get is an agent tool call and the road does not need it earlier.
   * A failed club request counts as "no club" so a network error shows the
   * paywall (which can retry) instead of a skeleton forever.
   */
  // The price is asked BEFORE the phone step: the club step comes two steps
  // earlier on the road than connect (see shouldAskClubPrice for the 12:31
  // screenshot this gate used to produce).
  useEffect(() => {
    if (shouldAskClubPrice({ own: isOwn, club, clubError })) void loadClub()
  }, [isOwn, club, clubError, loadClub])
  useEffect(() => {
    if (isOwn && connected === true && club?.active && !soulLoaded)
      void loadSoul()
  }, [isOwn, connected, club, soulLoaded, loadSoul])
  /*
   * AND ONE MORE: DOES THIS PERSON ALREADY HAVE A VOICE.
   *
   * Asked last and only once, on the same terms as the SOUL: the voice step is
   * the final one on the road, and a person who never got past the paywall does
   * not need the question answered. Unanswered stays `undefined`, which the
   * road reads as "do not ask" -- never as "no voice".
   */
  useEffect(() => {
    if (
      isOwn &&
      connected === true &&
      club?.active &&
      cloneReady.voice === undefined
    )
      void loadClone()
  }, [isOwn, connected, club, cloneReady.voice, loadClone])

  const clubActive: boolean | null =
    club !== null ? club.active : clubError ? false : null
  const soulExists: boolean | null = soulLoaded ? !!soul?.trim() : null

  /*
   * The line over the tab bar (RoadNudge) sends a person back to the step they
   * left. The voice and the photo do not close the profile, so the gate would
   * not open them by itself; every earlier step it does.
   */
  const inside = isOwn && connected === true && clubActive === true
  const askedStep = new URLSearchParams(window.location.search).get('road')
  const [askedOnce, setAskedOnce] = useState(false)
  // Derived state set during render, as the road itself is below.
  if (
    inside &&
    !askedOnce &&
    (askedStep === 'voice' || askedStep === 'photo') &&
    cloneReady[askedStep] === false
  ) {
    setAskedOnce(true)
    setForcedStep(askedStep)
    setOnRoad(true)
  }
  // Everything is in place, however it got there: the road is over.
  const complete =
    inside && soulExists === true && cloneReady.voice && cloneReady.photo
  useEffect(() => {
    if (complete) reportRoad('done', 'seen')
  }, [complete])

  /*
   * ONE set of facts, asked ONCE. `screenVerdict` calls `profileScreen`
   * itself and adds the account of WHICH fact decided, so the badge can
   * never disagree with the screen it is explaining.
   */
  const verdictInput = {
    loading,
    own: isOwn,
    connected,
    club: clubActive,
    paid: club?.paid,
    granted: club?.granted ?? null,
    soul: soulExists,
    voice: cloneReady.voice,
    onRoad,
    devBypass:
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).has('свой'),
  }
  const verdict = screenVerdict(verdictInput)
  const screen = forcedStep
    ? 'welcome'
    : roadClosed && verdict.screen === 'welcome'
      ? 'profile'
      : verdict.screen
  const badge = (
    <AdminScreenBadge
      facts={verdictInput}
      // The admin's welcome controls ride on the welcome road, whose saving
      // routes live on the render server. The mini app ships ahead of that
      // build, so the buttons are not passed at all while it is missing:
      // AdminScreenBadge draws none. src/config/serverDoors.ts
      onOpenWelcome={
        WELCOME_ADMIN_TOOLS ? () => navigate('/welcome') : undefined
      }
      onOpenRoad={
        WELCOME_ADMIN_TOOLS
          ? () => {
              setForcedStep('value')
              setOnRoad(true)
            }
          : undefined
      }
      onOpenPayment={() => {
        setForcedStep('club')
        setOnRoad(true)
      }}
    />
  )

  // Derived state set during render (the React-sanctioned shape): once the
  // road is on screen it stays there until finishWelcome, whatever the facts do.
  if (screen === 'welcome' && !onRoad) setOnRoad(true)

  if (screen === 'skeleton') {
    return (
      <>
        <Header />
        <HiveAccountLink isOwn={isOwn} />
        <div className="profile-page kit-sky">
          <div className="profile-page__container">
            {/* Skeleton Cover */}
            <div
              className="skeleton"
              style={{ height: 200, borderRadius: '1rem 1rem 0 0' }}
            />

            {/* Skeleton Header */}
            <div className="profile-header" style={{ marginTop: -60 }}>
              <div className="profile-header__top">
                <div
                  className="skeleton skeleton-avatar"
                  style={{ width: 130, height: 130 }}
                />
                <div className="profile-header__info" style={{ flex: 1 }}>
                  <div
                    className="skeleton skeleton-text skeleton-text--lg"
                    style={{ marginBottom: 8 }}
                  />
                  <div
                    className="skeleton skeleton-text skeleton-text--sm"
                    style={{ marginBottom: 16 }}
                  />
                  <div className="skeleton skeleton-text skeleton-text--md" />
                </div>
              </div>

              {/* Skeleton Stats */}
              <div className="profile-stats">
                {[1, 2, 3, 4, 5].map(i => (
                  <div
                    key={i}
                    className="skeleton"
                    style={{ height: 80, borderRadius: 12 }}
                  />
                ))}
              </div>
            </div>

            {/* Skeleton Tabs */}
            <div className="profile-tabs" style={{ marginTop: 24 }}>
              <div className="profile-tabs__header">
                {[1, 2, 3].map(i => (
                  <div
                    key={i}
                    className="skeleton"
                    style={{ flex: 1, height: 48 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </>
    )
  }

  /*
   * NOT FOUND AND NOT FOR YOU ARE DIFFERENT ANSWERS.
   *
   * Owner, 2026-09-23: profiles are for club members, by payment. The server
   * answers 403 `club_only`, and this screen is the reason it is worth
   * distinguishing: "user not found" would send a person to look for a typo
   * in a name that is perfectly correct, and support would hear about a
   * broken link instead of the club hearing about a new member.
   */
  if (error === 'club_only') {
    return (
      <>
        <Header />
        <HiveAccountLink isOwn={isOwn} />
        <div className="profile-page kit-sky">
          <div className="profile-page__container">
            <div className="profile-page__error profile-page__club">
              <Lock size={64} />
              <h2>{t('profile.club_only')}</h2>
              <p>{t('profile.club_only_desc')}</p>
              <Link to="/profile" className="profile-page__error-home">
                {t('profile.club_only_cta')}
              </Link>
            </div>
          </div>
        </div>
      </>
    )
  }

  if (error || !profile) {
    return (
      <>
        <Header />
        <HiveAccountLink isOwn={isOwn} />
        <div className="profile-page kit-sky">
          <div className="profile-page__container">
            <div className="profile-page__error">
              <UserX size={64} />
              <h2>{t('profile.not_found')}</h2>
              <p>{error || t('profile.not_found_desc')}</p>
              <Link to="/" className="profile-page__error-home">
                {t('common.go_home')}
              </Link>
            </div>
          </div>
        </div>
      </>
    )
  }

  if (screen === 'welcome') {
    return (
      <>
        <Header />
        {/* The road is the whole screen: the doors and the admin line come after it. */}
        <div className="profile-page profile-page--road kit-sky">
          <div className="profile-page__container">
            <WelcomeOnboarding
              facts={{
                club: clubActive === true,
                connected: connected === true,
                soul: soulExists === true,
                voice: cloneReady.voice,
                photo: cloneReady.photo,
              }}
              startAt={forcedStep ?? undefined}
              admin={viewerIsAdmin && WELCOME_ADMIN_TOOLS}
              onDone={finishWelcome}
            />
            {badge}
          </div>
          <HiveAccountLink isOwn={isOwn} />
        </div>
      </>
    )
  }

  return (
    <>
      <Header />
      <HiveAccountLink isOwn={isOwn} />
      <div className="profile-page kit-sky">
        <div className="profile-page__container">
          {badge}
          {/*
            ФЛАГ РАЗРАБОТЧИКА ОБЪЯВЛЯЕТ СЕБЯ.

            `?свой=1` принудительно включает режим «это мой профиль», чтобы
            разделы владельца можно было ПОСМОТРЕТЬ без подписи Telegram.
            Молчащий флаг стоил владельцу времени: он увидел у себя кнопки
            правки и решил, что их видят все. Кнопки и правда только у
            хозяина — хозяином его сделал мой флаг.
            
            Полоса видна только в сборке разработчика: в рабочей ветки нет.
          */}
          {import.meta.env.DEV &&
            new URLSearchParams(location.search).has('свой') && (
              <div className="profile-devflag">
                Режим разработчика: профиль показан как СВОЙ (
                <code>?свой=1</code>). Уберите метку из адреса — увидите
                гостевой вид.
              </div>
            )}
          <ProfileHeader onEditClick={() => setShowEdit(true)} />
          {/*
            SOUL СРАЗУ ПОД ШАПКОЙ, ДО ВКЛАДОК.

            Он был седьмой вкладкой и только у себя. Но SOUL.md — это то, по
            чему людей находят: по нему знакомятся люди и агенты a2a.
            Спрятанный на седьмой вкладке открытый файл почти не отличается
            от закрытого.
          */}
          {profile?.username && (
            <SoulCard
              username={profile.username}
              isOwn={своя}
              onEdit={() => setShowEdit(true)}
            />
          )}
          {/*
            A WAY TO PAY ON THE SCREEN THAT SHOWS THE BALANCE.

            Own profile only: somebody else's balance is not ours to top up,
            and the buttons would mint an invoice against the viewer anyway.
          */}
          {isOwn && (
            <TokenTopUpCard
              tokens={topUp.tokens}
              note={topUp.note}
              buy={p => void topUp.buy(p)}
            />
          )}
          {/*
            THE CRM CONSOLE HAD NO DOOR. Measured 2026-09-20: the only link
            into /crm anywhere in the player was a breadcrumb INSIDE the CRM.
            See CrmCard for why a card here rather than a seventh tab.
          */}
          <CrmCard isOwn={isOwn} />
          {/*
            THE STORY PAGE HAD NO DOOR EITHER (2026-09-29): /story answered
            only to the bot's deep link. Same place, same rule as the CRM
            card above -- the viewer's own profile only.
          */}
          <StoryCard isOwn={isOwn} />
          {/*
            IS MY BOT ALIVE -- ON THE SCREEN, NOT ONLY IN AN ALARM.

            A client's bot was down for nineteen days and she heard it from
            her own clients. The watchman now tells an owner when that starts;
            this card is the same answer on demand. It renders nothing for
            somebody who owns no bot, which is most people.
          */}
          <BotsCard isOwn={isOwn} />
          {/*
            THE CLONE'S NETWORKS (#2963): where the person's own browser is
            signed in. Nothing drawn until the server answered.
          */}
          <CloneNetworksCard isOwn={isOwn} accounts={cloneReady.accounts} />
          {/*
            THE META API CONNECTOR (meta-connect.t27): the owner's own door to
            Threads, Instagram and a Facebook Page. Draws nothing for anyone
            the server does not answer as the owner.
          */}
          <MetaConnectCard isOwn={isOwn} />
          {/*
            THE TRI PAYOUT WALLET (render src/tri-wallet.ts): where TRI would
            be paid, proved by the wallet's signature. Own profile only.
          */}
          <TriWalletCard isOwn={isOwn} />
          {/*
            TRI FOR ACCEPTED SPECS (render src/tri-claim.ts): link GitHub,
            then Withdraw -- a mint the person's own wallet sends. Testnet.
          */}
          <TriClaimCard isOwn={isOwn} />
          <ProfileTabs />

          <ProfileEdit isOpen={showEdit} onClose={() => setShowEdit(false)} />
        </div>
      </div>
    </>
  )
}

export default ProfilePage
