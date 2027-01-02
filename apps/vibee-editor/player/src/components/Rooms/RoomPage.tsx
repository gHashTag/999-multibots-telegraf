/**
 * THE CHAT OF A TEAM (automation/team-rooms.t27): people with their faces, the
 * agents they call, one talk. It wears the same field and the same bubbles as
 * the person's own chat.
 */
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '@/hooks/useLanguage'
import { Header } from '@/components/Header'
import { KitArea, KitButton, KitCard } from '@/components/Kit/controls'
import { AgStatusLine } from '@/components/Kit/agent'
import { CrewIcon } from '@/components/Kit/CrewOrbit'
import { KitMark } from '@/components/Kit/KitMark'
import { ChatAssets } from '@/components/Chat/ChatAssets'
import { ConversationRail } from '@/components/Chat/ConversationRail'
import { KitPick } from '@/components/Studio/StudioBar'
import { newConversationId } from '@/lib/conversations'
import { byFinger, composing, useGrow } from '@/lib/composer'
import { useRoom, useRooms, type RoomLine } from '@/lib/rooms'
import {
  roomAgent,
  type RoomAgent,
} from '../../../../packages/vibee-atoms/src/team-rooms'
import {
  AGENT as QUEEN_AGENT,
  ROOM as QUEEN,
} from '../../../../packages/vibee-atoms/src/spec/room-queen.gen'
import { MESSAGE_MAX } from '../../../../packages/vibee-atoms/src/spec/team-rooms.gen'
import { AGENT_NAMES, roomCopy } from './copy'
import { Face } from './Face'
import { RoomPeople } from './RoomPeople'
import { QueenChain } from './QueenChain'
import { RoomWorkspace } from './RoomWorkspace'
import '@/components/Studio/Studio.css'
import './Rooms.css'

