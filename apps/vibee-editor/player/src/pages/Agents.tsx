import { Header } from '@/components/Header'
import { AgentCommandSection } from '@/components/Agents/AgentCommandSection'
import './Agents.css'

/**
 * THE AGENT MARKET, REDUCED TO THE TWO REAL AGENTS.
 *
 * The old /agents page rendered the paid catalogue and the harness/economy
 * sections. The public demo page shows the registry roster only; the package
 * code and order paths remain in AGENT_PACKAGES / the bot behind SHOW_PACKAGES.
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
