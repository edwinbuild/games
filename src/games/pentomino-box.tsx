import { useEffect, useRef, useState } from 'react'
import { getGame } from './registry'
import { anchor, area, coverage, dailyLevel, fits, flip, hintFor, parseBox, shape, solve, turn, type Box, type Cell, type Level, type Placement } from './pentomino-box/pento'
import { LEVELS } from './pentomino-box/levels'
import { dateKey } from '../shell/daily'
import { load } from '../shell/storage'
import { feel } from '../shell/feel'
import { PuzzleGame, type BoardProps } from '../shell/puzzle/PuzzleGame'
import { PuzzleControls, useHistory } from '../shell/puzzle/board'
import { Button } from '../ui/components'
import './pentomino-box.css'

const game = getGame('pentomino-box')
const levels: Level[] = LEVELS.map(([box, pieces, name]) => ({ box, pieces, name }))
const COLOR: Record<string, string> = {
  F: '#ee8b62', I: '#f3d046', L: '#62bd8f', N: '#6db4e6', P: '#c7a0d8', T: '#f07c70',
  U: '#4fcab2', V: '#f6b347', W: '#a6e3d5', X: '#f5a1b5', Y: '#9cc8ec', Z: '#dcc3a0',
}

/** A piece drawn as squares, with an outline round the whole shape and its letter in the middle. */
function PieceView({ l, cells, className, style }: { l: string; cells: Cell[]; className?: string; style?: React.CSSProperties }) {
  const set = new Set(cells.map(([x, y]) => `${x},${y}`))
  const w = Math.max(...cells.map((c) => c[0])) + 1, h = Math.max(...cells.map((c) => c[1])) + 1
  const [ax, ay] = anchor(cells)
  return (
    <span className={`pb-piece ${className ?? ''}`} style={{ '--pc': COLOR[l], width: `calc(var(--s) * ${w})`, height: `calc(var(--s) * ${h})`, ...style } as React.CSSProperties} aria-hidden="true">
      {cells.map(([x, y]) => {
        const e = [!set.has(`${x},${y - 1}`) && 't', !set.has(`${x + 1},${y}`) && 'r', !set.has(`${x},${y + 1}`) && 'b', !set.has(`${x - 1},${y}`) && 'l'].filter(Boolean).map((s) => ` e-${s}`).join('')
        return <i key={`${x},${y}`} className={`pb-sq${e}`} style={{ left: `calc(var(--s) * ${x})`, top: `calc(var(--s) * ${y})` }}>{x === ax && y === ay ? l : null}</i>
      })}
    </span>
  )
}

type Step = { pl: Placement[]; ori: number[] }
type Drag = { l: string; o: number; gx: number; gy: number; px: number; py: number; from: Placement | null; moved: boolean; sx: number; sy: number }
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

/** Where a piece goes when dropped on a square: held by its middle, or else any way that covers that square. */
function placeOn(b: Box, taken: boolean[], l: string, o: number, cx: number, cy: number, hold?: Cell): Placement | null {
  const cs = shape(l, o)
  const [ax, ay] = hold ?? anchor(cs)
  const first = { l, o, x: cx - ax, y: cy - ay }
  if (fits(b, first, taken)) return first
  let best: Placement | null = null, bd = Infinity
  for (const [sx, sy] of cs) {
    const pl = { l, o, x: cx - sx, y: cy - sy }
    const d = (pl.x - first.x) ** 2 + (pl.y - first.y) ** 2
    if (d < bd && fits(b, pl, taken)) { bd = d; best = pl }
  }
  return best
}

