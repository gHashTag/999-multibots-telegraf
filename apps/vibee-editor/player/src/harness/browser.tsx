/**
 * THE PERSON'S BROWSER, THE WHOLE PAGE (pages/Browser.tsx), as the app mounts
 * it. The doors (/api/browser/*) and the window (/live/*) are answered by
 * whoever serves this stand: with t27b-browser-agent's person-browser behind
 * /live/ the picture in it is a real page.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../index.css'
import '../styles/design-system.css'
import '../styles/telegram.css'
import '../styles/board-shell.css'
import '../components/Kit/kit.css'
import '../components/Kit/controls.css'
import { JotaiProvider } from '@/atoms/Provider'
import BrowserPage from '@/pages/Browser'

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <JotaiProvider>
      <MemoryRouter initialEntries={['/browser']}>
        <BrowserPage />
      </MemoryRouter>
    </JotaiProvider>
  )
