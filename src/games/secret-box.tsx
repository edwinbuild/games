import { useRef, useState } from 'react'
import { getGame } from './registry'
import { AXIS, blocked, dailyBox, explore, hintFrom, isOpen, LID, PANELS, parseBox, slide, solveBox, type Box, type Move } from './secret-box/box'
import { LEVELS } from './secret-box/levels'
import { dateKey, seededRandom } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import { Button } from '../ui/components'
import './secret-box.css'

const game = getGame('secret-box')
type Level = Box & { par: number }
/** Box makers name boxes by their moves; these counts are the traditional ones. */
const NAMED = new Set([4, 7, 10, 12, 14, 21, 27, 36, 54])
const withPar = (b: Box): Level => ({ ...b, par: explore(b).fewest })
const levels: Level[] = LEVELS.map((c) => withPar(parseBox(c)))
const nameOf = (l: Level) => (NAMED.has(l.par) ? `A ${l.par}-step box` : undefined)

const FACE = ['top', 'front', 'front', 'back', 'back', 'left', 'right'] as const
type Face = typeof FACE[number]
const NORMAL: Record<Face, [number, number, number]> = { top: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0] }
/** A good angle to see each face from. */
const VIEW: Record<Face, [number, number]> = { top: [-55, -25], front: [-20, -22], back: [-20, 158], left: [-20, 112], right: [-20, -68] }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const way = (p: number, dir: number) => (AXIS[p] === 'y' ? (dir > 0 ? 'up' : 'down') : dir > 0 ? 'toward the right end' : 'toward the left end')

/** A box-space direction turned the way the box is turned (CSS rotateX(ax) rotateY(ay)): x right, y down, z out of the screen. */
function turn([x, y, z]: number[], ax: number, ay: number): number[] {
  const a = (ax * Math.PI) / 180, b = (ay * Math.PI) / 180
  const x1 = x * Math.cos(b) + z * Math.sin(b), z1 = -x * Math.sin(b) + z * Math.cos(b)
  return [x1, y * Math.cos(a) - z1 * Math.sin(a), y * Math.sin(a) + z1 * Math.cos(a)]
}
/** Panel p's "+" direction on the screen. */
const screenAxis = (p: number, ax: number, ay: number) => turn(AXIS[p] === 'x' ? [1, 0, 0] : [0, -1, 0], ax, ay)
const facing = (f: Face, ax: number, ay: number) => turn(NORMAL[f], ax, ay)[2] > 0.2

