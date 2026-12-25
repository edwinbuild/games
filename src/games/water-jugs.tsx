import { useEffect, useRef, useState } from 'react'
import { getGame } from './registry'
import { apply, askOf, dailyLevel, hasTap, hintFrom, isDone, LEVELS, solve, startOf, whyNot, type Level, type Move } from './water-jugs/jugs'
import { dateKey } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './water-jugs.css'

const game = getGame('water-jugs')
const POUR = 620
const L = (n: number) => `${n} litre${n === 1 ? '' : 's'}`
const jugName = (l: Level, i: number) => `the ${l.c[i]}-litre jug`
function say(l: Level, [from, to]: Move): string {
  if (from === -1) return `fill ${jugName(l, to)} from the tap`
  if (to === -1) return `empty ${jugName(l, from)} down the drain`
  return `pour ${jugName(l, from)} into ${jugName(l, to)}`
}

type Pick = number | 'tap' | null
type Anim = { m: Move; until: number }

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const l = level
  const n = l.c.length
  const h = useHistory<number[]>(runKey, () => startOf(l))
  const a = h.state
  const won = isDone(l, a)
  const tap = hasTap(l)
  const [pick, setPick] = useState<Pick>(null)
  const [anim, setAnim] = useState<Anim | null>(null)
  const [msg, setMsg] = useState('')
  const [tip, setTip] = useState<Move | null>(null)
  const [drag, setDrag] = useState<{ i: number; dx: number; dy: number } | null>(null)
  const grab = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null)
  const dragged = useRef({ i: -1, t: 0 })
  const reported = useRef(won)
  const timer = useRef(0)
  useEffect(() => () => { clearTimeout(timer.current); feel.pour(false) }, [])
  // Test mode only: the solver's moves from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify(solve(l)?.path ?? []) : undefined))
  const max = Math.max(...l.c)
  const fewest = l.par ?? null

  function act(m: Move) {
    if (won) return
    const b = apply(l, a, m)
    setPick(null)
    setTip(null)
    if (!b) { setMsg(whyNot(l, a, m)); feel.bad(); return }
    setMsg('')
    h.push(b)
    clearTimeout(timer.current)
    setAnim({ m, until: Date.now() + POUR })
    timer.current = window.setTimeout(() => setAnim(null), POUR)
    feel.pour(true)
    window.setTimeout(() => feel.pour(false), POUR - 120)
    if (isDone(l, b) && !reported.current) {
      reported.current = true
      window.setTimeout(() => feel.success(), POUR)
      window.setTimeout(() => onSolved(h.moves + 1), POUR + 450)
    }
  }
  function tapJug(i: number) {
    if (won) return
    if (pick === null) { setPick(i); setMsg(''); feel.tap(); return }
    if (pick === i) { setPick(null); feel.tap(); return }
    act([pick === 'tap' ? -1 : pick, i])
  }
  function tapTap() {
    if (won || !tap) return
    if (typeof pick === 'number') { act([-1, pick]); return }
    setPick(pick === 'tap' ? null : 'tap')
    setMsg('')
    feel.tap()
  }
  function tapDrain() {
    if (won || !tap) return
    if (typeof pick === 'number') { act([pick, -1]); return }
    setMsg('Pick a jug first, then the drain to empty it.')
    feel.bad()
  }

  // Drag one jug onto another (or the drain) to pour.
  function down(e: React.PointerEvent, i: number) {
    if (won || e.button > 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    grab.current = { i, x: e.clientX, y: e.clientY, moved: false }
  }
  function move(e: React.PointerEvent) {
    const g = grab.current
    if (!g) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 8) return
    g.moved = true
    setDrag({ i: g.i, dx, dy })
  }
  function up(e: React.PointerEvent) {
    const g = grab.current
    grab.current = null
    setDrag(null)
    if (!g || !g.moved) return
    dragged.current = { i: g.i, t: Date.now() }
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x instanceof HTMLElement && ((x.dataset.jug != null && Number(x.dataset.jug) !== g.i) || x.classList.contains('wj-drain'))) as HTMLElement | undefined
    if (!el) return
    if (el.classList.contains('wj-drain')) act([g.i, -1])
    else if (Number(el.dataset.jug) !== g.i) act([g.i, Number(el.dataset.jug)])
  }
  function click(i: number) {
    // A drag ends in a click as well; only a tap picks.
    if (dragged.current.i === i && Date.now() - dragged.current.t < 400) return
    tapJug(i)
  }

  const pouring = anim?.m
  const into = pouring ? pouring[1] : null
  const from = pouring ? pouring[0] : null
  const tipFrom = tip?.[0], tipTo = tip?.[1]
  const label = won ? `Done: ${askOf(l).replace(/^Share it out: .*/, 'shared out')}!` : msg || (tip ? `Hint: ${say(l, tip)}.` : pick === 'tap' ? 'Now tap the jug to fill.' : typeof pick === 'number' ? `Now tap where ${jugName(l, pick)} goes: another jug${tap ? ', the tap to fill it, or the drain to empty it' : ''}.` : '\u00a0')
  const goalLine = (i: number) => (l.to ? l.to[i] : l.jug === i ? l.goal! : null)

  return (
    <>
      <p className="center wj-ask"><strong>{askOf(l)}</strong>{!tap && <span className="small muted"> · no tap or drain</span>}</p>
      <div className="wj-wrap">
        <div className={`pz-tray wj-scene${won ? ' is-won' : ''}`} data-state={a.join(',')} data-solution={solution}>
          {tap && (
            <button type="button" className={`wj-tap${pick === 'tap' ? ' is-picked' : ''}${tipFrom === -1 ? ' is-tip' : ''}${typeof pick === 'number' ? ' is-target' : ''}`} onClick={tapTap} disabled={won} aria-label={typeof pick === 'number' ? `Tap: fill ${jugName(l, pick)}` : 'Tap: fill a jug'} aria-pressed={pick === 'tap'}>
              <span className="wj-pipe" aria-hidden="true" />
              <span className="wj-handle" aria-hidden="true">🚰</span>
            </button>
          )}
          <div className="wj-shelf" style={{ ['--n' as string]: n }}>
            {l.c.map((cap, i) => {
              const amt = a[i]
              const g = goalLine(i)
              const tilt = from === i ? (into === -1 ? 'is-emptying' : into! > i ? 'is-pour-r' : 'is-pour-l') : ''
              const dragging = drag?.i === i
              return (
                <div key={i} className="wj-slot">
                  {(into === i) && <span className={`wj-stream${from === -1 ? ' from-tap' : ''}`} aria-hidden="true" />}
                  {from === i && into === -1 && <span className="wj-stream to-drain" aria-hidden="true" />}
                  <button
                    type="button"
                    data-jug={i}
                    className={`wj-jug ${tilt}${pick === i ? ' is-picked' : ''}${pick !== null && pick !== i ? ' is-target' : ''}${tipFrom === i || tipTo === i ? ' is-tip' : ''}${dragging ? ' is-drag' : ''}${(l.to ? isDone(l, a) : amt === l.goal && (l.jug == null || l.jug === i)) ? ' is-goal' : ''}`}
                    style={{ height: `${Math.max(16, (cap / max) * 100)}%`, ['--pour' as string]: `${POUR}ms`, ...(dragging ? { transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(${Math.max(-30, Math.min(30, drag.dx / 4))}deg)` } : {}) }}
                    onClick={() => click(i)}
                    onPointerDown={(e) => down(e, i)}
                    onPointerMove={move}
                    onPointerUp={up}
                    onPointerCancel={() => { grab.current = null; setDrag(null) }}
                    disabled={won}
                    aria-label={`${cap}-litre jug, holding ${L(amt)}${g != null ? `, goal ${L(g)}` : ''}`}
                    aria-pressed={pick === i}
                  >
                    <span className="wj-glass" aria-hidden="true">
                      <span className="wj-water" style={{ height: `${(amt / cap) * 100}%` }} />
                      {Array.from({ length: cap - 1 }, (_, k) => <span key={k} className="wj-tick" style={{ bottom: `${((k + 1) / cap) * 100}%` }} />)}
                      {g != null && g > 0 && <span className="wj-goal" style={{ bottom: `${(g / cap) * 100}%` }} />}
                    </span>
                    <span className="wj-amt" aria-hidden="true">{amt}</span>
                  </button>
                  <span className="wj-cap" aria-hidden="true">{cap} L</span>
                </div>
              )
            })}
          </div>
          {tap && (
            <button type="button" className={`wj-drain${typeof pick === 'number' ? ' is-target' : ''}${tipTo === -1 ? ' is-tip' : ''}`} onClick={tapDrain} disabled={won} aria-label={typeof pick === 'number' ? `Drain: empty ${jugName(l, pick)}` : 'Drain: empty a jug'}>
              <span aria-hidden="true">Drain</span>
            </button>
          )}
        </div>
      </div>
      <p className="small center wj-say" role="status">{label}</p>
      <MovesLine moves={h.moves} par={fewest} />
      <PuzzleControls
        onUndo={() => { h.undo(); setPick(null); setTip(null); setMsg('') }}
        onRestart={() => { h.restart(); setPick(null); setTip(null); setMsg('') }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const m = hintFrom(l, a)
          if (!m) return false
          setPick(null)
          setMsg('')
          setTip(m)
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Tap a jug, then {tap ? 'another jug to pour into it, the tap to fill it, or the drain to empty it' : 'another jug to pour into it'}. Or drag one jug onto another. A pour stops when one jug is empty or the other is full.</p>}
    </>
  )
}

export default function WaterJugs() {
  return (
    <PuzzleGame
      game={game}
      levels={LEVELS}
      daily={(day) => dailyLevel(dateKey(day), (day.getDay() + 6) % 7)}
      par={(l) => l.par ?? null}
      name={(l) => l.name ?? `${l.c.join(', ')} litres`}
      Board={Board}
    />
  )
}
