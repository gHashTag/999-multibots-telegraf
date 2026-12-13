import { useEffect } from 'react'
import { Header } from '@/components/Header'
import { AgentCommandSection } from '@/components/Agents/AgentCommandSection'
import { markWelcomed } from '@/lib/welcomeMemory'
import './Welcome.css'

/**
 * THE FIRST SCREEN, REDUCED TO THE AGENT TEAM.
 *
 * No catalogue, prices, gift or links: only the two roster logos. The
 * package and order code stays in AGENT_PACKAGES / the bot behind
 * SHOW_PACKAGES=false for when it returns.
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
    </div>
  )
}

export default WelcomePage
