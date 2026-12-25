import { useRef, useState } from 'react'
import { getGame } from './registry'
import { cubeCount, dailyLevel, GO, MOVES, ORIENTS, hintFrom, shown, sidesDone, solved, start, turn, wayFrom, type Level, type Move } from './four-cubes/cubes'
import { LEVELS } from './four-cubes/levels'
import { dateKey, seededRandom } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './four-cubes.css'

const game = getGame('four-cubes')
const NAMES: Record<number, string> = { 1: 'Two cubes', 5: 'Three cubes', 12: 'Four cubes', 28: 'The classic four' }
const levels: (Level & { par: number })[] = LEVELS.map(([cubes, par], i) => ({ cubes, par, name: NAMES[i + 1] }))
const COLOURS = ['red circle', 'blue square', 'gold triangle', 'green diamond']
const SIDE = ['A', 'B', 'C', 'D']
const UNIT: [string, string] = ['turn', 'turns']

/** The direction of each place's outward face, x right, y down, z towards you. */
const NORMAL = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0], [0, 1, 0]]
/** A cube's turn as a CSS matrix: where its right, bottom and front faces now point. */
function matrix(o: number): string {
  const at = (f: number) => NORMAL[ORIENTS[o].indexOf(f)]
  const [x, y, z] = [at(1), at(5), at(0)]
  return `matrix3d(${x[0]},${x[1]},${x[2]},0,${y[0]},${y[1]},${y[2]},0,${z[0]},${z[1]},${z[2]},0,0,0,0,1)`
}
const mod4 = (v: number) => ((v % 4) + 4) % 4
/**
 * A move as you see it, with the stack turned `view` quarter-turns to the left, as a move of the
 * stack's own places (the side you see in front is side `view`).
 */
function asStack(m: Move, view: number): Move {
  const v = mod4(view)
  const place = (p: number) => (p < 4 ? (p + v) % 4 : p)
  const want: number[] = []
  for (let p = 0; p < 6; p++) want[place(p)] = place(GO[m][p])
  return MOVES.find((k) => GO[k].every((x, p) => x === want[p]))!
}
const asView = (m: Move, view: number) => MOVES.find((k) => asStack(k, view) === m)!

const PAD: { m: Move; label: string; icon: string; key: string }[] = [
  { m: 'left', label: 'Turn left', icon: '↶', key: '←' },
  { m: 'back', label: 'Tip back', icon: '⤒', key: '↑' },
  { m: 'right', label: 'Turn right', icon: '↷', key: '→' },
  { m: 'leanL', label: 'Lean left', icon: '⟲', key: 'Q' },
  { m: 'fwd', label: 'Tip forward', icon: '⤓', key: '↓' },
  { m: 'leanR', label: 'Lean right', icon: '⟳', key: 'E' },
]
const KEYS: Record<string, Move> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'back', ArrowDown: 'fwd', q: 'leanL', Q: 'leanL', e: 'leanR', E: 'leanR' }

function Symbols() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <circle id="fc-s0" cx="12" cy="12" r="7" />
        <rect id="fc-s1" x="5.5" y="5.5" width="13" height="13" rx="1.5" />
        <path id="fc-s2" d="M12 4 L20.5 19 H3.5 Z" />
        <path id="fc-s3" d="M12 3 L21 12 L12 21 L3 12 Z" />
      </defs>
    </svg>
  )
}
const Mark = ({ c }: { c: number }) => <svg viewBox="0 0 24 24" className="fc-mark" aria-hidden="true"><use href={`#fc-s${c}`} /></svg>

