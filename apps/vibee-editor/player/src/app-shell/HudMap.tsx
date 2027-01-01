// src/app-shell/HudMap.tsx
// Native assembly of the Queen's board map, rendered inside the app shell
// instead of a frame to t27.ai/#/queen. Built only from the moved module
// src/app-shell/hud-geometry.ts (generated from specs/app-shell.t27). No live board
// data yet -- the map's sectors and territories come from hud-geometry.ts; the card
// feed follows when the board's public endpoints are wired into the shell.

import { useMemo } from 'react'
import {
  fieldShape,
  cellGeometry,
  hexCorners,
  territoryOf,
  ringTone,
  sectorRows,
  HIVE_TONES,
} from './hud-geometry'

const S = 150 // cell spacing, matches the spec S = 150

interface MapCard {
  number: number
  title: string
  column: string
}

const MOCK_COLUMNS = [
  { key: 'backlog', title: 'Backlog', blurb: 'Not started' },
  { key: 'running', title: 'Running', blurb: 'In progress' },
  { key: 'done', title: 'Done', blurb: 'Finished' },
  { key: 'blocked', title: 'Blocked', blurb: 'Stuck' },
  { key: 'dropped', title: 'Dropped', blurb: 'Dropped' },
  { key: 'review', title: 'Review', blurb: 'Under review' },
]

const MOCK_CARDS: MapCard[] = [
  { number: 1, title: 'Spec catalog', column: 'done' },
  { number: 2, title: 'HUD shell', column: 'running' },
  { number: 3, title: 'Particle factory', column: 'backlog' },
  { number: 4, title: 'Route table', column: 'done' },
  { number: 5, title: '301 map', column: 'backlog' },
  { number: 6, title: 'Link audit', column: 'review' },
  { number: 7, title: 'Bundle budget', column: 'running' },
  { number: 8, title: 'Parity screenshots', column: 'backlog' },
]

export default function HudMap() {
  const { cols, cellCount } = useMemo(() => fieldShape(MOCK_CARDS.length), [])
  const cells = useMemo(() => cellGeometry(MOCK_CARDS.length), [])

  // Place cards into cells nearest the centre first (generated spiral index idea).
  const placed = useMemo(() => {
    const byColumn: Record<string, MapCard[]> = {}
    for (const card of MOCK_CARDS) {
      ;(byColumn[card.column] ??= []).push(card)
    }
    return cells.map((cell, i) => {
      const column = MOCK_COLUMNS[i % MOCK_COLUMNS.length]
      const cards = byColumn[column.key]
      const card = cards?.[i % cards.length] ?? null
      return { ...cell, card, column }
    })
  }, [cells])

  const sectorTable = useMemo(() => sectorRows(MOCK_COLUMNS, MOCK_CARDS), [])

  const svgSize = Math.min(700, cellCount * 1.6 * S)
  const cx = svgSize / 2
  const cy = svgSize / 2

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 800,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <h2 style={{ margin: '0 0 12px 0', fontSize: 18 }}>
        Mission map (native shell)
      </h2>
      <svg
        width={svgSize}
        height={svgSize}
        viewBox={`0 0 ${svgSize} ${svgSize}`}
        style={{
          display: 'block',
          margin: '0 auto 16px auto',
          background: '#0b0b0b',
          borderRadius: 8,
        }}
      >
        {placed.map(({ x, y, card, column }, i) => {
          const corners = hexCorners(
            { q: i % cols, r: Math.floor(i / cols) },
            S / 2.2,
            2
          )
          const territory = territoryOf(column.key)
          const color = ringTone(territory)
          const cardColor = card ? HIVE_TONES.t27 : HIVE_TONES.unknown
          return (
            <g key={i} transform={`translate(${cx + x} ${cy + y})`}>
              <polygon
                points={corners
                  .map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(' ')}
                fill={color}
                fillOpacity={0.16}
                stroke={color}
                strokeWidth={2}
              />
              {card && (
                <>
                  <polygon
                    points={corners
                      .map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                      .join(' ')}
                    fill={cardColor}
                    fillOpacity={0.35}
                    stroke={cardColor}
                    strokeWidth={1.5}
                  />
                  <text
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fontSize={10}
                    fill="#fff"
                    pointerEvents="none"
                  >
                    {card.number}
                  </text>
                </>
              )}
            </g>
          )
        })}
      </svg>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
          gap: 10,
          fontSize: 12,
        }}
      >
        {sectorTable.map(row => (
          <div
            key={row.key}
            style={{
              padding: 8,
              border: '1px solid #222',
              borderRadius: 6,
              background: '#111',
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{row.title}</div>
            <div style={{ color: '#888' }}>
              {row.count} card{row.count === 1 ? '' : 's'}
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 11,
                color: ringTone(territoryOf(row.key)),
              }}
            >
              {row.territory}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