/** The little thing inside: a coin, a key or a paper crane, by box. */
function Treasure({ kind }: { kind: number }) {
  if (kind === 0) return (
    <svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" fill="#e9c25a" stroke="#9a7416" strokeWidth="3" /><circle cx="30" cy="30" r="19" fill="none" stroke="#b58d27" strokeWidth="2" /><rect x="23" y="23" width="14" height="14" fill="#5a3a17" stroke="#9a7416" strokeWidth="2" /></svg>
  )
  if (kind === 1) return (
    <svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="18" cy="30" r="11" fill="none" stroke="#d9b24a" strokeWidth="6" /><path d="M29 30h26M45 30v9M52 30v7" stroke="#d9b24a" strokeWidth="6" strokeLinecap="round" fill="none" /></svg>
  )
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M4 36 22 30 30 8 38 30 56 22 40 40 30 50 20 40Z" fill="#e8453c" stroke="#8e1f18" strokeWidth="2" strokeLinejoin="round" /><path d="M30 8 30 50M22 30 40 40M38 30 20 40" stroke="#8e1f18" strokeWidth="1.2" opacity=".6" /></svg>
  )
}

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const h = useHistory<number[]>(runKey, () => level.start)
  const pos = h.state
  const won = isOpen(level, pos)
  const [view, setView] = useState<[number, number]>([-24, -32])
  const [turning, setTurning] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const [tip, setTip] = useState<Move | null>(null)
  const [wiggle, setWiggle] = useState<{ p: number; n: number } | null>(null)
  const [say, setSay] = useState('')
  const reported = useRef(won)
  const grab = useRef<{ p: number | null; x: number; y: number; ax: number; ay: number; moved: boolean; spun: boolean } | null>(null)
  // Test mode only: the solver's way from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify(solveBox(level).map((m) => [m.p, m.dir])) : undefined))
  const treasure = (level.locks.length + level.par) % 3

  function show(p: number) {
    const f = FACE[p]
    if (!facing(f, view[0], view[1])) setView(VIEW[f])
  }
  function tryMove(p: number, dir: number) {
    if (won) return
    const why = blocked(level, pos, p, dir)
    if (why) {
      setWiggle({ p, n: (wiggle?.n ?? 0) + 1 })
      setSay(why === 'end' ? `The ${PANELS[p]} won’t go any further that way.` : `The ${PANELS[p]} clicks but won’t move.`)
      feel.tick(2)
      feel.light()
      return
    }
    const next = slide(pos, p, dir)
    h.push(next)
    setTip(null)
    setSay('')
    feel.click()
    if (isOpen(level, next) && !reported.current) {
      reported.current = true
      setPicked(null)
      setView([-38, -28])
      setTimeout(() => feel.success(), 500)
      setTimeout(() => onSolved(h.moves + 1), 1100)
    }
  }

  function down(e: React.PointerEvent, p: number | null) {
    if (e.button > 0) return
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    grab.current = { p, x: e.clientX, y: e.clientY, ax: view[0], ay: view[1], moved: false, spun: false }
  }
  function move(e: React.PointerEvent) {
    const g = grab.current
    if (!g) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 8) return
    g.moved = true
    if (g.p != null && !g.spun && !won) {
      const [ux, uy] = screenAxis(g.p, view[0], view[1])
      const len = Math.hypot(ux, uy)
      if (len > 0.35) {
        const t = (dx * ux + dy * uy) / len
        if (Math.abs(t) > 26) { tryMove(g.p, t > 0 ? 1 : -1); g.x = e.clientX; g.y = e.clientY }
        return
      }
    }
    // Turning the box.
    g.spun = true
    setTurning(true)
    setView([Math.max(-80, Math.min(30, g.ax - dy * 0.4)), g.ay + dx * 0.5])
  }
  function up() {
    const g = grab.current
    grab.current = null
    setTurning(false)
    if (!g || g.moved || g.p == null || won) return
    setPicked(picked === g.p ? null : g.p)
    setSay('')
    feel.tap()
  }
  function key(e: React.KeyboardEvent, p: number) {
    if (won) return
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(picked === p ? null : p); feel.tap(); return }
    const k = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]
    if (!k) return
    e.preventDefault()
    const [ux, uy] = screenAxis(p, view[0], view[1])
    const dot = k[0] * ux + k[1] * uy
    tryMove(p, Math.abs(dot) > 0.2 ? Math.sign(dot) : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1)
  }

  const panel = (p: number, cls: string) => {
    const shift = AXIS[p] === 'y' ? `translateY(${-pos[p] * 12}%)` : p === LID && won ? 'translateX(118%) translateZ(26px) rotateY(-8deg)' : `translateX(${(FACE[p] === 'back' ? -1 : 1) * pos[p] * (p === LID ? 11 : 9)}%)`
    const moved = pos[p] - level.start[p]
    const [ux, uy] = screenAxis(p, view[0], view[1])
    return (
      <button
        type="button"
        key={p}
        className={`sb-panel ${cls}${picked === p ? ' is-picked' : ''}${tip?.p === p ? ' is-tip' : ''}${wiggle?.p === p ? ` is-wiggle-${wiggle.n % 2}` : ''}`}
        style={{ transform: shift }}
        data-panel={p}
        data-dx={ux.toFixed(2)}
        data-dy={uy.toFixed(2)}
        aria-label={`${cap(PANELS[p])}${moved ? `, moved ${Math.abs(moved)} ${Math.abs(moved) === 1 ? 'step' : 'steps'} ${way(p, moved)}` : ''}`}
        aria-pressed={picked === p}
        onPointerDown={(e) => down(e, p)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { grab.current = null; setTurning(false) }}
        onFocus={() => show(p)}
        onKeyDown={(e) => key(e, p)}
        disabled={won}
      >
        <span className={`sb-inlay sb-inlay--${AXIS[p]}`} aria-hidden="true"><span className={`sb-band sb-band--${p % 4}`} /></span>
      </button>
    )
  }
  const sel = picked ?? (tip ? tip.p : null)
  const arrows = sel != null ? [-1, 1].map((dir) => {
    const [ux, uy] = screenAxis(sel, view[0], view[1])
    const ang = (Math.atan2(uy * dir, ux * dir) * 180) / Math.PI
    return { dir, ang }
  }) : []

  return (
    <>
      <div
        className={`sb-stage${won ? ' is-open' : ''}`}
        role="group"
        aria-label="A wooden puzzle box. Drag the box to turn it. Tab to a panel and use the arrow keys to slide it, or press Enter and choose a direction."
        data-pos={pos.join('')}
        data-solution={solution}
        onPointerDown={(e) => down(e, null)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { grab.current = null; setTurning(false) }}
      >
        <div className={`sb-box${turning ? ' is-turning' : ''}`} style={{ transform: `rotateX(${view[0]}deg) rotateY(${view[1]}deg)` }}>
          <div className="sb-floor" aria-hidden="true" />
          {(['front', 'back', 'left', 'right'] as const).map((f) => <div key={f} className={`sb-wall sb-wall--${f}`} aria-hidden="true" />)}
          <div className="sb-treasure" aria-hidden="true"><Treasure kind={treasure} /></div>
          <div className="sb-face sb-face--bottom" aria-hidden="true" />
          <div className="sb-face sb-face--front">{panel(1, 'sb-strip sb-strip--up')}{panel(2, 'sb-strip sb-strip--down')}</div>
          <div className="sb-face sb-face--back">{panel(3, 'sb-strip sb-strip--up')}{panel(4, 'sb-strip sb-strip--down')}</div>
          <div className="sb-face sb-face--left">{panel(5, 'sb-end')}</div>
          <div className="sb-face sb-face--right">{panel(6, 'sb-end')}</div>
          <div className="sb-face sb-face--top">{panel(LID, 'sb-lid')}</div>
        </div>
      </div>
      <div className="sb-pick">
        {won ? <p className="small center sb-say" role="status">Open! {['A gold coin', 'A little brass key', 'A paper crane'][treasure]} was inside.</p> : sel != null ? (
          <>
            <button type="button" className="sb-arrow" aria-label={`Slide the ${PANELS[sel]} ${way(sel, -1)}`} onClick={() => tryMove(sel, -1)} data-dir="-1">
              <span className={tip?.p === sel && tip.dir === -1 ? 'is-tip' : ''} style={{ transform: `rotate(${arrows[0].ang}deg)` }} aria-hidden="true">➜</span>
            </button>
            <span className="small sb-name">{cap(PANELS[sel])}</span>
            <button type="button" className="sb-arrow" aria-label={`Slide the ${PANELS[sel]} ${way(sel, 1)}`} onClick={() => tryMove(sel, 1)} data-dir="1">
              <span className={tip?.p === sel && tip.dir === 1 ? 'is-tip' : ''} style={{ transform: `rotate(${arrows[1].ang}deg)` }} aria-hidden="true">➜</span>
            </button>
          </>
        ) : <span className="small muted">Tap a panel, or drag it along its groove.</span>}
      </div>
      {!won && <p className="small center sb-say" role="status">{say || (tip ? `Slide the ${PANELS[tip.p]} ${way(tip.p, tip.dir)}.` : '\u00a0')}</p>}
      <MovesLine moves={h.moves} par={level.par} />
      <PuzzleControls
        onUndo={() => { h.undo(); setTip(null); setSay('') }}
        onRestart={() => { h.restart(); setTip(null); setSay(''); setPicked(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const m = hintFrom(level, pos)
          if (!m) return false
          setTip(m)
          setPicked(m.p)
          setSay('')
          show(m.p)
        })}
      >
        <Button variant="ghost" aria-label="Turn the box left" onClick={() => setView([view[0], view[1] - 90])}>↺</Button>
        <Button variant="ghost" aria-label="Turn the box right" onClick={() => setView([view[0], view[1] + 90])}>↻</Button>
      </PuzzleControls>
      {!won && <p className="small muted center" style={{ margin: 0 }}>The panels slide one step at a time, in a hidden order. Some lead nowhere and must go back. Get the lid off.</p>}
    </>
  )
}

export default function SecretBox() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day) => withPar(dailyBox(seededRandom(`secret-box:${dateKey(day)}`), (day.getDay() + 6) % 7))}
      par={(l) => l.par}
      name={nameOf}
      Board={Board}
    />
  )
}
