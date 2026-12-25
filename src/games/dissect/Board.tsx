// The board every dissection puzzle shares: the figure's dark silhouette on felt, the pieces in a
// wooden tray beside or below it. Drag a piece onto the felt (it snaps gently: to the grid, or
// corner to corner), tap it to turn it, flip it with the Flip key, drag it off the felt to put it
// back. Solved when the pieces cover the silhouette and nothing else, however they are arranged.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { seededRandom } from '../../shell/daily'
import { feel } from '../../shell/feel'
import { load } from '../../shell/storage'
import type { BoardProps } from '../../shell/puzzle/PuzzleGame'
import { MovesLine, PuzzleControls, useHistory } from '../../shell/puzzle/board'
import { Button } from '../../ui/components'
import { boxOf, centroid, check, hintMove, oriented, outline, snapNudge, type DLevel, type PieceSet, type Place, type Pt } from './geom'
export type { DLevel } from './geom'
export { dlevel } from './geom'
import './dissect.css'

type Slot = { x: number; y: number }
type Layout = { zone: { x0: number; y0: number; x1: number; y1: number }; tray: { x0: number; y0: number; w: number; h: number }; vb: [number, number, number, number]; ts: number }

/** Lays the tray's pieces out in rows (in index order), at the largest scale up to `max` that fits. */
function pack(set: PieceSet, ps: Place[], idx: number[], w: number, h: number, max: number, gap: number): { slots: Map<number, Slot>; scale: number } {
  const boxes = idx.map((i) => boxOf([oriented(set.kinds[set.of[i]], ps[i].r, ps[i].f, set.steps)]))
  for (let s = max; ; s *= 0.92) {
    const slots = new Map<number, Slot>()
    let x = 0, y = 0, row = 0
    idx.forEach((i, n) => {
      const b = boxes[n], bw = (b.x1 - b.x0) * s, bh = (b.y1 - b.y0) * s
      if (x > 0 && x + bw > w) { x = 0; y += row + gap; row = 0 }
      slots.set(i, { x: x - b.x0 * s, y: y - b.y0 * s })
      x += bw + gap
      row = Math.max(row, bh)
    })
    const used = y + row
    if (used <= h || s < 0.05) {
      // Centre the rows' block in the tray.
      const dy = Number.isFinite(h) ? (h - used) / 2 : 0
      for (const v of slots.values()) v.y += dy
      return { slots, scale: s }
    }
  }
}

function startOf(level: DLevel, set: PieceSet): Place[] {
  const rnd = seededRandom(`dissect:${level.key}`)
  return set.of.map((k, i) => {
    const q = level.sol[i]
    if (q && level.fixed.includes(i)) return { ...q }
    // A random way round, lying flat (no taller than wide) so the tray stays low.
    const flat: [number, number][] = []
    for (let f = 0; f < (set.kinds[k].flip ? 2 : 1); f++) for (let r = 0; r < set.steps; r++) {
      const b = boxOf([oriented(set.kinds[k], r, f, set.steps)])
      if (b.y1 - b.y0 <= (b.x1 - b.x0) * 1.05) flat.push([r, f])
    }
    const [r, f] = flat[Math.floor(rnd() * flat.length)]
    return { r, f, x: 0, y: 0, on: false }
  })
}

/** The space the board has: its width, and the height it may take (px). */
const useRoom = (ref: React.RefObject<HTMLElement | null>) => {
  const [room, setRoom] = useState<[number, number]>([340, 520])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      // The board should fit below the heading, so the figure and the tray are both on screen
      // without scrolling (on a computer with room for its keys too); a short phone still gets a
      // usable board and scrolls a little.
      const top = el.getBoundingClientRect().top + window.scrollY
      const h = window.innerWidth >= 900 ? window.innerHeight - top - 150 : Math.max(440, window.innerHeight - top - 70)
      setRoom([Math.max(200, Math.min(el.clientWidth, 900) - 20), Math.max(280, h)])
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [ref])
  return room
}

/**
 * The felt (the figure with room round it) and the tray beside or below it, in board units: of a
 * few ways to lay them out, the one that shows the pieces biggest in the room there is.
 */
