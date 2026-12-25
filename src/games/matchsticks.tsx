import { useEffect, useRef, useState } from 'react'
import { getGame } from './registry'
import { apply, dailyLevel, goalText, hintFrom, isSolved, layoutOf, parseLevel, readEq, solutions, solveSteps, used, type Level, type Step } from './matchsticks/sticks'
import { LEVELS, NAMES } from './matchsticks/levels'
import { dateKey, seededRandom } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './matchsticks.css'

const game = getGame('matchsticks')
const levels = LEVELS.map((c) => parseLevel(c, NAMES[c]))
const U = 100 // one match length in drawing units
const PAD = 40

const has = (s: string, i: number) => s[i] === '1'
const plural = (n: number) => (n === 1 ? '1 match' : `${n} matches`)

/** A wooden match with a red head, lying from (0,0) along x; `flip` puts the head at the other end. */
function Match({ flip }: { flip: boolean }) {
  return (
    <g className="ms-match" transform={flip ? `translate(${U} 0) scale(-1 1)` : undefined}>
      <rect className="ms-stick" x={8} y={-5.5} width={U - 14} height={11} rx={4} />
      <rect className="ms-grain" x={22} y={-1.5} width={U - 40} height={2.4} rx={1.2} />
      <ellipse className="ms-head" cx={14} cy={0} rx={9} ry={7.4} />
      <ellipse className="ms-shine" cx={11} cy={-2.6} rx={3.6} ry={2} />
    </g>
  )
}

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const lay = layoutOf(level)
  const h = useHistory<string>(runKey, () => level.start)
  const s = h.state
  const won = isSolved(level, s)
  const n = used(level, s)
  const remove = level.kind === 'rm'
  const [lift, setLift] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ x: number; y: number; over: number | null } | null>(null)
  const [tip, setTip] = useState<Step | null>(null)
  const [say, setSay] = useState('')
  const [shake, setShake] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const grab = useRef<{ i: number; px: number; py: number; moved: boolean } | null>(null)
  const reported = useRef(won)
  const focusNext = useRef<string | null>(null) // keyboard: what to focus after this change
  useEffect(() => {
    if (focusNext.current) (svgRef.current?.querySelector(focusNext.current) as SVGElement | null)?.focus()
    focusNext.current = null
  })
  const sols = useRef<string[] | null>(null)
  const answers = () => (sols.current ??= solutions(level).all)
  // Test mode only: the solver's steps from the start, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) && h.moves === 0 ? JSON.stringify(solveSteps(level, answers()).map((st) => [st.from, st.to])) : undefined))

  // Taking away needs no room round the figure: show just the matches.
  const box = remove ? (() => {
    const at = lay.slots.filter((_, i) => has(level.start, i))
    const x0 = Math.min(...at.map((sl) => sl.x)), y0 = Math.min(...at.map((sl) => sl.y))
    return { x0, y0, w: Math.max(...at.map((sl) => sl.x + (sl.v ? 0 : 1))) - x0, h: Math.max(...at.map((sl) => sl.y + (sl.v ? 1 : 0))) - y0 }
  })() : { x0: 0, y0: 0, w: lay.width, h: lay.height }
  const centre = (i: number) => { const sl = lay.slots[i]; return { x: sl.x * U + (sl.v ? 0 : U / 2), y: sl.y * U + (sl.v ? U / 2 : 0) } }
  const flipOf = (i: number) => ((i * 7 + 3) % 5) < 2
  const empties = lay.slots.map((sl, i) => (!sl.fixed && !has(s, i) ? i : -1)).filter((i) => i >= 0)
  const removed = remove ? empties.filter((i) => has(level.start, i)) : []

  const full = () => `You’ve moved ${plural(level.k)} already: move ${level.k === 1 ? 'that one' : 'one of those'} again, or undo.`
  function bad(i: number | null, text: string) {
    setSay(text)
    feel.bad()
    if (i != null) { setShake(i); setTimeout(() => setShake(null), 320) }
  }
  function commit(st: Step) {
    const next = apply(s, st)
    if (used(level, next) > level.k) {
      bad(st.from, remove ? `That’s all ${plural(level.k)} taken away. Put one back, undo or start over.` : full())
      return
    }
    h.push(next)
    setLift(null)
    setTip(null)
    setSay('')
    feel.click()
    if (isSolved(level, next) && !reported.current) {
      reported.current = true
      feel.success()
      setTimeout(() => onSolved(h.moves + 1), 650)
    }
  }
  /** A press on a match: lift it (or take it away), or put a lifted one back down. */
  function pressMatch(i: number) {
    if (won) return
    if (lay.slots[i].fixed) { bad(i, 'The equals sign stays where it is.'); return }
    if (remove) { commit({ from: i, to: -1 }); return }
    if (lift === i) { setLift(null); feel.tap(); return }
    if (n >= level.k && has(level.start, i)) { bad(i, full()); return }
    setLift(i)
    setSay('')
    feel.tap()
  }
  function pressEmpty(i: number) {
    if (won) return
    if (remove) { if (has(level.start, i)) commit({ from: -1, to: i }); return }
    if (lift != null) commit({ from: lift, to: i })
  }

  function toUnits(e: React.PointerEvent) {
    const m = svgRef.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: p.x, y: p.y }
  }
  function nearest(x: number, y: number, list: number[], reach = 0.45 * U) {
    let best: number | null = null, bd = reach
    for (const i of list) { const c = centre(i); const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = i } }
    return best
  }
  function down(e: React.PointerEvent) {
    if (won || e.button > 0) return
    const { x, y } = toUnits(e)
    const matches = lay.slots.map((_, i) => (has(s, i) ? i : -1)).filter((i) => i >= 0)
    if (remove) {
      const i = nearest(x, y, [...matches, ...removed], 0.4 * U)
      if (i != null) { if (has(s, i)) pressMatch(i); else pressEmpty(i) }
      return
    }
    const m = nearest(x, y, matches, 0.32 * U)
    if (m != null && !lay.slots[m].fixed) {
      svgRef.current!.setPointerCapture(e.pointerId)
      grab.current = { i: m, px: e.clientX, py: e.clientY, moved: false }
      return
    }
    // Not on a match: a lifted match goes down at the nearest empty place.
    const spot = lift != null ? nearest(x, y, empties) : null
    if (spot != null) pressEmpty(spot)
    else if (m != null) pressMatch(m)
    else if (lift != null) { setLift(null); feel.tap() }
  }
  function move(e: React.PointerEvent) {
    const g = grab.current
    if (!g) return
    if (!g.moved && Math.hypot(e.clientX - g.px, e.clientY - g.py) < 8) return
    if (!g.moved) {
      if (n >= level.k && has(level.start, g.i)) { grab.current = null; bad(g.i, full()); return }
      g.moved = true
      setLift(g.i)
      feel.light()
    }
    const { x, y } = toUnits(e)
    const over = nearest(x, y, empties, 0.5 * U)
    if (over !== drag?.over) feel.light()
    setDrag({ x, y, over })
  }
  function up() {
    const g = grab.current
    grab.current = null
    if (!g) return
    if (!g.moved) { pressMatch(g.i); return }
    const over = drag?.over
    setDrag(null)
    if (over != null) commit({ from: g.i, to: over })
    else { setLift(null); feel.tap() }
  }
  function key(e: React.KeyboardEvent, act: () => void, then: string) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); focusNext.current = then }
    else if (e.key === 'Escape' && lift != null) { e.preventDefault(); focusNext.current = `.ms-at[data-slot="${lift}"]`; setLift(null) }
  }

  const reading = level.kind === 'eq' ? readEq(level.eq!, s).replace(/-/g, '−').split('').join(' ') : ''
  const notYet = !won && n >= level.k
  const status = say || (won ? (level.kind === 'eq' ? `Solved: ${reading}` : 'Solved!') : notYet ? `Not yet: that’s ${plural(level.k)} ${remove ? 'taken away' : 'moved'}. Undo or start over${remove ? ', or put one back' : `, or move ${level.k === 1 ? 'it' : 'one of those'} again`}.` : tip ? (tip.from < 0 ? 'Put a match back at the dashed place.' : tip.to < 0 ? 'Take away the glowing match.' : 'Move the glowing match to the dashed place.') : lift != null ? 'Now tap an empty place to put it down.' : '\u00a0')
  const describe = level.kind === 'eq' ? `Matches spelling ${reading}.` : `${plural([...s].filter((c) => c === '1').length)} on a ${level.w} by ${level.h} grid.`
  const showSlots = (lift != null && !remove) || remove

  return (
    <>
      <p className="ms-goal"><strong>{goalText(level)}</strong></p>
      <div className={`pz-tray ms-tray ms-tray--${level.kind === 'eq' ? 'eq' : 'sq'}`}>
        <svg
          ref={svgRef}
          className={`ms-svg${won ? ' is-won' : ''}${drag ? ' is-drag' : ''}`}
          viewBox={`${box.x0 * U - PAD} ${box.y0 * U - PAD} ${box.w * U + 2 * PAD} ${box.h * U + 2 * PAD}`}
          role="group"
          aria-label={`${describe} ${goalText(level)}. Tab to a match and press Enter to pick it up, then choose an empty place.`}
          data-state={s}
          data-solution={solution}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => { grab.current = null; setDrag(null) }}
        >
          {level.kind !== 'eq' && Array.from({ length: (level.w + 1) * (level.h + 1) }, (_, j) => (
            <circle key={`d${j}`} className="ms-dot" cx={(j % (level.w + 1)) * U} cy={Math.floor(j / (level.w + 1)) * U} r={4} />
          ))}
          {showSlots && (remove ? removed : empties).map((i) => {
            const sl = lay.slots[i]
            return (
              <g key={`e${i}`} className={`ms-slot${drag?.over === i ? ' is-over' : ''}${remove ? ' is-gone' : ''}`} transform={`translate(${sl.x * U} ${sl.y * U}) rotate(${sl.v ? 90 : 0})`}
                role="button" tabIndex={0} data-slot={i} aria-label={remove ? `Put back the match ${sl.name}` : `Empty place ${sl.name}`}
                onKeyDown={(e) => key(e, () => pressEmpty(i), `.ms-at[data-slot="${i}"]`)}>
                <rect x={6} y={-9} width={U - 12} height={18} rx={8} />
              </g>
            )
          })}
          {tip && tip.to >= 0 && (() => { const sl = lay.slots[tip.to]; return (
            <g className="ms-ghost" transform={`translate(${sl.x * U} ${sl.y * U}) rotate(${sl.v ? 90 : 0})`} aria-hidden="true"><rect x={4} y={-11} width={U - 8} height={22} rx={10} /></g>
          ) })()}
          {lay.slots.map((sl, i) => has(s, i) && (
            <g
              key={i}
              className={`ms-at${lift === i ? ' is-lift' : ''}${drag && lift === i ? ' is-dragging' : ''}${tip?.from === i ? ' is-tip' : ''}${shake === i ? ' is-shake' : ''}${sl.fixed ? ' is-fixed' : ''}`}
              transform={`translate(${sl.x * U} ${sl.y * U}) rotate(${sl.v ? 90 : 0})`}
              role="button"
              tabIndex={sl.fixed ? -1 : 0}
              data-slot={i}
              aria-pressed={remove || sl.fixed ? undefined : lift === i}
              aria-label={`${sl.fixed ? 'Fixed match' : 'Match'} ${sl.name}${remove ? ': take it away' : ''}`}
              onKeyDown={(e) => key(e, () => pressMatch(i), remove ? `.ms-slot[data-slot="${i}"]` : '.ms-slot')}
            >
              <rect className="ms-hit" x={0} y={-16} width={U} height={32} />
              <g className="ms-lifter"><Match flip={flipOf(i)} /></g>
            </g>
          ))}
          {drag && lift != null && (
            <g className="ms-held" transform={`translate(${drag.x} ${drag.y}) rotate(${lay.slots[lift].v ? 90 : 0}) translate(${-U / 2} 0)`} aria-hidden="true">
              <Match flip={flipOf(lift)} />
            </g>
          )}
        </svg>
      </div>
      {level.kind === 'eq' && <p className="small center ms-read" aria-hidden="true">{reading}</p>}
      <p className="small center ms-say" role="status">{status}</p>
      <MovesLine moves={n} unit={[`of ${plural(level.k)} ${remove ? 'taken away' : 'moved'}`, `of ${plural(level.k)} ${remove ? 'taken away' : 'moved'}`]} />
      <PuzzleControls
        onUndo={() => { h.undo(); setLift(null); setTip(null); setSay('') }}
        onRestart={() => { h.restart(); setLift(null); setTip(null); setSay('') }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const st = hintFrom(level, s, answers())
          if (!st && !won && h.moves) { setSay('From here it can’t be done: undo your last move.'); return }
          if (!st) return false
          setTip(st)
          setLift(null)
          setSay('')
        })}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>{remove ? 'Tap a match to take it away; tap its place to put it back.' : 'Drag a match to an empty place, or tap it and then tap the place.'} {level.kind === 'eq' ? 'A match can move within a digit, to another digit, or turn − into +.' : 'Squares of any size count, and every match must be part of one.'}</p>}
    </>
  )
}

export default function Matchsticks() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day) => dailyLevel(seededRandom(`matchsticks:${dateKey(day)}`), (day.getDay() + 6) % 7)}
      par={() => null}
      name={(l) => l.name}
      unit={['move', 'moves']}
      Board={Board}
    />
  )
}