function Board({ level, runKey, onSolved, hint }: BoardProps<Level & { par?: number }>) {
  const n = cubeCount(level)
  const h = useHistory<number[]>(runKey, () => start(level))
  const os = h.state
  const won = solved(level, os)
  const [view, setView] = useState(0)
  const [sel, setSel] = useState(0)
  const [tip, setTip] = useState<{ cube: number; move: Move } | null>(null)
  const reported = useRef(won)
  const grab = useRef<{ i: number; x: number; y: number; id: number } | null>(null)
  const done = sidesDone(level, os)
  const par = level.par ?? wayFrom(level, start(level)).length
  // Test mode only: the solver's way from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify(wayFrom(level, os).map((s) => [s.cube, s.move])) : undefined))

  function move(i: number, m: Move) {
    if (won) return
    const next = [...os]
    next[i] = turn(os[i], asStack(m, view))
    h.push(next)
    setSel(i)
    setTip(null)
    feel.click()
    if (solved(level, next) && !reported.current) {
      reported.current = true
      feel.success()
      setView((v) => v + 4) // a last turn round to show every side
      setTimeout(() => onSolved(h.moves + 1), 700)
    }
  }
  function down(e: React.PointerEvent, i: number) {
    if (won) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    grab.current = { i, x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  function up(e: React.PointerEvent) {
    const g = grab.current
    grab.current = null
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (Math.hypot(dx, dy) < 14) { setSel(g.i); feel.tap(); return }
    move(g.i, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : 'fwd')
  }
  function key(e: React.KeyboardEvent, i: number) {
    const m = KEYS[e.key]
    if (m) { e.preventDefault(); move(i, m) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(i); feel.tap() }
  }
  function look(d: number) {
    setView((v) => v + d)
    feel.tap()
  }
  const tipView = tip ? asView(tip.move, view) : null
  const front = mod4(view)
  const describe = (i: number) => shown(level, i, os[i]).slice(0, 4).map((c, s) => `${SIDE[s]} ${COLOURS[c]}`).join(', ')

  return (
    <>
      <Symbols />
      <div className="fc-play">
      <div className={`pz-tray fc-tray${won ? ' is-won' : ''}`} style={{ '--fc-n': n } as React.CSSProperties}>
        <div className="fc-stage">
          <div className="fc-scene" aria-hidden="true">
            <div className="fc-stack" style={{ transform: `rotateX(-20deg) rotateY(${-28 - 90 * view}deg)` }} data-state={os.join(',')} data-solution={solution}>
              {os.map((o, i) => (
                <div key={i} className={`fc-slot${sel === i && !won ? ' is-sel' : ''}${tip?.cube === i ? ' is-tip' : ''}`} style={{ transform: `translateY(calc(${i - (n - 1) / 2} * var(--fc-s)))` }}>
                  <div className="fc-cube" style={{ transform: matrix(o) }}>
                    {[0, 1, 2, 3, 4, 5].map((f) => {
                      const c = Number(level.cubes[i * 6 + f])
                      return <div key={f} className={`fc-face fc-p${f} fc-c${c}`}><Mark c={c} /></div>
                    })}
                  </div>
                </div>
              ))}
              <div className="fc-base" style={{ transform: `translateY(calc(${n / 2} * var(--fc-s) + 6px))` }}>
                {[0, 1, 2, 3].map((s) => <div key={s} className={`fc-plate fc-p${s}`}><span>{SIDE[s]}</span></div>)}
                <div className="fc-plate fc-p4" />
              </div>
            </div>
          </div>
          <div className="fc-hits">
            {os.map((_, i) => (
              <div
                key={i}
                role="button"
                tabIndex={0}
                className={`fc-hit${sel === i ? ' is-sel' : ''}`}
                aria-label={`Cube ${i + 1} of ${n}, from the top${sel === i ? ', picked' : ''}: sides ${describe(i)}. Drag or use the arrow keys to turn it.`}
                onPointerDown={(e) => down(e, i)}
                onPointerUp={up}
                onPointerCancel={() => { grab.current = null }}
                onKeyDown={(e) => key(e, i)}
              />
            ))}
          </div>
        </div>
        <div className="fc-strip" role="img" aria-label={`The four sides: ${[0, 1, 2, 3].map((s) => `side ${SIDE[s]} ${done[s] ? 'has every colour' : 'not yet'}`).join(', ')}.`}>
          {[0, 1, 2, 3].map((s) => (
            <div key={s} className={`fc-col${done[s] ? ' is-done' : ''}${s === front ? ' is-front' : ''}`}>
              <span className="fc-head">{SIDE[s]}<b>{done[s] ? '✓' : '\u00a0'}</b></span>
              {os.map((o, i) => { const c = shown(level, i, o)[s]; return <span key={i} className={`fc-cell fc-c${c}`}><Mark c={c} /></span> })}
            </div>
          ))}
          <span className="fc-you">Side {SIDE[front]} faces you</span>
        </div>
      </div>
      <div className="fc-look">
        <button type="button" className="fc-lookkey" onClick={() => look(1)} aria-label="Turn the whole stack left (free)">↶</button>
        <span className="small">Turn the stack (free)</span>
        <button type="button" className="fc-lookkey" onClick={() => look(-1)} aria-label="Turn the whole stack right (free)">↷</button>
      </div>
      {!won && (
        <div className="fc-pad" role="group" aria-label={`Turn cube ${sel + 1}`}>
          <span className="fc-pad-title small">Cube {sel + 1} {n > 1 ? `of ${n}` : ''}</span>
          {PAD.map((p) => (
            <button key={p.m} type="button" className={`fc-key fc-k-${p.m}${tipView === p.m && tip?.cube === sel ? ' is-tip' : ''}`} onClick={() => move(sel, p.m)}>
              <span aria-hidden="true">{p.icon}</span> {p.label}
            </button>
          ))}
        </div>
      )}
      </div>
      <MovesLine moves={h.moves} par={par} unit={UNIT} />
      <PuzzleControls
        onUndo={() => { h.undo(); setTip(null) }}
        onRestart={() => { h.restart(); setTip(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const t = hintFrom(level, os)
          if (!t) return false
          setTip(t)
          setSel(t.cube)
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Make every side, A to D, show each colour once. Tap a cube to pick it, or drag across it to roll it.</p>}
    </>
  )
}

export default function FourCubes() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day) => dailyLevel(seededRandom(`four-cubes:${dateKey(day)}`), (day.getDay() + 6) % 7)}
      par={(l) => (l as { par?: number }).par ?? wayFrom(l, start(l)).length}
      name={(l) => l.name ?? `${cubeCount(l)} cubes`}
      unit={UNIT}
      Board={Board}
    />
  )
}
