import {
  Atom,
  Briefcase,
  Braces,
  Cpu,
  FlaskConical,
  Music,
  Search,
  Sparkles,
  Waves,
  type LucideIcon,
} from 'lucide-react'

/*
 * The catalogue marks each agent with one character (agent-marketplace.ts),
 * and the bot prints that character in its messages. On a screen the UI Kit
 * draws a line icon instead. An unknown mark is drawn as it is.
 */
const ICONS: Record<string, LucideIcon> = {
  '✦': Sparkles,
  '⚒': Briefcase,
  G: Search,
  '♪': Music,
  '⚗': FlaskConical,
  '▦': Cpu,
  '⎍': Waves,
  '⌘': Braces,
  '⌬': Atom,
}

export function AgentIcon({
  mark,
  size = 20,
}: {
  mark: string
  size?: number
}) {
  const Icon = ICONS[mark]
  return Icon ? (
    <Icon size={size} strokeWidth={1.5} data-mark={mark} />
  ) : (
    <>{mark}</>
  )
}