/** The words of a person, with their links; nothing in them is loaded by itself. */
const plain = (text: string): ReactNode =>
  text.split(/(https?:\/\/[^\s<>"']+)/g).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  )

/** QUEEN wears the mark of the house. */
const markOf = (a: RoomAgent) => (a === QUEEN_AGENT ? 'tri' : a)

export function RoomPage({ id }: { id: string }) {
  const { t, lang } = useLanguage()
  const l = lang === 'ru' ? 'ru' : 'en'
  const c = roomCopy(l)
  const go = useNavigate()
  const { refresh } = useRooms(true)
  const { seen, error, waits, act, say, unsay } = useRoom(id)
  const [rail, setRail] = useState(false)
  const [workspace, setWorkspace] = useState(
    typeof window !== 'undefined' && window.innerWidth > 900
  )
  const [text, setText] = useState('')
  // In the main chat a line goes to QUEEN unless somebody else is chosen.
  const queen = id === QUEEN
  const [to, setTo] = useState<string>(queen ? QUEEN_AGENT : '')
  const [sending, setSending] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useGrow(field, text)
  const agent = roomAgent(to)
  const lines = seen?.lines
  const count = lines?.length ?? 0
  // A new line is followed only by somebody who is reading the end.
  const near = useRef(true)
  useEffect(() => {
    const el = list.current
    if (el && near.current) el.scrollTop = el.scrollHeight
  }, [count, waits])

  // Persistent right sidebar on desktop, slide-in sheet on mobile.
  // Default: open on desktop (>900px), closed on mobile. Resize keeps it in sync
  // without unmounting the workspace — no existing logic is removed.
  useEffect(() => {
    // Only when the line between the two is crossed: the keyboard of a phone is a
    // resize too, and it used to close the panel under the typing person.
    const wide = window.matchMedia('(min-width: 901px)')
    const cross = () => setWorkspace(wide.matches)
    wide.addEventListener('change', cross)
    return () => wide.removeEventListener('change', cross)
  }, [])

  const home = () => {
    void refresh()
    go('/chat')
  }
  const send = async () => {
    const said = text.trim()
    if (!said || sending) return
    setSending(true)
    near.current = true
    if (await say(said, agent)) setText('')
    setSending(false)
  }
  const onKey = (e: KeyboardEvent) => {
    if (composing(e) || e.key !== 'Enter' || e.shiftKey || byFinger()) return
    e.preventDefault()
    void send()
  }
  const person = (n: number | null) => seen?.people?.find(p => p.key === n)
  const bubble = (x: RoomLine, before?: RoomLine) => {
    const mine = x.person !== null && x.person === seen?.me
    const who = person(x.person)
    const same =
      before && before.person === x.person && before.agent === x.agent
    const name = x.agent ? AGENT_NAMES[x.agent] : (who?.name ?? '')
    return (
      <div
        key={x.n}
        className={`message ${mine ? 'user' : 'agent'} room-line${same ? ' is-same' : ''}`}
      >
        {mine || same ? null : (
          <span className="studio-who">
            {x.agent ? (
              <CrewIcon id={markOf(x.agent)} size={18} />
            ) : (
              <Face name={name} src={who?.avatar} size={24} />
            )}
            {name}
          </span>
        )}
        <KitCard className="message-content">
          {x.agent ? <ChatAssets text={x.text} /> : plain(x.text)}
        </KitCard>
        {mine ? (
          <KitButton
            own
            className="message-action"
            onClick={() => void unsay(x.n)}
          >
            {c.unsay}
          </KitButton>
        ) : null}
      </div>
    )
  }

  return (
    <div className="chat-page kit-sky chat-page--studio room-page">
      <Header />
      <div className="chat-body">
        <ConversationRail
          agent={null}
          current={null}
          room={id}
          open={rail}
          onClose={() => setRail(false)}
          onOpen={x => go(x ? `/chat?c=${encodeURIComponent(x)}` : '/chat')}
          onNew={() => go(`/chat?c=${newConversationId()}`)}
        />
        <div className="chat-main">
          <header className="room-head">
            <KitButton
              own
              className="chat-conv-btn chat-conv-btn--rail"
              onClick={() => setRail(true)}
            >
              {t('chat.conv.title')}
            </KitButton>
            <h1>{seen?.room.name ?? ''}</h1>
            {seen?.place === 'member' ? (
              <RoomPeople lang={l} seen={seen} act={act} onLeft={home} />
            ) : null}
            {seen?.place === 'member' ? (
              <KitButton
                role="chip"
                aria-pressed={workspace}
                onClick={() => setWorkspace(v => !v)}
                title={queen ? c.queen.title : c.workspace.title}
              >
                {queen ? c.queen.title : c.workspace.title}
              </KitButton>
            ) : null}
          </header>
          <div
            className="chat-container"
            ref={list}
            onScroll={e => {
              const el = e.currentTarget
              near.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 120
            }}
          >
            <div className="chat-messages">
              {seen?.place === 'invited' ? (
                <div className="room-door">
                  <Face name={seen.room.name} size={72} />
                  <h2>{seen.room.name}</h2>
                  <ul className="room-law">
                    {c.law.map(x => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <div className="studio-row">
                    <KitButton
                      role="primary"
                      onClick={() => void act({ do: 'accept' }).then(refresh)}
                    >
                      {c.accept}
                    </KitButton>
                    <KitButton
                      onClick={() => void act({ do: 'decline' }).then(home)}
                    >
                      {c.decline}
                    </KitButton>
                  </div>
                </div>
              ) : null}
              {!seen && error ? (
                <div className="room-door">
                  <p>
                    {error === 'no_room' ? c.gone : (c.errors[error] ?? error)}
                  </p>
                  <KitButton onClick={home}>{c.back}</KitButton>
                </div>
              ) : null}
              {seen?.place === 'member' && !count ? (
                <p className="room-door">{c.empty}</p>
              ) : null}
              {lines?.map((x, i) => bubble(x, lines[i - 1]))}
              {waits ? (
                <div role="status">
                  <AgStatusLine
                    compact
                    action={c.thinks(AGENT_NAMES[waits.agent])}
                  />
                </div>
              ) : null}
            </div>
          </div>
          {seen?.place === 'member' ? (
            <div className="chat-input-area">
              {error ? (
                <p className="studio-note" role="status">
                  {c.errors[error] ?? error}
                </p>
              ) : null}
              <div className="chat-input-container">
                <KitArea
                  ref={field}
                  className="chat-input chat-input--area"
                  rows={1}
                  value={text}
                  maxLength={MESSAGE_MAX}
                  placeholder={agent ? c.placeTo(AGENT_NAMES[agent]) : c.place}
                  aria-label={agent ? c.placeTo(AGENT_NAMES[agent]) : c.place}
                  enterKeyHint={byFinger() ? 'enter' : 'send'}
                  onChange={e => setText(e.target.value)}
                  onKeyDown={onKey}
                />
                <div className="studio-bar">
                  <KitPick
                    label={c.team}
                    value={to}
                    options={[
                      { id: '', name: c.toTeam, hint: c.hears },
                      ...(seen.agents ?? []).map((a: RoomAgent) => ({
                        id: a,
                        name: AGENT_NAMES[a],
                        hint: c.agents[a],
                        icon: <CrewIcon id={markOf(a)} size={18} />,
                      })),
                    ]}
                    onPick={setTo}
                  />
                </div>
                <KitButton
                  role="primary"
                  own
                  className="send-btn"
                  aria-label={t('chat.send')}
                  disabled={sending || !text.trim()}
                  onClick={() => void send()}
                >
                  <KitMark size={24} />
                </KitButton>
              </div>
            </div>
          ) : null}
        </div>
        {queen && seen?.place === 'member' && workspace ? (
          <QueenChain
            lang={l}
            beat={count}
            onClose={() => setWorkspace(false)}
          />
        ) : null}
        {!queen && seen?.place === 'member' ? (
          <RoomWorkspace
            roomId={id}
            roomName={seen.room.name}
            lang={l}
            open={workspace}
            beat={count}
            onOpen={() => setWorkspace(true)}
            onClose={() => setWorkspace(false)}
            onAsk={words => {
              setTo('builder')
              setText(words)
              if (window.innerWidth <= 900) setWorkspace(false)
              field.current?.focus()
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
