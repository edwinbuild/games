import { useRef, useState } from 'react'
import { getGame } from './registry'
import { canStep, countMoves, fromKey, hintFrom, moveTo, occupancy, reach, SIZE, solve, solved, stepsOf, H, W, type Piece } from './huarong-pass/board'
import { CLASSIC, DAILY, LEVELS } from './huarong-pass/levels'
import { dayNumber } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './huarong-pass.css'

const game = getGame('huarong-pass')
type Level = { key: string; par: number; name?: string }
const levels: Level[] = LEVELS.map(([key, par]) => ({ key, par, name: key === CLASSIC ? 'The classic' : undefined }))
/** Monday's are the easiest, Sunday's the hardest. */
function dailyLevel(day: Date): Level {
  const band = DAILY[(day.getDay() + 6) % 7]
  const [key, par] = band[((dayNumber(day) % band.length) + band.length) % band.length]
  return { key, par }
}

type Step = { ps: Piece[]; m: number }
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
const NAMES = { B: 'big block', V: 'upright block', H: 'flat block', S: 'small block' } as const

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const h = useHistory<Step>(runKey, () => ({ ps: fromKey(level.key), m: -1 }))
  const { ps } = h.state
  const moves = countMoves(h.history.slice(1).map((s) => s.m))
  const won = solved(ps)
  const [drag, setDrag] = useState<{ i: number; x: number; y: number } | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null)
  const [shake, setShake] = useState<number | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const grab = useRef<{ i: number; px: number; py: number; cell: number; spots: { x: number; y: number }[]; moved: boolean; at: { x: number; y: number } } | null>(null)
  const reported = useRef(won)
  // Test mode only: the solver's way from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify(stepsOf(ps, solve(ps)?.path ?? []).map((s) => [s.i, s.x, s.y])) : undefined))

  function commit(i: number, x: number, y: number) {
    if (x === ps[i].x && y === ps[i].y) return
    const next = moveTo(ps, i, x, y)
    h.push({ ps: next, m: i })
    setPicked(null)
    setTip(null)
    feel.click()
    if (solved(next) && !reported.current) {
      reported.current = true
      const n = countMoves([...h.history.slice(1).map((s) => s.m), i])
      feel.success()
      setTimeout(() => onSolved(n), 700)
    }
  }

  function down(e: React.PointerEvent, i: number) {
    if (won) return
    const rect = boardRef.current!.getBoundingClientRect()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    grab.current = { i, px: e.clientX, py: e.clientY, cell: rect.width / W, spots: [{ x: ps[i].x, y: ps[i].y }, ...reach(ps, i)], moved: false, at: { x: ps[i].x, y: ps[i].y } }
  }
  function move(e: React.PointerEvent) {
    const g = grab.current
    if (!g) return
    const fx = ps[g.i].x + (e.clientX - g.px) / g.cell
    const fy = ps[g.i].y + (e.clientY - g.py) / g.cell
    if (Math.hypot(e.clientX - g.px, e.clientY - g.py) > 6) g.moved = true
    let best = g.spots[0], bd = Infinity
    for (const s of g.spots) { const d = (s.x - fx) ** 2 + (s.y - fy) ** 2; if (d < bd) { bd = d; best = s } }
    const d = g.at
    if (d.x !== best.x || d.y !== best.y) {
      feel.light()
      g.at = best
      setDrag({ i: g.i, x: best.x, y: best.y })
    }
  }
  function up() {
    const g = grab.current
    grab.current = null
    if (!g) return
    if (g.moved) {
      commit(g.i, g.at.x, g.at.y)
      setDrag(null)
      return
    }
    setDrag(null)
    // A tap: one place to go, go there; several, show them; none, a little shake.
    const spots = g.spots.slice(1)
    if (spots.length === 1) commit(g.i, spots[0].x, spots[0].y)
    else if (spots.length) { setPicked(picked === g.i ? null : g.i); feel.tap() }
    else { setShake(g.i); feel.bad(); setTimeout(() => setShake(null), 300) }
  }
  function key(e: React.KeyboardEvent, i: number) {
    const d = ARROWS[e.key]
    if (!d || won) return
    e.preventDefault()
    if (canStep(ps, i, d[0], d[1])) commit(i, ps[i].x + d[0], ps[i].y + d[1])
    else feel.bad()
  }
  const targets = picked != null ? reach(ps, picked) : []
  const free = occupancy(ps)
  const at = (x: number, y: number, w: number, hh: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(hh / H) * 100}%` })

  return (
    <>
      <div className="hr-wrap">
        <div className="pz-tray hr-tray">
          <div ref={boardRef} className={`hr-board${won ? ' is-won' : ''}`} role="application" aria-label={`Sliding block tray, 4 wide and 5 tall. Get the big block to the gap at the bottom. Tab to a block and use the arrow keys, or drag it.`} data-key={ps.map((p) => `${p.k}${p.x}${p.y}`).join(' ')} data-solution={solution}>
            {Array.from({ length: W * H }, (_, c) => free[c] === -1 && <span key={c} className="hr-hole" style={at(c % W, Math.floor(c / W), 1, 1)} />)}
            {targets.map((t) => (
              <button key={`${t.x},${t.y}`} type="button" className="hr-target" style={at(t.x, t.y, SIZE[ps[picked!].k][0], SIZE[ps[picked!].k][1])} onClick={() => commit(picked!, t.x, t.y)} aria-label={`Move here`} />
            ))}
            {tip && <span className="hr-ghost" style={at(tip.x, tip.y, SIZE[ps[tip.i].k][0], SIZE[ps[tip.i].k][1])} aria-hidden="true" />}
            <span className="hr-gap" aria-hidden="true" />
            {ps.map((p, i) => {
              const [w, hh] = SIZE[p.k]
              const pos = drag?.i === i ? drag : p
              return (
                <button
                  key={i}
                  type="button"
                  className={`hr-piece hr-piece--${p.k}${drag?.i === i ? ' is-drag' : ''}${picked === i ? ' is-picked' : ''}${tip?.i === i ? ' is-tip' : ''}${shake === i ? ' is-shake' : ''}${won && p.k === 'B' ? ' is-out' : ''}`}
                  style={at(pos.x, pos.y, w, hh)}
                  onPointerDown={(e) => down(e, i)}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={() => { grab.current = null; setDrag(null) }}
                  onKeyDown={(e) => key(e, i)}
                  aria-label={`${NAMES[p.k]}, column ${p.x + 1}, row ${p.y + 1}`}
                  disabled={won}
                >
                  <span className="hr-face pz-wood" aria-hidden="true">{p.k === 'B' && <span className="hr-seal">★</span>}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <MovesLine moves={moves} par={level.par} />
      <PuzzleControls
        onUndo={() => { h.undo(); setPicked(null); setTip(null) }}
        onRestart={() => { h.restart(); setPicked(null); setTip(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const t = hintFrom(ps)
          if (!t) return false
          setTip(t)
          setPicked(null)
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Drag a block, or tap it. Moving the same block again straight away doesn’t count as another move.</p>}
    </>
  )
}

export default function HuarongPass() {
  return <PuzzleGame game={game} levels={levels} daily={dailyLevel} par={(l) => l.par} name={(l) => l.name} Board={Board} />
}
