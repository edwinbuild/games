// Helpers for writing the dissection puzzles' figures (scripts/gen-tangram.ts, gen-stomachion.ts,
// gen-four-pieces.ts): place pieces by putting one of their corners on a point, move groups of
// them about, check that nothing overlaps, and write a contact sheet to look at.
import { writeFileSync } from 'node:fs'
import { boxOf, check, fill, gridFor, oriented, outline, samePoly, type PieceSet, type Place, type Pt } from '../src/games/dissect/geom.ts'

export class Fig {
  ps: (Place | null)[]
  fixed: number[] = []
  set: PieceSet
  name: string
  d: number
  constructor(set: PieceSet, name: string, d: number) {
    this.set = set; this.name = name; this.d = d
    this.ps = set.of.map(() => null)
  }
  /** Piece i turned k steps (mirrored when f), with its corner v on point `at`. */
  put(i: number, k: number, f: number, v: number, at: Pt) {
    const o = oriented(this.set.kinds[this.set.of[i]], k, f, this.set.steps)
    this.ps[i] = { r: ((k % this.set.steps) + this.set.steps) % this.set.steps, f, x: at[0] - o[v][0], y: at[1] - o[v][1], on: true }
    return this
  }
  /** Piece i exactly as placed elsewhere. */
  place(i: number, p: Place) { this.ps[i] = { ...p }; return this }
  /** Corner k of piece i where it is now. */
  v(i: number, k: number): Pt { return outline(this.set, i, this.ps[i]!)[k] }
  /** Turns (k steps clockwise about `pivot`), mirrors (left to right, after turning) and moves pieces. */
  move(idx: number[], k: number, f: number, pivot: Pt, d: Pt = [0, 0]) {
    const n = this.set.steps
    const h = Math.SQRT1_2, cos = [1, h, 0, -h, -1, -h, 0, h]
    const kk = (((k % n) + n) % n) * (8 / n)
    const c = cos[kk], s = cos[(kk + 6) % 8]
    for (const i of idx) {
      const p = this.ps[i]!
      let x = (p.x - pivot[0]) * c - (p.y - pivot[1]) * s, y = (p.x - pivot[0]) * s + (p.y - pivot[1]) * c
      if (f) x = -x
      const r = p.f ? p.r - k : p.r + k
      this.ps[i] = { r: ((r % n) + n) % n, f: p.f ^ f, x: x + pivot[0] + d[0], y: y + pivot[1] + d[1], on: true }
    }
    return this
  }
  fix(...idx: number[]) { this.fixed.push(...idx); return this }
  polys() { return this.ps.flatMap((p, i) => (p ? [outline(this.set, i, p)] : [])) }
  /** The stored form: "r f x y" per piece ("-" unused, "*" fixed), moved so the figure's box starts at 0, 0. */
  str(dp = 3) {
    this.normalize()
    const b = boxOf(this.polys())
    const g = this.set.grid
    const ox = g ? Math.floor(b.x0) : b.x0, oy = g ? Math.floor(b.y0) : b.y0
    const num = (v: number) => String(Math.round(v * 10 ** dp) / 10 ** dp)
    return this.ps.map((p, i) => (p ? `${p.r} ${p.f} ${num(p.x - ox)} ${num(p.y - oy)}${this.fixed.includes(i) ? '*' : ''}` : '-')).join(',')
  }
  /** A piece that can't be flipped but is stored flipped (it's symmetric) gets the same outline by turning instead. */
  normalize() {
    this.ps.forEach((p, i) => {
      const k = this.set.kinds[this.set.of[i]]
      if (!p || !p.f || k.flip) return
      const want = oriented(k, p.r, 1, this.set.steps)
      for (let r = 0; r < this.set.steps; r++) if (samePoly(oriented(k, r, 0, this.set.steps), want, 1e-6)) { this.ps[i] = { ...p, r, f: 0 }; return }
      throw new Error(`${this.name}: piece ${i} can only be placed flipped`)
    })
  }
  /** Problems: overlaps, gaps inside, pieces apart. */
  problems(): string[] {
    const out: string[] = []
    const polys = this.polys()
    const c = check(polys, polys, true)
    if (c.overlap > 0.001) out.push(`overlap ${(c.overlap * 100).toFixed(2)}%`)
    const comps = components(polys)
    if (comps > 1) out.push(`${comps} separate parts`)
    return out
  }
}

