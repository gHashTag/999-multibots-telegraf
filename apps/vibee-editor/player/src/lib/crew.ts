import type { CrewId } from '../../../packages/vibee-atoms/src/chat-studio'

/**
 * WHO ANSWERS FROM THE APP. TRI is this app's own agent. Hermes and DSH live on
 * the server without a door for the app yet, and a picker that sent a line into
 * silence would be a lie, so they are shown asleep until the server opens one.
 */
export const CREW_AWAKE: Record<CrewId, boolean> = {
  tri: true,
  hermes: false,
  dsh: false,
}
