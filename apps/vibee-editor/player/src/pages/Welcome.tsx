import { useEffect } from 'react'
import { Header } from '@/components/Header'
import { AgentCommandSection } from '@/components/Agents/AgentCommandSection'
import { Onboarding } from '@/components/Onboarding/Onboarding'
import { markWelcomed } from '@/lib/welcomeMemory'
import './Welcome.css'

/**
 * THE FIRST SCREEN, REDUCED TO THE AGENT TEAM.
 *
 * No catalogue, prices, gift or links: only the two roster logos. The
 * package and order code stays in AGENT_PACKAGES / the bot behind
 * SHOW_PACKAGES=false for when it returns.
 *
 * THE FIRST-RUN ROAD IS BACK ON THIS TAB (owner, 2026-12-13: "where is the
 * onboarding screen, we had several steps"). The five-step road
 * (welcome → create → discover → share → community) lived in
 * components/Onboarding since the monorepo move and was mounted nowhere —
 * no branch of this repo ever imported it, so it rendered for nobody.
 * It returns here, on the first screen, the way its own comments describe:
 * a full-screen pass with dots, back/next and skip, shown once behind its
 * own atom (vibee-onboarding-completed), no server, no prices, no gates —
 * the roster stays underneath, so a skip or a finish leaves the person on
 * the team screen either way.
 */
export function WelcomePage() {
  useEffect(() => {
    markWelcomed()
  }, [])

  return (
    <div className="welcome-page">
      <Header />
      <main className="welcome-main" id="main-content">
        <AgentCommandSection />
      </main>
      <Onboarding />
    </div>
  )
}

export default WelcomePage
