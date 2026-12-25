import { useRef, useState } from 'react'
import { getGame } from './registry'
import { dailyBoard, DIRS, faces, hintFrom, isWall, numberAt, parse, solve, solved, START_DIE, step, STEP, whyNot, type Dir, type Pos } from './rolling-die/die'
import { LEVELS } from './rolling-die/levels'
import { dateKey } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './rolling-die.css'

const game = getGame('rolling-die')
type Level = { rows: string; par: number; face: number; name?: string }
const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']
const levels: Level[] = LEVELS.map(([rows, par, face], i) => ({ rows, par, face, name: i === 0 ? 'First rolls' : face !== 6 ? `${WORDS[face]} on top` : undefined }))

const KEYS: Record<string, Dir> = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E' }
const WAY: Record<Dir, string> = { N: 'up', S: 'down', E: 'right', W: 'left' }
const ARROW: Record<Dir, string> = { N: '↑', S: '↓', E: '→', W: '←' }
/** The face that comes up when rolling each way. */
const upNext = (p: Pos, d: Dir) => { const f = faces(p.d); return d === 'N' ? f.south : d === 'S' ? f.north : d === 'E' ? f.west : f.east }
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
function Pips({ n, className }: { n: number; className: string }) {
  return <span className={className} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[n].includes(i) ? 'on' : undefined} />)}</span>
}