function layout(set: PieceSet, sil: Pt[][], start: Place[], idx: number[], trayScale: number, [cw, ch]: [number, number]): Layout {
  const b = boxOf(sil)
  const size = Math.max(b.x1 - b.x0, b.y1 - b.y0)
  const pad = size * 0.08 + 0.3
  const zone = { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad }
  const zw = zone.x1 - zone.x0, zh = zone.y1 - zone.y0
  const gap = size * 0.04
  const options: Layout[] = []
  for (const f of [0.55, 0.75, 1]) {
    const tw = zw * f
    const { scale } = pack(set, start, idx, tw - gap * 2, zh - gap * 2, trayScale, gap)
    options.push({ zone, tray: { x0: zone.x1 + gap, y0: zone.y0, w: tw, h: zh }, vb: [zone.x0, zone.y0, zw + gap + tw, zh], ts: scale })
  }
  for (const f of [1, 0.85, 0.7, 0.55]) {
    const sc = trayScale * f
    const p = pack(set, start, idx, zw - gap * 2, Infinity, sc, gap)
    let th = 0
    for (const i of idx) th = Math.max(th, p.slots.get(i)!.y + boxOf([oriented(set.kinds[set.of[i]], start[i].r, start[i].f, set.steps)]).y1 * sc)
    // A little spare room, so a piece turned before going back still fits.
    th = (th + gap * 2) * 1.12
    options.push({ zone, tray: { x0: zone.x0, y0: zone.y1 + gap, w: zw, h: th }, vb: [zone.x0, zone.y0, zw, zh + gap + th], ts: sc })
  }
  const score = (l: Layout) => Math.min(cw / l.vb[2], ch / l.vb[3]) * (0.55 + 0.45 * Math.min(1, l.ts / trayScale))
  return options.reduce((x, y) => (score(y) > score(x) ? y : x))
}

type Drag = { i: number; x: number; y: number; px: number; py: number; sx: number; sy: number; cx: number; cy: number; t: number; moved: boolean; fromTray: boolean }

export type DissectProps = BoardProps<DLevel> & {
  set: PieceSet
  /** Class for the game's own colours. */
  className: string
  /** How big pieces are in the tray at most (1 = full size). */
  trayScale: number
  /** What the pieces are cut from, for the board's accessible name. */
  noun: string
}