function Board({ level, runKey, onSolved, hint }: BoardProps<Level>) {
  const b = parseBox(level.box)
  const letters = [...level.pieces]
  const h = useHistory<Step>(runKey, () => ({ pl: [], ori: letters.map(() => 0) }))
  const { pl, ori } = h.state
  const cov = coverage(b, pl)
  const won = pl.length === letters.length && cov.filter(Boolean).length === area(b)
  const [sel, setSel] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [cursor, setCursor] = useState<Cell | null>(null)
  const [tip, setTip] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const boardRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)
  const reported = useRef(won)
  const oriOf = (l: string) => ori[letters.indexOf(l)]
  // Test mode only: one packing from the start, as (piece, flipped, turns, square to tap), for the end-to-end test.
  const [solution] = useState(() => {
    if (!load<boolean>('test-solutions', false) || h.moves !== 0) return undefined
    return JSON.stringify((solve(b, level.pieces) ?? []).map((p) => { const [ax, ay] = anchor(shape(p.l, p.o)); return [p.l, p.o >> 2, p.o & 3, p.x + ax, p.y + ay] }))
  })

  function commit(next: Placement[], nori = ori) {
    h.push({ pl: next, ori: nori })
    const c = coverage(b, next)
    if (next.length === letters.length && c.filter(Boolean).length === area(b) && !reported.current) {
      reported.current = true
      setSel(null); setCursor(null)
      setTimeout(() => feel.success(), 150)
      setTimeout(() => onSolved(h.moves + 1), 650)
    }
  }
  function place(p: Placement, without?: string) {
    const rest = pl.filter((q) => q.l !== p.l && q.l !== without)
    commit([...rest, p], ori.map((o, i) => (letters[i] === p.l ? p.o : o)))
    setSel(null); setTip(null); setMsg('')
    feel.click()
  }
  function takeOut(l: string, select = true) {
    commit(pl.filter((q) => q.l !== l))
    setSel(select ? l : null); setTip(null); setMsg('')
    feel.tap()
  }
  function reorient(l: string, f: (o: number) => number) {
    h.replace({ pl, ori: ori.map((o, i) => (letters[i] === l ? f(o) : o)) })
    feel.tap()
  }
  const takenWithout = (l?: string) => coverage(b, pl.filter((q) => q.l !== l)).map(Boolean)

  function tapSquare(x: number, y: number) {
    if (won) return
    const here = cov[y * b.w + x]
    if (!sel) {
      if (here) takeOut(here)
      else { setMsg('Pick a piece from the tray first, then tap where it goes.') }
      return
    }
    const p = placeOn(b, takenWithout(sel), sel, oriOf(sel), x, y)
    if (p) place(p)
    else { setMsg('It doesn’t fit there. Turn or flip it, or try another spot.'); feel.bad() }
  }
  // Pointer: press a piece (in the tray or the box); a short press is a tap, a longer move a drag.
  function down(e: React.PointerEvent, l: string, from: Placement | null) {
    if (won || e.button > 0) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const o = from ? from.o : oriOf(l)
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const cs = shape(l, o)
    const pw = Math.max(...cs.map((c) => c[0])) + 1, ph = Math.max(...cs.map((c) => c[1])) + 1
    // Which square of the piece is under the finger (the nearest one, if between squares).
    const fx = ((e.clientX - r.left) / r.width) * pw, fy = ((e.clientY - r.top) / r.height) * ph
    let g = cs[0], gd = Infinity
    for (const c of cs) { const d = (c[0] + 0.5 - fx) ** 2 + (c[1] + 0.5 - fy) ** 2; if (d < gd) { gd = d; g = c } }
    dragRef.current = { l, o, gx: g[0], gy: g[1], px: e.clientX, py: e.clientY, from, moved: false, sx: e.clientX, sy: e.clientY }
  }
  function move(e: React.PointerEvent) {
    const d = dragRef.current
    if (!d) return
    d.px = e.clientX; d.py = e.clientY
    if (!d.moved && Math.hypot(d.px - d.sx, d.py - d.sy) > 8) { d.moved = true; setSel(d.l); setMsg(''); feel.tap() }
    if (d.moved) setDrag({ ...d })
  }
  function cellUnder(px: number, py: number): Cell | null {
    const r = boardRef.current?.getBoundingClientRect()
    if (!r) return null
    const x = Math.floor(((px - r.left) / r.width) * b.w), y = Math.floor(((py - r.top) / r.height) * b.h)
    return x >= 0 && y >= 0 && x < b.w && y < b.h ? [x, y] : null
  }
  function up() {
    const d = dragRef.current
    dragRef.current = null
    setDrag(null)
    if (!d) return
    if (!d.moved) {
      // A tap: in the tray, pick the piece (or turn it if it's already picked); in the box, take it out.
      if (d.from) takeOut(d.l)
      else if (sel === d.l) reorient(d.l, turn)
      else { setSel(d.l); setTip(null); setMsg(''); feel.tap() }
      return
    }
    // The square under the middle of the held square.
    const at = cellUnder(d.px, d.py)
    if (!at) { if (d.from) takeOut(d.l, false); setSel(null); return }
    const p = placeOn(b, takenWithout(d.l), d.l, d.o, at[0], at[1], [d.gx, d.gy])
    if (p && (!d.from || p.x !== d.from.x || p.y !== d.from.y)) place(p)
    else if (!p) { setMsg('It doesn’t fit there.'); feel.bad() }
  }
  function boardKey(e: React.KeyboardEvent) {
    if (won || !sel) return
    const a = ARROWS[e.key]
    if (a) {
      e.preventDefault()
      const c = cursor ?? (() => { const i = cov.findIndex((v, j) => !v && b.open[j]); return [i % b.w, Math.floor(i / b.w)] as Cell })()
      setCursor([Math.min(b.w - 1, Math.max(0, c[0] + a[0])), Math.min(b.h - 1, Math.max(0, c[1] + a[1]))])
    } else if ((e.key === 'Enter' || e.key === ' ') && cursor) {
      e.preventDefault()
      tapSquare(cursor[0], cursor[1])
    }
  }
  // T turns and F flips the picked piece; Escape puts it down.
  useEffect(() => {
    if (!sel || won) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 't' || e.key === 'T') { e.preventDefault(); reorient(sel, turn) }
      else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); reorient(sel, flip) }
      else if (e.key === 'Escape') { setSel(null); setCursor(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  function showHint() {
    const r = hintFor(b, level.pieces, pl)
    if (!r) { setMsg('That took too long to work out. Try taking a piece out.'); return false }
    if ('remove' in r) {
      setTip(r.remove)
      setMsg(`The box can’t be finished with the ${r.remove} where it is: take it out.`)
      return
    }
    place(r.place)
    setTip(r.place.l)
    setMsg(`The ${r.place.l} fits there.`)
  }

  // The ghost: where the picked piece would go (under the mouse, or at the keyboard's square).
  const ghostAt = cursor
  const ghost = sel && ghostAt ? placeOn(b, takenWithout(sel), sel, oriOf(sel), ghostAt[0], ghostAt[1]) : null
  const tray = letters.filter((l) => !pl.some((q) => q.l === l))
  const cellPx = () => (boardRef.current ? boardRef.current.getBoundingClientRect().width / b.w : 40)
  const at = (x: number, y: number) => ({ left: `calc(var(--s) * ${x})`, top: `calc(var(--s) * ${y})` })

  return (
    <>
      <div className="pb-play" style={{ '--w': b.w, '--h': b.h } as React.CSSProperties}>
        <div className="pz-tray pb-box">
          <div
            ref={boardRef}
            className={`pb-board${won ? ' is-won' : ''}`}
            role="application"
            tabIndex={0}
            aria-label={`Box ${b.w} squares wide and ${b.h} tall, ${pl.length} of ${letters.length} pieces in. Pick a piece, then use the arrow keys and Enter to put it in; T turns it, F flips it.`}
            onKeyDown={boardKey}
            onBlur={() => setCursor(null)}
            onPointerMove={(e) => { if (sel && e.pointerType === 'mouse' && !dragRef.current) { const c = cellUnder(e.clientX, e.clientY); if (c && (!cursor || c[0] !== cursor[0] || c[1] !== cursor[1])) setCursor(c) } }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setCursor(null) }}
            data-placed={pl.map((p) => `${p.l}${p.o}${p.x},${p.y}`).join(' ')}
            data-solution={solution}
          >
            {b.open.map((open, i) => {
              const x = i % b.w, y = Math.floor(i / b.w)
              return open
                ? <button key={i} type="button" tabIndex={-1} className="pb-hole" style={at(x, y)} onClick={() => tapSquare(x, y)} aria-label={`Row ${y + 1}, column ${x + 1}${cov[i] ? `, ${cov[i]} piece` : ', empty'}`} data-x={x} data-y={y} />
                : <span key={i} className="pb-wall" style={at(x, y)} />
            })}
            {ghost && <PieceView l={ghost.l} cells={shape(ghost.l, ghost.o)} className="pb-ghost" style={at(ghost.x, ghost.y)} />}
            {sel && ghostAt && !ghost && <span className="pb-nofit" style={at(ghostAt[0], ghostAt[1])} />}
            {pl.map((p) => (
              <button
                key={p.l}
                type="button"
                className={`pb-placed${tip === p.l ? ' is-tip' : ''}${drag?.from?.l === p.l ? ' is-lifted' : ''}`}
                style={at(p.x, p.y)}
                onPointerDown={(e) => down(e, p.l, p)}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => { dragRef.current = null; setDrag(null) }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); takeOut(p.l) } }}
                aria-label={`${p.l} piece in the box. Press to take it out.`}
                disabled={won}
              >
                <PieceView l={p.l} cells={shape(p.l, p.o)} />
              </button>
            ))}
          </div>
        </div>
        <div className="pb-side">
          <div className="pb-tray" aria-label="Pieces to fit">
            {tray.length === 0 && !won && <p className="small muted" style={{ margin: 0 }}>Every piece is in.</p>}
            {tray.map((l) => (
              <button
                key={l}
                type="button"
                className={`pb-slot${sel === l ? ' is-sel' : ''}${tip === l ? ' is-tip' : ''}${drag?.l === l && !drag.from ? ' is-lifted' : ''}`}
                onPointerDown={(e) => down(e, l, null)}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => { dragRef.current = null; setDrag(null) }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (sel === l) reorient(l, turn); else { setSel(l); setMsg('') } } }}
                aria-label={`${l} piece${sel === l ? ', picked: press again to turn it' : ''}`}
                aria-pressed={sel === l}
                data-piece={l}
                disabled={won}
              >
                <PieceView l={l} cells={shape(l, oriOf(l))} />
              </button>
            ))}
          </div>
          {!won && (
            <div className="row pb-turn">
              <Button variant="secondary" disabled={!sel} onClick={() => sel && reorient(sel, turn)} hint="T">↻ Turn</Button>
              <Button variant="secondary" disabled={!sel} onClick={() => sel && reorient(sel, flip)} hint="F">⇋ Flip</Button>
            </div>
          )}
        </div>
      </div>
      {drag && (
        <PieceView l={drag.l} cells={shape(drag.l, drag.o)} className="pb-float" style={{ '--s': `${cellPx()}px`, left: drag.px - (drag.gx + 0.5) * cellPx(), top: drag.py - (drag.gy + 0.5) * cellPx() } as React.CSSProperties} />
      )}
      <p className="small center pb-msg" role="status">{msg || (sel ? `${sel} picked: tap the box where it goes, or drag it in.` : '\u00a0')}</p>
      <p className="small muted center pz-moves" aria-live="polite">{pl.length} of {letters.length} pieces in · your time counts</p>
      <PuzzleControls
        onUndo={() => { h.undo(); setSel(null); setTip(null); setMsg('') }}
        onRestart={() => { h.restart(); setSel(null); setTip(null); setMsg('') }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(showHint)}
      />
      {!won && <p className="small muted center" style={{ margin: 0 }}>Drag a piece into the box, or tap it and tap the box. Tap a picked piece to turn it; tap a piece in the box to take it out.</p>}
    </>
  )
}

export default function PentominoBox() {
  return (
    <PuzzleGame
      game={game}
      levels={levels}
      daily={(day) => dailyLevel(dateKey(day), (day.getDay() + 6) % 7)}
      par={() => null}
      name={(l) => l.name ?? (/^\d+x\d+$/.test(l.box) ? l.box.replace('x', '×') + ' box' : undefined)}
      Board={Board}
    />
  )
}
