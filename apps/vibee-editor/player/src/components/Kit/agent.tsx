/**
 * THE AGENT COMPONENTS OF THE KIT, as t27.ai/uikit shows them (story
 * all-agent). They are carried from there, vendor/t27-kit; a chat places them
 * and draws none of its own (owner, 2026-12-27: "one chat everywhere, made of
 * all these components").
 */
import { ensureAgentKitCss } from '@/vendor/t27-kit/kitAgent'

ensureAgentKitCss()

export {
  AgShimmer,
  AgStateDot,
  AgStatusLine,
  AgSubagentCard,
  AgToolCallRow,
  type AgState,
} from '@/vendor/t27-kit/kitAgent'