type Step = { at: number; t: number; s: number; e: number; dir?: Dir }
const posOf = (st: Step): Pos => ({ at: st.at, d: { t: st.t, s: st.s, e: st.e } })

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const b = parse(level.rows, level.face)
  const h = useHistory<Step>(runKey, () => ({ at: b.start, ...START_DIE }))
  const p = posOf(h.state)
  const won = solved(b, p)
  const [why, setWhy] = useState('')
  const [shake, setShake] = useState(0)
  const [tip, setTip] = useState<Dir | null>(null)
  const [animate, setAnimate] = useState(false)
  const reported = useRef(won)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  const swiped = useRef(false)
  // Test mode only: the solver's rolls from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? solve(b)?.path.join('') : undefined))

  function go(dir: Dir) {
    if (won) return
    const q = step(b, p, dir)
    if (!q) {
      setWhy(whyNot(b, p, dir))
      setShake((x) => x + 1)
      setAnimate(false)
      feel.bad()
      return
    }
    h.push({ at: q.at, ...q.d, dir })
    setAnimate(true)
    setWhy('')
    setTip(null)
    feel.click()
    if (solved(b, q) && !reported.current) {
      reported.current = true
      setTimeout(() => feel.success(), 280)
      setTimeout(() => onSolved(h.moves + 1), 700)
    }
  }
  function tapCell(i: number) {
    if (swiped.current) { swiped.current = false; return }
    const dx = (i % b.w) - (p.at % b.w), dy = Math.floor(i / b.w) - Math.floor(p.at / b.w)
    const dir = DIRS.find((d) => STEP[d][0] === dx && STEP[d][1] === dy)
    if (dir) go(dir)
    else if (i !== p.at) { setWhy('Tap a square right next to the die, or swipe.'); feel.bad() }
  }
  function onKey(e: React.KeyboardEvent) {
    const d = KEYS[e.key]
    if (!d) return
    e.preventDefault()
    go(d)
  }
  function down(e: React.PointerEvent) { swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; swiped.current = false }
  function up(e: React.PointerEvent) {
    const s = swipe.current
    swipe.current = null
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return // a tap: the square's own click handles it
    swiped.current = true
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : (dy > 0 ? 'S' : 'N'))
  }
  const last = h.state.dir
  const f = faces(p.d)
  const x = p.at % b.w, y = Math.floor(p.at / b.w)
  const near = new Map(DIRS.map((d) => [(y + STEP[d][1]) * b.w + x + STEP[d][0], d] as const).filter(([, d]) => step(b, p, d)))
  const label = (i: number) => {
    const where = `row ${Math.floor(i / b.w) + 1}, column ${(i % b.w) + 1}`
    const what = isWall(b, i) ? 'wall' : numberAt(b, i) ? `number ${numberAt(b, i)}` : i === b.goal ? `goal, needs ${b.face} on top` : 'blank'
    return `${what}, ${where}${i === p.at ? ', the die is here' : near.has(i) ? `, roll ${WAY[near.get(i)!]}` : ''}`
  }
  const aspect = b.w / b.h

  return (
    <>
      <p className="rd-goal small center" style={{ margin: '0 0 var(--space-2)' }}>
        Reach <span className="rd-goal-mark" aria-hidden="true" /> the goal with <strong>{b.face}</strong> on top.
      </p>
      <div className="rd-play">
      <div className="rd-wrap" style={{ '--aspect': aspect } as React.CSSProperties}>
        <div className="pz-tray rd-tray">
          <div
            className={`rd-board${won ? ' is-won' : ''}`}
            style={{ '--w': b.w, '--h': b.h } as React.CSSProperties}
            role="application"
            tabIndex={0}
            aria-label={`Board ${b.w} squares wide and ${b.h} tall. The die has ${f.top} on top. Use the arrow keys to roll it, swipe, or tap a square next to it.`}
            onKeyDown={onKey}
            onPointerDown={down}
            onPointerUp={up}
            onPointerCancel={() => { swipe.current = null }}
            data-pos={`${p.at}:${p.d.t}${p.d.s}${p.d.e}`}
            data-solution={solution}
          >
            {b.cells.map((c, i) => {
              const n = numberAt(b, i)
              const kind = c === '#' ? 'wall' : n ? 'num' : i === b.goal ? 'goal' : 'blank'
              return (
                <button
                  key={i}
                  type="button"
                  tabIndex={-1}
                  className={`rd-cell rd-cell--${kind}${near.has(i) && !won ? ' is-near' : ''}${tip && near.get(i) === tip ? ' is-tip' : ''}`}
                  onClick={() => tapCell(i)}
                  aria-label={label(i)}
                  disabled={c === '#'}
                >
                  {n ? <Pips n={n} className="rd-pips" /> : kind === 'goal' ? <span className="rd-ring" aria-hidden="true">{b.face}</span> : null}
                </button>
              )
            })}
            <div className="rd-die" style={{ left: `calc(${x} * (var(--cell) + var(--gap)))`, top: `calc(${y} * (var(--cell) + var(--gap)))` }} aria-hidden="true">
              <div key={`${h.moves}:${shake}`} className={`rd-roll${animate && last ? ` rd-roll--${last}` : shake ? ' is-shake' : ''}`}>
                <div className="rd-cube">
                  <Pips n={f.top} className="rd-face rd-face--top" />
                  <Pips n={f.bottom} className="rd-face rd-face--bottom" />
                  <Pips n={f.north} className="rd-face rd-face--north" />
                  <Pips n={f.south} className="rd-face rd-face--south" />
                  <Pips n={f.east} className="rd-face rd-face--east" />
                  <Pips n={f.west} className="rd-face rd-face--west" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="rd-next" aria-label={`Rolling up brings ${upNext(p, 'N')} on top, down ${upNext(p, 'S')}, left ${upNext(p, 'W')}, right ${upNext(p, 'E')}.`}>
        {DIRS.map((d) => (
          <button key={d} type="button" className={`rd-next-${d}${tip === d ? ' is-tip' : ''}`} onClick={() => go(d)} disabled={won} aria-label={`Roll ${WAY[d]}: ${upNext(p, d)} comes up`}>
            <span aria-hidden="true">{ARROW[d]} {upNext(p, d)}</span>
          </button>
        ))}
        <span className="rd-next-top" aria-hidden="true">{f.top}</span>
      </div>
      </div>
      <p className="small center rd-why" role="status">{why || '\u00a0'}</p>
      <MovesLine moves={h.moves} par={level.par} unit={['roll', 'rolls']} />
      <PuzzleControls
        onUndo={() => { h.undo(); setAnimate(false); setWhy(''); setTip(null) }}
        onRestart={() => { h.restart(); setAnimate(false); setWhy(''); setTip(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const d = hintFrom(b, p)
          if (!d) return false
          setTip(d)
          setWhy(`Roll ${WAY[d]}.`)
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Swipe, use the arrow keys, or tap a square beside the die. The arrows show what comes up.</p>}
    </>
  )
}

export default function RollingDie() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day): Level => { const m = dailyBoard(dateKey(day), (day.getDay() + 6) % 7); return { rows: m.rows, par: m.par, face: m.face } }}
      par={(l) => l.par}
      unit={['roll', 'rolls']}
      name={(l) => l.name}
      Board={Board}
    />
  )
}