export function DissectBoard({ level, runKey, onSolved, hint, set, className, trayScale, noun }: DissectProps) {
  const h = useHistory<Place[]>(runKey, () => startOf(level, set))
  const ps = h.state
  const used = useMemo(() => set.of.map((_, i) => level.sol[i] != null), [level, set])
  const free = useMemo(() => used.map((u, i) => u && !level.fixed.includes(i)), [used, level])
  const sil = useMemo(() => level.sol.flatMap((q, i) => (q ? [outline(set, i, q)] : [])), [level, set])
  const silCorners = useMemo(() => sil.flat(), [sil])
  const silEdges = useMemo(() => sil.flatMap((p) => p.map((a, k) => [a, p[(k + 1) % p.length]] as [Pt, Pt])), [sil])
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const room = useRoom(wrapRef)
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [tip, setTip] = useState<number | null>(null)

  const allOn = ps.every((p, i) => !used[i] || p.on)
  const result = useMemo(() => check(sil, ps.flatMap((p, i) => (used[i] && p.on ? [outline(set, i, p)] : [])), ps.every((p, i) => !used[i] || p.on)), [sil, ps, used, set])
  const won = result.solved
  const reported = useRef(won)
  const latest = useRef({ onSolved, moves: h.moves })
  latest.current = { onSolved, moves: h.moves }
  useEffect(() => {
    if (!won || reported.current) return
    reported.current = true
    feel.success()
    const t = setTimeout(() => latest.current.onSolved(latest.current.moves), 650)
    return () => clearTimeout(t)
  }, [won])

  const lay: Layout = useMemo(() => {
    const start = startOf(level, set)
    return layout(set, sil, start, start.map((_, i) => i).filter((i) => free[i]), trayScale, room)
  }, [sil, level, set, free, trayScale, room])
  const wide = lay.tray.x0 > lay.zone.x1

  const trayIdx = ps.map((_, i) => i).filter((i) => free[i] && !ps[i].on)
  const gap = Math.min(lay.tray.w, lay.tray.h) * 0.06
  const tray = pack(set, ps, trayIdx, lay.tray.w - gap * 2, lay.tray.h - gap * 2, lay.ts, gap)

  function world(e: { clientX: number; clientY: number }): Pt {
    const svg = svgRef.current!
    const m = svg.getScreenCTM()!.inverse()
    return [m.a * e.clientX + m.c * e.clientY + m.e, m.b * e.clientX + m.d * e.clientY + m.f]
  }
  const pxToUnits = () => 1 / (svgRef.current?.getScreenCTM()?.a || 1)
  /** Where a piece is drawn: its origin, and its scale (smaller in the tray). */
  function shown(i: number): { x: number; y: number; s: number } {
    if (drag?.i === i) return { x: drag.x, y: drag.y, s: 1 }
    const p = ps[i]
    if (p.on) return { x: p.x, y: p.y, s: 1 }
    const slot = tray.slots.get(i) ?? { x: 0, y: 0 }
    return { x: lay.tray.x0 + gap + slot.x, y: lay.tray.y0 + gap + slot.y, s: tray.scale }
  }
  const inZone = (x: number, y: number) => x >= lay.zone.x0 && x <= lay.zone.x1 && y >= lay.zone.y0 && y <= lay.zone.y1

  /** Moves a piece just far enough to lie wholly on the felt (by whole grid steps on a grid). */
  function onFelt(i: number, p: Place): Place {
    const b = boxOf([outline(set, i, p)]), z = lay.zone, g = set.grid
    const fit = (lo: number, hi: number, zlo: number, zhi: number) => {
      const d = lo < zlo ? zlo - lo : hi > zhi ? zhi - hi : 0
      return g ? Math.sign(d) * Math.ceil(Math.abs(d) / g - 1e-9) * g : d
    }
    return { ...p, x: p.x + fit(b.x0, b.x1, z.x0, z.x1), y: p.y + fit(b.y0, b.y1, z.y0, z.y1) }
  }
  function snapped(i: number, p: Place, radius: number): Place {
    if (set.grid) return onFelt(i, { ...p, x: Math.round(p.x / set.grid) * set.grid, y: Math.round(p.y / set.grid) * set.grid })
    p = onFelt(i, p)
    const others = ps.flatMap((q, j) => (j !== i && used[j] && q.on ? [outline(set, j, q)] : []))
    const corners = [...silCorners, ...others.flat()]
    const edges = [...silEdges, ...others.flatMap((o) => o.map((a, k) => [a, o[(k + 1) % o.length]] as [Pt, Pt]))]
    const [dx, dy] = snapNudge(outline(set, i, p), corners, edges, radius)
    const r3 = (v: number) => Math.round(v * 1000) / 1000
    return { ...p, x: r3(p.x + dx), y: r3(p.y + dy) }
  }
  function commit(next: Place[]) {
    h.push(next)
    setTip(null)
  }
  function update(i: number, p: Place) { commit(ps.map((q, j) => (j === i ? p : q))) }

  function turn(i: number) {
    if (won) return
    const p = ps[i]
    const q = { ...p, r: p.r + (p.f ? -1 : 1) }
    update(i, p.on ? onFelt(i, q) : q)
    setSel(i)
    feel.tap()
  }
  function flip(i: number) {
    if (won || !set.kinds[set.of[i]].flip) return
    const q = { ...ps[i], f: ps[i].f ^ 1 }
    update(i, q.on ? onFelt(i, q) : q)
    setSel(i)
    feel.tap()
  }
  function toTray(i: number) {
    if (!ps[i].on) return
    update(i, { ...ps[i], on: false })
    feel.tap()
  }

  function down(e: React.PointerEvent, i: number) {
    if (won || !free[i] || e.button > 0) return
    e.preventDefault()
    svgRef.current!.setPointerCapture(e.pointerId)
    const [px, py] = world(e)
    const s = shown(i)
    const d: Drag = { i, x: s.x, y: s.y, px, py, sx: s.x, sy: s.y, cx: e.clientX, cy: e.clientY, t: Date.now(), moved: false, fromTray: !ps[i].on }
    dragRef.current = d
    setSel(i)
  }
  function move(e: React.PointerEvent) {
    const d = dragRef.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 6) return
    const [px, py] = world(e)
    const [vx, vy, vw, vh] = lay.vb
    const nd = { ...d, moved: true, x: Math.min(vx + vw, Math.max(vx, d.sx + px - d.px)), y: Math.min(vy + vh, Math.max(vy, d.sy + py - d.py)) }
    dragRef.current = nd
    setDrag(nd)
  }
  function up() {
    const d = dragRef.current
    dragRef.current = null
    setDrag(null)
    if (!d) return
    if (!d.moved) { turn(d.i); return }
    const p = ps[d.i]
    if (!inZone(d.x, d.y)) {
      if (p.on) toTray(d.i)
      return
    }
    update(d.i, snapped(d.i, { ...p, x: d.x, y: d.y, on: true }, Math.max(0.2, 18 * pxToUnits())))
    feel.click()
  }
  function key(e: React.KeyboardEvent, i: number) {
    if (won) return
    const k = e.key
    const arrows: Record<string, Pt> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); turn(i) }
    else if (k === 'f' || k === 'F') { e.preventDefault(); flip(i) }
    else if (k === 'Escape' || k === 'Delete' || k === 'Backspace') { e.preventDefault(); toTray(i) }
    else if (arrows[k]) {
      e.preventDefault()
      setSel(i)
      const p = ps[i]
      if (!p.on) {
        const b = boxOf(sil)
        update(i, snapped(i, { ...p, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, on: true }, 0.12))
      } else {
        const step = (set.grid || 0.25) * (e.shiftKey ? 4 : 1)
        const nx = p.x + arrows[k][0] * step, ny = p.y + arrows[k][1] * step
        if (!inZone(nx, ny)) { feel.bad(); return }
        update(i, snapped(i, { ...p, x: nx, y: ny }, 0.12))
      }
      feel.click()
    }
  }

  // Test mode only: the stored arrangement, for the end-to-end test to follow.
  const [solution] = useState(() => (load<boolean>('test-solutions', false) ? JSON.stringify(level.sol.flatMap((q, i) => (q && free[i] ? [[i, q.r, q.f, q.x, q.y]] : []))) : undefined))

  const onCount = ps.filter((p, i) => free[i] && p.on).length
  const total = free.filter(Boolean).length
  const status = won ? 'Solved!' : allOn ? 'Every piece is down, but the shape isn’t matched yet.' : `${onCount} of ${total} pieces on the felt`
  const unit = Math.max(lay.vb[2], lay.vb[3]) / 100
  const pts = (poly: Pt[]) => poly.map(([x, y]) => `${+x.toFixed(4)},${+y.toFixed(4)}`).join(' ')
  const rank = (i: number) => (drag?.i === i ? 4 : 0) + (i === sel ? 2 : 0) + (ps[i].on ? 1 : 0)
  const order = ps.map((_, i) => i).filter((i) => used[i]).sort((a, b) => rank(a) - rank(b))
  const selKind = sel != null ? set.kinds[set.of[sel]] : null
  const gid = `ds-${className}`

  return (
    <>
      <div ref={wrapRef} className="ds-room">
      <div className={`ds-wrap ${className}${wide ? ' is-wide' : ''}`} style={{ width: Math.min(room[0], (room[1] * lay.vb[2]) / lay.vb[3]) + 20 }}>
        <svg
          ref={svgRef}
          className={`ds-board${won ? ' is-won' : ''}${drag ? ' is-dragging' : ''}`}
          viewBox={lay.vb.map((v) => +v.toFixed(4)).join(' ')}
          role="group"
          aria-label={`${level.name}: cover the dark shape with all ${total} pieces of the ${noun}. Drag a piece onto the felt, tap it to turn it. With a keyboard: Tab to a piece, arrow keys move it, Enter turns it, F flips it, Escape puts it back.`}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => { dragRef.current = null; setDrag(null) }}
          data-solution={solution}
          data-steps={set.steps}
          style={{ maxHeight: room[1] }}
        >
          <defs>
            {[0, 1, 2].map((n) => (
              <linearGradient key={n} id={`${gid}-${n}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" className={`ds-a${n}`} />
                <stop offset="1" className={`ds-b${n}`} />
              </linearGradient>
            ))}
          </defs>
          <rect className="ds-felt" x={lay.zone.x0} y={lay.zone.y0} width={lay.zone.x1 - lay.zone.x0} height={lay.zone.y1 - lay.zone.y0} rx={unit * 2} />
          <rect className="ds-traybed" x={lay.tray.x0} y={lay.tray.y0} width={lay.tray.w} height={lay.tray.h} rx={unit * 2} />
          <g className="ds-sil" aria-hidden="true">
            {sil.map((poly, n) => <polygon key={n} points={pts(poly)} style={{ strokeWidth: unit * 0.35 }} />)}
          </g>
          {order.map((i) => {
            const p = ps[i]
            const s = shown(i)
            const kind = set.kinds[set.of[i]]
            const deg = (p.r * 360) / set.steps
            const fixed = !free[i]
            const [gx, gy] = oriented({ ...kind, poly: [centroid(kind.poly)] }, p.r, p.f, set.steps)[0]
            return (
              <g
                key={i}
                className={`ds-piece${p.on ? ' is-on' : ''}${drag?.i === i ? ' is-drag' : ''}${sel === i ? ' is-sel' : ''}${tip === i ? ' is-tip' : ''}${fixed ? ' is-fixed' : ''}`}
                style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${p.f ? -1 : 1}, 1) rotate(${deg}deg) scale(${s.s})` }}
                role={fixed ? undefined : 'button'}
                tabIndex={fixed ? undefined : 0}
                aria-hidden={fixed || undefined}
                aria-label={fixed ? undefined : `${kind.name}, ${p.on ? 'on the felt' : 'in the tray'}`}
                onPointerDown={(e) => down(e, i)}
                onKeyDown={(e) => key(e, i)}
                onFocus={() => setSel(i)}
                data-i={i}
                data-on={p.on ? 1 : 0}
                data-r={((p.r % set.steps) + set.steps) % set.steps}
                data-f={p.f}
                data-at={`${s.x} ${s.y}`}
                data-grab={`${s.x + s.s * gx} ${s.y + s.s * gy}`}
              >
                <polygon className="ds-hit" points={pts(kind.poly)} />
                <polygon className="ds-shape" points={pts(kind.poly)} fill={`url(#${gid}-${set.of[i] % 3})`} />
              </g>
            )
          })}
        </svg>
      </div>
      </div>
      <p className="small center ds-status" role="status">{status}</p>
      <MovesLine moves={h.moves} />
      <PuzzleControls
        onUndo={() => { h.undo(); setTip(null) }}
        onRestart={() => { h.restart(); setTip(null); setSel(null) }}
        canUndo={h.moves > 0}
        done={won}
        hint={hint(() => {
          const m = hintMove(set, level.sol.map((q, i) => (free[i] ? q : null)), ps)
          if (!m) return false
          commit(ps.map((q, j) => (j === m.i ? m.to : m.clear.includes(j) ? { ...q, on: false } : q)))
          setTip(m.i)
          setSel(m.i)
        })}
      >
        <Button variant="secondary" onClick={() => sel != null && turn(sel)} disabled={sel == null || !free[sel]}>↻ Turn</Button>
        <Button variant="secondary" onClick={() => sel != null && flip(sel)} disabled={sel == null || !free[sel] || !selKind?.flip}>⇋ Flip</Button>
      </PuzzleControls>
      {!won && <p className="small muted center" style={{ margin: 0 }}>Drag the pieces onto the dark shape. Tap a piece to turn it; drag it off the felt to put it back.</p>}
    </>
  )
}
