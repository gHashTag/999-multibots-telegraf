import '@/index.css'
import '@/styles/design-system.css'
import '@/styles/telegram.css'
import '@/styles/board-shell.css'
import '@/components/Kit/kit.css'
import '@/components/Kit/controls.css'
import '@/App.css'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Provider, useSetAtom, useAtomValue } from 'jotai'
import { useEffect } from 'react'
import Invite from '@/pages/Invite'
import Passport from '@/pages/Passport'
import PublicPassport from '@/pages/PublicPassport'
import Mcp from '@/pages/AgentHarness'
import Welcome from '@/pages/Welcome'
import { TelegramTabBar } from '@/components/Navigation/TelegramTabBar'
import Script from '@/pages/Script'
import Generate from '@/pages/Generate'
import FeedP from '@/pages/Feed'
import ChatP from '@/pages/Chat'
import BrowserP from '@/pages/Browser'
import Agents from '@/pages/Agents'
import ProfileP from '@/pages/Profile'
import Blog from '@/pages/Blog'
import RoadMap from '@/pages/RoadMap'
import { Header } from '@/components/Header'
import { RoadNudge } from '@/components/Navigation/RoadNudge'
import { WelcomeOnboarding } from '@/components/Profile/WelcomeOnboarding'
import { LoginModal } from '@/components/Auth/LoginModal'
import { ProfileNeedsSignIn } from '@/App'
import { openLoginAtom, userAtom } from '@/atoms/user'
import { languageAtom } from '@/atoms/language'
const q = new URLSearchParams(location.search)
function Boot({ children }: any) {
  const lang = useSetAtom(languageAtom),
    user = useSetAtom(userAtom),
    login = useSetAtom(openLoginAtom)
  useEffect(() => {
    lang((q.get('lang') || 'ru') as any)
    if (q.get('user'))
      user({ id: 111, first_name: 'Dmitrii', username: 'playra' } as any)
    if (q.get('login')) (login as any)()
  }, [])
  return children
}
const road = (s: any) => (
  <>
    <Header />
    <div className="profile-page profile-page--road kit-sky">
      <div className="profile-page__container">
        <WelcomeOnboarding
          facts={
            { club: false, connected: false, soul: false, voice: false } as any
          }
          startAt={s}
          admin
          onDone={() => {}}
        />
      </div>
    </div>
  </>
)
createRoot(document.getElementById('root')!).render(
  <Provider>
    <Boot>
      <BrowserRouter>
        <Routes>
          <Route path="/invite" element={<Invite />} />
          <Route path="/passport" element={<Passport />} />
          <Route path="/passport/p/:token" element={<PublicPassport />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/welcome/:door" element={<Welcome />} />
          <Route path="/profile" element={<ProfileNeedsSignIn />} />
          <Route path="/road" element={road(q.get('s'))} />
          <Route path="/agents/connect" element={<Mcp />} />
          <Route path="/generate/script" element={<Script />} />
          <Route path="/generate/:tab" element={<Generate />} />
          <Route path="/feed" element={<FeedP />} />
          <Route path="/chat" element={<ChatP />} />
          <Route path="/browser" element={<BrowserP />} />
          <Route path="/agents" element={<Agents />} />
          <Route path="/p/:username" element={<ProfileP />} />
          <Route path="*" element={<i />} />
          <Route path="/welcome/map" element={<RoadMap />} />
        </Routes>
        {q.get('bar') && (
          <>
            <RoadNudge />
            <TelegramTabBar />
          </>
        )}
        <LoginModal />
      </BrowserRouter>
    </Boot>
  </Provider>
)
import { passportPng } from '@/lib/passportImage'
;(window as any).png = async () => {
  const b = await passportPng({
    title: 'Цифровой паспорт',
    name: 'Дмитрий Васильев',
    username: 'playra',
    number: 'T27-B2Q3-1HC8',
    issuedAt: '2026-12-26T05:00:00Z',
    rows: [
      ['Номер', 'T27-B2Q3-1HC8'],
      ['Выдан', '26 декабря 2026 г.'],
      ['Статус', 'Активен'],
    ],
    photo: null,
    link: 'https://app.t27.ai/passport/p/tok',
  })
  return await new Promise(r => {
    const f = new FileReader()
    f.onload = () => r(f.result)
    f.readAsDataURL(b)
  })
}