/** Separate parts of the union (cells touching by an edge or a corner). */
function components(polys: Pt[][]): number {
  const g = gridFor(boxOf(polys), 200)
  const t = new Uint8Array(g.cols * g.rows)
  for (const p of polys) fill(t, g, p)
  const seen = new Uint8Array(t.length)
  let n = 0
  for (let s = 0; s < t.length; s++) {
    if (!t[s] || seen[s]) continue
    n++
    const stack = [s]; seen[s] = 1
    while (stack.length) {
      const c = stack.pop()!, x = c % g.cols, y = (c - x) / g.cols
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows) continue
        const q = ny * g.cols + nx
        if (t[q] && !seen[q]) { seen[q] = 1; stack.push(q) }
      }
    }
  }
  return n
}

const COLORS = ['#e07a5f', '#f2cc8f', '#81b29a', '#3d85c6', '#b07cc6', '#e0a458', '#6cc3d5', '#c9705a', '#9bc53d', '#5f6caf', '#f28482', '#84a59d', '#f6bd60', '#a26769']
/** Writes an HTML sheet of figures (silhouette, then the pieces) for checking by eye. */
export function sheet(figs: Fig[], file: string) {
  const cards = figs.map((f, n) => {
    const polys = f.ps.map((p, i) => (p ? outline(f.set, i, p) : null))
    const b = boxOf(polys.filter(Boolean) as Pt[][])
    const pad = 0.5, w = b.x1 - b.x0 + 2 * pad, h = b.y1 - b.y0 + 2 * pad
    const pts = (poly: Pt[]) => poly.map(([x, y]) => `${(x - b.x0 + pad).toFixed(3)},${(y - b.y0 + pad).toFixed(3)}`).join(' ')
    const sil = polys.map((p) => (p ? `<polygon points="${pts(p)}" fill="#333" stroke="#333" stroke-width="0.04"/>` : '')).join('')
    const col = polys.map((p, i) => (p ? `<polygon points="${pts(p)}" fill="${COLORS[i % COLORS.length]}" stroke="#000" stroke-width="0.05" opacity="${f.fixed.includes(i) ? 0.5 : 1}"/>` : '')).join('')
    const prob = f.problems()
    return `<div style="display:inline-block;margin:6px;width:300px;font:12px sans-serif;vertical-align:top"><b>${n + 1}. ${f.name}</b> d${f.d} ${prob.length ? `<span style="color:red">${prob.join(', ')}</span>` : ''}<br>
<svg viewBox="0 0 ${w} ${h}" width="145" height="145">${sil}</svg><svg viewBox="0 0 ${w} ${h}" width="145" height="145">${col}</svg></div>`
  })
  writeFileSync(file, `<html><body style="margin:0;background:#fff">${cards.join('')}</body></html>`)
}

/** Whether two figures have the same silhouette (wherever they sit). */
export function sameShape(a: Fig, b: Fig) {
  const shift = (ps: Pt[][]) => { const bx = boxOf(ps); return ps.map((p) => p.map(([x, y]) => [x - bx.x0, y - bx.y0] as Pt)) }
  const pa = shift(a.polys()), pb = shift(b.polys())
  const ba = boxOf(pa), bb = boxOf(pb)
  if (Math.abs(ba.x1 - bb.x1) > 1e-6 || Math.abs(ba.y1 - bb.y1) > 1e-6) return false
  return check(pa, pb, true).xor < 0.005
}
/** Each figure's mirror image, leaving out those that look the same as their figure. */
export function mirrorsOf(figs: Fig[]): Fig[] {
  return figs.map((f) => {
    const m = new Fig(f.set, f.name, f.d)
    f.ps.forEach((p, i) => p && m.place(i, p))
    m.fixed = [...f.fixed]
    return m.move(f.ps.flatMap((p, i) => (p ? [i] : [])), 0, 1, [0, 0])
  }).filter((m, n) => !sameShape(m, figs[n]))
}
/** The level file's rows: name, difficulty, arrangement. */
export const row = (f: Fig) => `[${JSON.stringify(f.name)},${f.d},${JSON.stringify(f.str())}]`
