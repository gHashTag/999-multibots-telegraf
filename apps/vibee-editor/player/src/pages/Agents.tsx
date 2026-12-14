import { Header } from '@/components/Header'
import { AgentCommandSection } from '@/components/Agents/AgentCommandSection'
import './Agents.css'

/**
 * THE AGENT PAGE, REDUCED TO THE THREE LOGO CIRCLES.
 *
 * No header, catalogue, harness section or economy card: the public page is
 * the roster only. The package and order code stays behind SHOW_PACKAGES.
 */
export function AgentsPage() {
  return (
    <div className="agents-page">
      <Header />
      <main className="agents-main" id="main-content">
        <AgentCommandSection />
      </main>
    </div>
  )
}

export default AgentsPage
