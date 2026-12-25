import { useRef, useState } from 'react'
import { getGame } from './registry'
import { bestNext, canJump, count, countMoves, dailyLevel, done, doJump, GEOS, has, hintFor, levelOf, Solver, wayJumps, type Geo, type Level } from './peg-solitaire/pegs'
import { LEVELS } from './peg-solitaire/levels'
import { dateKey } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../shell/puzzle/board'
import './peg-solitaire.css'

const game = getGame('peg-solitaire')
const levels = LEVELS.map(levelOf).map((l, i) => (i === 0 && !l.name ? { ...l, name: 'First jump' } : l))
const BOARD_NAME = { E: 'English board', F: 'French board', T: 'triangle' }

/** Where each hole is drawn (board units: one hole apart). */
function placeOf(g: Geo, i: number): [number, number] {
  const [a, b] = g.holes[i]
  return g.id === 'T' ? [2.5 + (b - a / 2), 0.62 + a * 0.866] : [a + 0.5, b + 0.5]
}
const ROWS = 'ABCDEFG'
function holeName(g: Geo, i: number) {
  const [a, b] = g.holes[i]
  return g.id === 'T' ? `row ${a + 1}, hole ${b + 1}` : `${ROWS[a]}${b + 1}`
}

type Step = { p: number; ids: number[]; from: number; to: number }
const startStep = (lv: Level): Step => {
  const g = GEOS[lv.b]
  let n = 0
  return { p: lv.p, ids: g.holes.map((_, i) => (has(lv.p, i) ? n++ : -1)), from: -1, to: -1 }
}
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const g = GEOS[level.b]
  const h = useHistory<Step>(runKey, () => startStep(level))
  const { p, ids } = h.state
  const made = h.history.slice(1).map((s) => ({ from: s.from, to: s.to }))
  const moves = countMoves(made)
  const won = done(p, level.end)
  const [sel, setSel] = useState<number | null>(null)
  const [tip, setTip] = useState<number[] | null>(null)
  const [msg, setMsg] = useState('')
  const [drag, setDrag] = useState<{ i: number; x: number; y: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const grab = useRef<{ i: number; x0: number; y0: number; moved: boolean } | null>(null)
  const solver = useRef<Solver | null>(null)
  const reported = useRef(won)
  // Test mode only: the jumps of a shortest way from the start, for the end-to-end test to follow.
  const [solution] = useState(() => {
    if (!load<boolean>('test-solutions', false) || h.moves !== 0) return undefined
    if (level.way) return JSON.stringify(wayJumps(level.way).map((j) => [j.from, j.to]))
    const s = new Solver(g, level.end)
    const out: number[][] = []
    let q = level.p, at = -1
    for (let b = bestNext(q, g, level.end, at, s); b; b = bestNext(q, g, level.end, at, s)) {
      for (let k = 1; k < b.path.length; k++) out.push([b.path[k - 1], b.path[k]])
      for (let k = 1; k < b.path.length; k++) q = doJump(q, g.jumps.find((j) => j[0] === b.path[k - 1] && j[2] === b.path[k])!)
      at = b.path[b.path.length - 1]
    }
    return JSON.stringify(out)
  })

  const targetsOf = (i: number) => g.from[i].map((k) => g.jumps[k]).filter((j) => canJump(p, j))
  const canMove = (i: number) => has(p, i) && targetsOf(i).length > 0
  const stuck = !won && !g.jumps.some((j) => canJump(p, j))

  function jump(a: number, c: number) {
    const j = g.jumps.find((x) => x[0] === a && x[2] === c && canJump(p, x))
    if (!j) return false
    const next = doJump(p, j)
    const nids = ids.slice()
    nids[c] = ids[a]; nids[a] = -1; nids[j[1]] = -1
    h.push({ p: next, ids: nids, from: a, to: c })
    feel.click()
    setTip(null)
    setMsg('')
    // Keep the peg picked up when it can jump again (a run of jumps is one move).
    const again = g.from[c].some((k) => canJump(next, g.jumps[k]))
    setSel(again ? c : null)
    if (done(next, level.end) && !reported.current) {
      reported.current = true
      setSel(null)
      setTimeout(() => feel.success(), 200)
      setTimeout(() => onSolved(countMoves([...made, { from: a, to: c }])), 700)
    } else if (count(next) === 1) {
      setMsg('One peg left, but not in the ringed hole. Undo and try another way.')
      feel.bad()
    } else if (!g.jumps.some((x) => canJump(next, x))) {
      setMsg('No jumps left. Undo, or start over.')
      feel.bad()
    }
    return true
  }
  function tapHole(i: number) {
    if (won) return
    if (has(p, i)) {
      if (sel === i) { setSel(null); return }
      if (!canMove(i)) { setSel(null); setMsg('That peg has no jump: it needs a peg beside it and an empty hole beyond.'); feel.bad(); return }
      setSel(i); setMsg(''); feel.tap()
      return
    }
    if (sel != null && jump(sel, i)) return
    if (sel != null) { setMsg('The peg can’t jump there.'); feel.bad() }
  }
  function svgPoint(e: React.PointerEvent): [number, number] {
    const m = svgRef.current!.getScreenCTM()!.inverse()
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return [pt.x, pt.y]
  }
  function down(e: React.PointerEvent, i: number) {
    if (won || !has(p, i)) return
    e.stopPropagation()
    svgRef.current!.setPointerCapture(e.pointerId)
    const [x, y] = svgPoint(e)
    grab.current = { i, x0: x, y0: y, moved: false }
  }
  function move(e: React.PointerEvent) {
    const gr = grab.current
    if (!gr) return
    const [x, y] = svgPoint(e)
    if (!gr.moved && Math.hypot(x - gr.x0, y - gr.y0) > 0.25 && canMove(gr.i)) { gr.moved = true; setSel(gr.i) }
    if (gr.moved) setDrag({ i: gr.i, x, y })
  }
  function up(e: React.PointerEvent) {
    const gr = grab.current
    grab.current = null
    setDrag(null)
    if (!gr) return
    if (!gr.moved) { tapHole(gr.i); return }
    const [x, y] = svgPoint(e)
    const t = targetsOf(gr.i).map((j) => j[2]).find((c) => { const [cx, cy] = placeOf(g, c); return Math.hypot(cx - x, cy - y) < 0.6 })
    if (t != null) jump(gr.i, t)
    else feel.bad()
  }
  function key(e: React.KeyboardEvent, i: number) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapHole(i); return }
    const d = ARROWS[e.key]
    if (!d || g.id === 'T' || !has(p, i)) return
    e.preventDefault()
    const [x, y] = g.holes[i]
    const c = g.holes.findIndex(([a, b]) => a === x + 2 * d[0] && b === y + 2 * d[1])
    if (c < 0 || !jump(i, c)) feel.bad()
    else requestAnimationFrame(() => (svgRef.current?.querySelector(`[data-hole="${c}"]`) as SVGElement | null)?.focus())
  }
  function showHint() {
    if (!solver.current) solver.current = new Solver(g, level.end, 400_000)
    let r: ReturnType<typeof hintFor>
    try { r = hintFor(level, p, made, solver.current) } catch { solver.current = null; r = hintFor(level, p, made) }
    if (r === null) { setMsg('There’s no way to one peg from here. Undo a few moves.'); setTip(null); return }
    if (r === undefined) { setMsg('Too many pegs to work out a hint from here. Try Undo, or a few more jumps.'); return false }
    setTip(r.path)
    setSel(r.path[0])
    setMsg(r.path.length > 2 ? `Jump this peg, then keep going with it (${r.path.length - 1} jumps, one move).` : 'Jump this peg into the marked hole.')
  }

  const targets = sel != null && !won ? targetsOf(sel).map((j) => j[2]) : []
  const removed = h.history.length > 1 ? h.history[h.history.length - 2] : null
  const lastOver = removed ? g.jumps.find((j) => j[0] === h.state.from && j[2] === h.state.to)?.[1] : undefined
  const isT = g.id === 'T'
  const vb = isT ? '-0.75 -0.8 6.5 5.7' : '-0.55 -0.55 8.1 8.1'
  const left = count(p)

  return (
    <>
      <p className="small center ps-goal" style={{ margin: '0 0 var(--space-2)' }}>
        {level.end >= 0 ? <>Leave one peg, in the <span className="ps-ring-mark" aria-hidden="true" /> ringed hole ({holeName(g, level.end)}).</> : 'Leave one peg, anywhere.'}
      </p>
      <div className={`ps-wrap${isT ? ' is-tri' : ''}`}>
        <svg
          ref={svgRef}
          className={`ps-svg${won ? ' is-won' : ''}`}
          viewBox={vb}
          role="group"
          aria-label={`${BOARD_NAME[g.id]} with ${left} pegs. Pick a peg, then the hole to jump into.`}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => { grab.current = null; setDrag(null) }}
          data-pegs={p.toString(36)}
          data-solution={solution}
        >
          <defs>
            <radialGradient id="ps-wood" cx="45%" cy="40%" r="65%">
              <stop offset="0" style={{ stopColor: 'var(--pz-wood)' }} />
              <stop offset="1" style={{ stopColor: 'var(--pz-wood-2)' }} />
            </radialGradient>
            <radialGradient id="ps-brass" cx="35%" cy="30%" r="70%">
              <stop offset="0" stopColor="#fff6cf" />
              <stop offset=".35" stopColor="#e6bd52" />
              <stop offset=".8" stopColor="#a5771b" />
              <stop offset="1" stopColor="#6e4c0c" />
            </radialGradient>
          </defs>
          {isT
            ? <polygon className="ps-base ps-base--tri" points="2.5,-0.5 5.47,4.64 -0.47,4.64" />
            : <><circle className="ps-base" cx="3.5" cy="3.5" r="3.98" />{[1.2, 2.1, 2.9].map((r) => <circle key={r} className="ps-grain" cx="3.62" cy="3.4" r={r} />)}<circle className="ps-groove" cx="3.5" cy="3.5" r="3.72" /></>}
          {g.holes.map((_, i) => {
            const [x, y] = placeOf(g, i)
            return <circle key={`h${i}`} className="ps-hole" cx={x} cy={y} r="0.17" />
          })}
          {level.end >= 0 && <circle className="ps-ring" cx={placeOf(g, level.end)[0]} cy={placeOf(g, level.end)[1]} r="0.42" />}
          {tip && tip.length > 1 && <polyline className="ps-tip-path" points={tip.map((i) => placeOf(g, i).join(',')).join(' ')} />}
          {lastOver != null && removed && removed.ids[lastOver] >= 0 && (
            <g key={`gone${h.moves}`} className="ps-gone" style={{ transform: `translate(${placeOf(g, lastOver)[0]}px, ${placeOf(g, lastOver)[1]}px)` }} aria-hidden="true">
              <circle r="0.36" fill="url(#ps-brass)" />
            </g>
          )}
          {g.holes.map((_, i) => {
            if (ids[i] < 0) return null
            const [x, y] = drag?.i === i ? [drag.x, drag.y] : placeOf(g, i)
            return (
              <g
                key={ids[i]}
                className={`ps-peg${sel === i ? ' is-sel' : ''}${drag?.i === i ? ' is-drag' : ''}${tip?.[0] === i ? ' is-tip' : ''}${won ? ' is-last' : ''}${h.state.to === i ? ' is-moved' : ''}`}
                style={{ transform: `translate(${x}px, ${y}px)` }}
                role="button"
                tabIndex={won ? -1 : 0}
                data-hole={i}
                aria-label={`Peg at ${holeName(g, i)}${sel === i ? ', picked up' : ''}`}
                aria-pressed={sel === i}
                onPointerDown={(e) => down(e, i)}
                onKeyDown={(e) => key(e, i)}
              >
                <circle className="ps-hit" r="0.5" />
                <ellipse className="ps-shadow" cx="0.05" cy="0.12" rx="0.36" ry="0.3" />
                <circle className="ps-ball" r="0.36" fill="url(#ps-brass)" />
              </g>
            )
          })}
          {targets.map((c) => {
            const [x, y] = placeOf(g, c)
            return (
              <g key={`t${c}`} className={`ps-target${tip?.[1] === c ? ' is-tip' : ''}`} role="button" tabIndex={0} data-hole={c} aria-label={`Jump to ${holeName(g, c)}`} onClick={() => jump(sel!, c)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(sel!, c) } }} transform={`translate(${x} ${y})`}>
                <circle r="0.46" />
              </g>
            )
          })}
        </svg>
      </div>
      <p className="small center ps-msg" role="status">{msg || (stuck ? 'No jumps left. Undo, or start over.' : '\u00a0')}</p>
      <MovesLine moves={moves} par={level.par}>{` · ${left} ${left === 1 ? 'peg' : 'pegs'} left`}</MovesLine>
      <PuzzleControls
        onUndo={() => { h.undo(); setSel(null); setTip(null); setMsg('') }}
        onRestart={() => { h.restart(); setSel(null); setTip(null); setMsg('') }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(showHint)}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Drag a peg over its neighbour into an empty hole, or tap the peg and then the hole. Jumping the same peg again straight away is still one move.</p>}
    </>
  )
}

export default function PegSolitaire() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day) => dailyLevel(dateKey(day), (day.getDay() + 6) % 7)}
      par={(l) => l.par}
      name={(l) => l.name}
      Board={Board}
    />
  )
}
