import { useEffect, useRef, useState } from 'react'
import { getGame } from './registry'
import { apply, dailyLevel, geometry, goalOf, hintFrom, ring, solve, type Level, type Move } from './twin-rings/rings'
import { LEVELS } from './twin-rings/levels'
import { dateKey, seededRandom } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './twin-rings.css'

const game = getGame('twin-rings')
type L = Level & { par?: number }
const NAMES: Record<number, string> = { 1: 'First turns', 7: 'Gold crossings', 15: 'Four colours', 27: 'The grand rings' }
const levels: L[] = LEVELS.map(([m, j, p, s, par], i) => ({ m, j, p, s, par, name: NAMES[i + 1] }))
const UNIT: [string, string] = ['step', 'steps']
const COLOUR = ['red', 'blue', 'gold', 'green']
const R = 100
const SIDES = ['left', 'right'] as const
const parFor = (l: L) => l.par ?? solve(l, l.s, goalOf(l))?.length ?? null

function Board({ level, runKey, onSolved, hint }: BoardProps<L>) {
  const h = useHistory<string>(runKey, () => level.s)
  const s = h.state
  const goal = goalOf(level)
  const won = s === goal
  const { d, step, pts } = geometry(level)
  const stepDeg = (step * 180) / Math.PI
  const br = Math.min(26, R * Math.sin(step / 2) * 0.84)
  const centre = [-(d / 2) * R, (d / 2) * R]
  const rings = [ring(level, 0), ring(level, 1)]
  const [spin, setSpin] = useState<{ r: number; a: number } | null>(null)
  const [tip, setTip] = useState<Move | null>(null)
  const [peek, setPeek] = useState(false)
  const reported = useRef(won)
  const svgRef = useRef<SVGSVGElement>(null)
  const anim = useRef(0)
  const drag = useRef<{ r: number; last: number; total: number; done: number; id: number; len: number } | null>(null)
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify(solve(level, s, goal) ?? []) : undefined))
  useEffect(() => () => cancelAnimationFrame(anim.current), [])
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  /** Lets the turned ring's marbles glide from `from` degrees back to rest. */
  function settle(r: number, from: number) {
    cancelAnimationFrame(anim.current)
    if (still || Math.abs(from) < 0.5) { setSpin(null); return }
    const t0 = performance.now(), ms = 200
    const frame = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      if (k >= 1) { setSpin(null); return }
      setSpin({ r, a: from * (1 - k) ** 3 })
      anim.current = requestAnimationFrame(frame)
    }
    anim.current = requestAnimationFrame(frame)
  }
  function turn(mv: Move, glide = true) {
    if (won) return
    const next = apply(level, s, mv)
    h.push(next)
    setTip(null)
    feel.click()
    if (glide) settle(mv < 2 ? 0 : 1, mv % 2 === 0 ? -stepDeg : stepDeg)
    if (next === goal && !reported.current) {
      reported.current = true
      feel.success()
      setTimeout(() => onSolved(h.moves + 1), 650)
    }
  }

  const toSvg = (e: React.PointerEvent) => {
    const m = svgRef.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: p.x, y: p.y }
  }
  const angleOf = (r: number, p: { x: number; y: number }) => (Math.atan2(p.y, p.x - centre[r]) * 180) / Math.PI
  function down(e: React.PointerEvent) {
    if (won) return
    const p = toSvg(e)
    const off = [0, 1].map((r) => Math.abs(Math.hypot(p.x - centre[r], p.y) - R))
    const r = off[0] <= off[1] ? 0 : 1
    if (off[r] > R * 0.7) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    cancelAnimationFrame(anim.current)
    drag.current = { r, last: angleOf(r, p), total: 0, done: 0, id: e.pointerId, len: h.history.length }
  }
  function move(e: React.PointerEvent) {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    const a = angleOf(g.r, toSvg(e))
    let da = a - g.last
    if (da > 180) da -= 360
    if (da < -180) da += 360
    g.last = a
    g.total += da
    let part = g.total - g.done * stepDeg
    // One step per event, and only once the last one has been drawn.
    if (Math.abs(part) >= stepDeg / 2 && h.history.length === g.len) {
      const cw = part > 0
      turn((g.r * 2 + (cw ? 0 : 1)) as Move, false)
      g.done += cw ? 1 : -1
      g.len++
      part = g.total - g.done * stepDeg
    }
    setSpin({ r: g.r, a: part })
  }
  function up(e: React.PointerEvent) {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    drag.current = null
    settle(g.r, g.total - g.done * stepDeg)
  }
  function key(e: React.KeyboardEvent, r: number) {
    const cw = e.key === 'ArrowRight' || e.key === 'ArrowDown'
    const acw = e.key === 'ArrowLeft' || e.key === 'ArrowUp'
    if (!cw && !acw) return
    e.preventDefault()
    turn((r * 2 + (cw ? 0 : 1)) as Move)
  }

  const pad = 14
  const w = (d + 2) * R + 2 * br + 2 * pad, hh = 2 * R + 2 * br + 2 * pad
  const inPlace = [...s].filter((c, k) => c === goal[k]).length
  const spinning = spin ? new Set(rings[spin.r]) : null
  const marble = (k: number) => {
    const c = Number(s[k]), t = Number(goal[k])
    const { x, y } = pts[k]
    return (
      <g key={k} transform={`translate(${x * R} ${y * R})`} className={`tr-ball${c === t ? ' is-home' : ''}`}>
        <circle r={br} fill={`url(#tr-g${c})`} />
        <ellipse cx={-br * 0.32} cy={-br * 0.38} rx={br * 0.38} ry={br * 0.24} className="tr-shine" />
        <use href={`#tr-s${c}`} transform={`scale(${br / 26})`} className={`tr-mark tr-m${c}`} />
      </g>
    )
  }
  return (
    <>
      <div className={`tr-wrap${won ? ' is-won' : ''}${peek ? ' is-peek' : ''}`}>
        <svg
          ref={svgRef}
          className="tr-svg"
          viewBox={`${-w / 2} ${-hh / 2} ${w} ${hh}`}
          role="group"
          aria-label={`Two crossing rings of marbles, ${inPlace} of ${s.length} on their colour. Drag round a ring to turn it.`}
          data-state={s}
          data-frame={`${level.m},${level.j}`}
          data-solution={solution}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <defs>
            {['#e8604a', '#4b8be0', '#f4cf4a', '#45b874'].map((c, i) => (
              <radialGradient key={i} id={`tr-g${i}`} cx="38%" cy="32%" r="70%">
                <stop offset="0" stopColor="#fff" stopOpacity=".9" />
                <stop offset=".18" stopColor={c} />
                <stop offset=".85" stopColor={['#9e2414', '#1b4a9a', '#b7860c', '#1d6e3c'][i]} />
                <stop offset="1" stopColor={['#7a1a0d', '#123a7a', '#8a6406', '#155230'][i]} />
              </radialGradient>
            ))}
            <circle id="tr-s0" r="9" />
            <rect id="tr-s1" x="-8.5" y="-8.5" width="17" height="17" rx="2" />
            <path id="tr-s2" d="M0 -11 L10.5 8 H-10.5 Z" />
            <path id="tr-s3" d="M0 -12 L11 0 L0 12 L-11 0 Z" />
          </defs>
          <rect className="tr-board" x={-w / 2 + 2} y={-hh / 2 + 2} width={w - 4} height={hh - 4} rx="26" />
          {centre.map((cx, r) => (
            <g key={`t${r}`} className={`tr-track${tip != null && tip >> 1 === r ? ' is-tip' : ''}`}>
              <circle cx={cx} cy="0" r={R} className="tr-rim" strokeWidth={2 * br + 10} />
              <circle cx={cx} cy="0" r={R} className="tr-groove" strokeWidth={2 * br + 2} />
            </g>
          ))}
          {pts.map(({ x, y }, k) => {
            const t = Number(goal[k])
            return (
              <g key={`g${k}`} transform={`translate(${x * R} ${y * R})`} className={`tr-goal tr-t${t}`}>
                <circle r={br + 3.5} />
                <use href={`#tr-s${t}`} style={{ '--tr-k': br / 24 } as React.CSSProperties} />
              </g>
            )
          })}
          <g className="tr-balls">{pts.map((_, k) => (spinning?.has(k) ? null : marble(k)))}</g>
          {spin && <g transform={`rotate(${spin.a} ${centre[spin.r]} 0)`}>{rings[spin.r].map(marble)}</g>}
          {centre.map((cx, r) => (
            <circle
              key={`k${r}`}
              cx={cx}
              cy="0"
              r={R}
              className="tr-focus"
              strokeWidth={2 * br + 12}
              role="button"
              tabIndex={0}
              aria-label={`The ${SIDES[r]} ring: left and right arrow keys turn it`}
              onKeyDown={(e) => key(e, r)}
            />
          ))}
        </svg>
      </div>
      {!won && (
        <div className="tr-keys">
          {SIDES.map((side, r) => (
            <div key={side} className="tr-pair" role="group" aria-label={`Turn the ${side} ring`}>
              <button type="button" className={`tr-key${tip === r * 2 + 1 ? ' is-tip' : ''}`} onClick={() => turn((r * 2 + 1) as Move)} aria-label={`Turn the ${side} ring anticlockwise`}>↺</button>
              <span className="small">{side === 'left' ? 'Left' : 'Right'} ring</span>
              <button type="button" className={`tr-key${tip === r * 2 ? ' is-tip' : ''}`} onClick={() => turn((r * 2) as Move)} aria-label={`Turn the ${side} ring clockwise`}>↻</button>
            </div>
          ))}
        </div>
      )}
      <MovesLine moves={h.moves} par={parFor(level)} unit={UNIT}>{` · ${inPlace} of ${s.length} in place`}</MovesLine>
      <PuzzleControls
        onUndo={() => { h.undo(); setTip(null) }}
        onRestart={() => { h.restart(); setTip(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          // Far from the pattern the search can be too big to finish; then point back the way you came.
          const prev = h.history[h.history.length - 2]
          const back = prev == null ? null : ([0, 1, 2, 3] as Move[]).find((mv) => apply(level, s, mv) === prev) ?? null
          const t = hintFrom(level, s) ?? back
          if (t == null) return false
          setTip(t)
        })}
      >
        <button type="button" className="tr-peek" aria-pressed={peek} onClick={() => setPeek(!peek)}>{peek ? 'Hide' : 'Show'} the pattern</button>
      </PuzzleControls>
      {!won && <p className="small muted center" style={{ margin: 0 }}>Put every marble on the colour round its slot ({COLOUR.slice(0, new Set(goal).size).join(', ')}). Drag round a ring, or use the arrows. The two marbles where the rings cross belong to both.</p>}
    </>
  )
}

export default function TwinRings() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day) => dailyLevel(seededRandom(`twin-rings:${dateKey(day)}`), (day.getDay() + 6) % 7)}
      par={parFor}
      name={(l) => l.name ?? `Rings of ${l.m}`}
      unit={UNIT}
      Board={Board}
    />
  )
}
