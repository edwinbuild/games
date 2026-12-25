import { useRef, useState } from 'react'
import { getGame } from './registry'
import { canMove, dailyLevel, isOn, LEVELS, nextRing, parOf, toggle, whyNot, type Level } from './chinese-rings/rings'
import { dateKey } from '../shell/daily'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './chinese-rings.css'

const game = getGame('chinese-rings')
const GAP = 44

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const { n, to } = level
  const h = useHistory<number>(runKey, () => level.from)
  const s = h.state
  const won = s === to
  const [why, setWhy] = useState('')
  const [shake, setShake] = useState(0)
  const [tip, setTip] = useState<number | null>(null)
  const reported = useRef(won)
  const width = 70 + n * GAP
  const xOf = (ring: number) => width - 34 - (ring - 1) * GAP

  function tap(ring: number) {
    if (won) return
    if (!canMove(s, ring)) {
      setWhy(whyNot(s, ring))
      setShake(ring)
      setTimeout(() => setShake(0), 320)
      feel.bad()
      return
    }
    const next = toggle(s, ring)
    h.push(next)
    setWhy('')
    setTip(null)
    if (isOn(next, ring)) feel.click(); else feel.tick(ring)
    if (next === to && !reported.current) {
      reported.current = true
      feel.success()
      setTimeout(() => onSolved(h.moves + 1), 600)
    }
  }
  const rings = Array.from({ length: n }, (_, i) => n - i) // drawn left to right: ring n .. ring 1
  const goalShown = to !== 0
  return (
    <>
      {goalShown && (
        <div className="cr-goal" aria-label={`Goal: rings ${rings.filter((r) => isOn(to, r)).join(', ') || 'none'} on the loop`}>
          <span className="small muted">Goal</span>
          <span className="cr-goal-dots">{rings.map((r) => <i key={r} className={`${isOn(to, r) ? 'is-on' : ''}${isOn(s, r) === isOn(to, r) ? ' is-match' : ''}`} />)}</span>
        </div>
      )}
      <div className={`pz-tray cr-tray${won ? ' is-won' : ''}`}>
        <svg className="cr-svg" viewBox={`0 0 ${width} 214`} role="group" aria-label={`${n} rings on a wire loop. Ring 1 is at the open end, on the right.`} data-state={s}>
          {rings.map((r) => <rect key={`p${r}`} className={`cr-post${isOn(s, r) ? ' is-on' : ''}`} x={xOf(r) - 2} y="97" width="4" height="84" />)}
          <rect className="cr-base" x="8" y="176" width={width - 16} height="38" rx="6" />
          {/* The back of each ring, then the loop through them, then their fronts. */}
          {rings.map((r) => (
            <g key={`b${r}`} className={`cr-ring${isOn(s, r) ? ' is-on' : ''}`} style={{ '--x': `${xOf(r)}px` } as React.CSSProperties}>
              <path className="cr-ring-back" d={`M ${xOf(r) - 15} 72 A 15 26 0 0 1 ${xOf(r) + 15} 72`} />
            </g>
          ))}
          <path className="cr-loop" d={`M ${width - 12} 62 L 36 62 A 9 9 0 0 0 36 80 L ${width - 12} 80`} />
          <rect className="cr-handle" x="6" y="56" width="30" height="30" rx="9" />
          {rings.map((r) => {
            const on = isOn(s, r)
            return (
              <g
                key={r}
                role="button"
                tabIndex={0}
                aria-label={`Ring ${r}, ${on ? 'on the loop' : 'off'}`}
                className={`cr-ring cr-hit${on ? ' is-on' : ''}${shake === r ? ' is-shake' : ''}${tip === r ? ' is-tip' : ''}`}
                onClick={() => tap(r)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(r) } }}
              >
                <rect className="cr-target" x={xOf(r) - GAP / 2} y="20" width={GAP} height="156" />
                <path className="cr-ring-front" d={`M ${xOf(r) + 15} 72 A 15 26 0 0 1 ${xOf(r) - 15} 72`} />
                <text className="cr-num" x={xOf(r)} y="192">{r}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <p className="small center cr-why" role="status">{why || '\u00a0'}</p>
      <MovesLine moves={h.moves} par={parOf(level)} />
      <PuzzleControls
        onUndo={() => { h.undo(); setWhy(''); setTip(null) }}
        onRestart={() => { h.restart(); setWhy(''); setTip(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const r = nextRing(s, to)
          if (r == null) return false
          setTip(r)
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>{to === 0 ? 'Take every ring off the loop.' : 'Make the rings match the goal.'} Tap a ring to move it. Ring 1, at the open end, can always move.</p>}
    </>
  )
}

export default function ChineseRings() {
  return (
    <PuzzleGame
      game={game}
      levels={LEVELS}
      daily={(day) => dailyLevel(dateKey(day), (day.getDay() + 6) % 7)}
      par={parOf}
      name={(l) => l.name ?? `${l.n} rings`}
      Board={Board}
    />
  )
}
