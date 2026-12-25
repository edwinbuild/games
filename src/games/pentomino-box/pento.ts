// Pentomino Box: the twelve pentominoes (named and studied by Solomon Golomb from 1953) fitted into
// a box with no gaps. Any packing counts. A box is a grid with some squares blocked ('#'); pieces
// are turned (a quarter turn clockwise) and flipped (mirrored left to right).
import { seededRandom } from '../../shell/daily'

export const LETTERS = 'FILNPTUVWXYZ'
const BASE: Record<string, string> = {
  F: '.XX/XX./.X.', I: 'XXXXX', L: 'X./X./X./XX', N: '.X/.X/XX/X.', P: 'XX/XX/X.', T: 'XXX/.X./.X.',
  U: 'X.X/XXX', V: 'X../X../XXX', W: 'X../XX./.XX', X: '.X./XXX/.X.', Y: '.X/XX/.X/.X', Z: 'XX./.X./.XX',
}
export type Cell = [number, number]
const cellsOf = (pic: string): Cell[] => pic.split('/').flatMap((row, y) => [...row].flatMap((c, x) => (c === 'X' ? [[x, y] as Cell] : [])))
function norm(cs: Cell[]): Cell[] {
  const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1]))
  return cs.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0])
}
/**
 * An orientation: o = flip * 4 + turns. The base shape is mirrored (if flipped), then turned a
 * quarter clockwise `turns` times.
 */
export function shape(letter: string, o: number): Cell[] {
  let cs = cellsOf(BASE[letter])
  if (o >= 4) cs = cs.map(([x, y]) => [-x, y])
  for (let t = 0; t < o % 4; t++) cs = cs.map(([x, y]) => [-y, x])
  return norm(cs)
}
/** Turning a quarter clockwise, and mirroring left to right, as seen. */
export const turn = (o: number) => (o & 4) | ((o + 1) & 3)
export const flip = (o: number) => (o ^ 4) & 4 | ((4 - (o & 3)) & 3)
const keyOfCells = (cs: Cell[]) => cs.map(([x, y]) => `${x},${y}`).join(' ')
/** The distinct orientations of a piece (some look the same turned or flipped). */
export function orientations(letter: string): number[] {
  const seen = new Set<string>()
  return [0, 1, 2, 3, 4, 5, 6, 7].filter((o) => { const k = keyOfCells(shape(letter, o)); if (seen.has(k)) return false; seen.add(k); return true })
}
/** The square of a shape that is nearest its middle: where it's held when tapped into place. */
export function anchor(cs: Cell[]): Cell {
  const cx = cs.reduce((s, c) => s + c[0], 0) / cs.length, cy = cs.reduce((s, c) => s + c[1], 0) / cs.length
  let best = cs[0], bd = Infinity
  for (const c of cs) { const d = (c[0] - cx) ** 2 + (c[1] - cy) ** 2; if (d < bd - 1e-9) { bd = d; best = c } }
  return best
}

export type Box = { w: number; h: number; open: boolean[] }
/** A box from rows joined by '/', '#' for a blocked square, or "WxH" for a plain rectangle. */
export function parseBox(s: string): Box {
  const m = /^(\d+)x(\d+)$/.exec(s)
  if (m) { const w = +m[1], h = +m[2]; return { w, h, open: Array(w * h).fill(true) } }
  const rows = s.split('/')
  return { w: rows[0].length, h: rows.length, open: rows.join('').split('').map((c) => c !== '#') }
}
export const area = (b: Box) => b.open.filter(Boolean).length

export type Placement = { l: string; o: number; x: number; y: number }
export const cellsAt = (pl: Placement): Cell[] => shape(pl.l, pl.o).map(([x, y]) => [x + pl.x, y + pl.y])
/** Does it lie inside the box on open squares, clear of `taken` (index -> anything truthy)? */
export function fits(b: Box, pl: Placement, taken?: ArrayLike<unknown>): boolean {
  return cellsAt(pl).every(([x, y]) => x >= 0 && y >= 0 && x < b.w && y < b.h && b.open[y * b.w + x] && !taken?.[y * b.w + x])
}

// ---- Exact cover by Dancing Links (Knuth's Algorithm X) ----

/**
 * Packs `letters` into the box's open squares, with `fixed` pieces already in place. Pieces in
 * `optional` may be left out (used when packing a box from a choice of pieces). Returns one
 * packing (the fixed pieces first), or null if there's none, or undefined if it gave up after
 * `limit` steps. `shuffle` orders the choices randomly, for making new boxes. With `counted`, it
 * goes through every packing and counts them instead (turned and mirrored copies count separately).
 */
export function solve(b: Box, letters: string, fixed: Placement[] = [], opts: { optional?: string; limit?: number; shuffle?: () => number; counted?: { n: number } } = {}): Placement[] | null | undefined {
  const { optional = '', limit = Infinity, shuffle, counted } = opts
  const cellCol = new Int32Array(b.w * b.h).fill(-1)
  let nc = 0
  const taken = new Uint8Array(b.w * b.h)
  for (const f of fixed) for (const [x, y] of cellsAt(f)) taken[y * b.w + x] = 1
  b.open.forEach((o, i) => { if (o && !taken[i]) cellCol[i] = ++nc })
  const usedFixed = new Set(fixed.map((f) => f.l))
  const must = [...letters].filter((l) => !usedFixed.has(l))
  const may = [...optional].filter((l) => !usedFixed.has(l) && !must.includes(l))
  const pieceCol = new Map<string, number>()
  for (const l of must) pieceCol.set(l, ++nc)
  const primary = nc
  for (const l of may) pieceCol.set(l, ++nc)
  // Rows: every way to put each piece.
  const rows: { pl: Placement; cols: number[] }[] = []
  for (const l of [...must, ...may]) for (const o of orientations(l)) {
    const cs = shape(l, o)
    const pw = Math.max(...cs.map((c) => c[0])) + 1, ph = Math.max(...cs.map((c) => c[1])) + 1
    for (let y = 0; y + ph <= b.h; y++) for (let x = 0; x + pw <= b.w; x++) {
      const cols: number[] = []
      let ok = true
      for (const [cx, cy] of cs) { const c = cellCol[(y + cy) * b.w + x + cx]; if (c < 0) { ok = false; break } cols.push(c) }
      if (ok) rows.push({ pl: { l, o, x, y }, cols: [...cols, pieceCol.get(l)!] })
    }
  }
  if (shuffle) for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(shuffle() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]] }
  // The links.
  const size = nc + 1 + rows.length * 6
  const L = new Int32Array(size), R = new Int32Array(size), U = new Int32Array(size), D = new Int32Array(size), C = new Int32Array(size), RowOf = new Int32Array(size)
  const S = new Int32Array(nc + 1)
  for (let c = 0; c <= nc; c++) { U[c] = D[c] = c; C[c] = c }
  // Header list holds the primary columns only; optional pieces' columns sit outside it.
  for (let c = 0; c <= primary; c++) { L[c] = c === 0 ? primary : c - 1; R[c] = c === primary ? 0 : c + 1 }
  for (let c = primary + 1; c <= nc; c++) { L[c] = R[c] = c }
  let n = nc + 1
  rows.forEach((row, r) => {
    const first = n
    for (const c of row.cols) {
      C[n] = c; RowOf[n] = r
      U[n] = U[c]; D[n] = c; D[U[c]] = n; U[c] = n; S[c]++
      L[n] = n === first ? n : n - 1; R[n] = first; R[n - 1 >= first ? n - 1 : n] = n; L[first] = n
      n++
    }
  })
  const cover = (c: number) => {
    L[R[c]] = L[c]; R[L[c]] = R[c]
    for (let i = D[c]; i !== c; i = D[i]) for (let j = R[i]; j !== i; j = R[j]) { U[D[j]] = U[j]; D[U[j]] = D[j]; S[C[j]]-- }
  }
  const uncover = (c: number) => {
    for (let i = U[c]; i !== c; i = U[i]) for (let j = L[i]; j !== i; j = L[j]) { S[C[j]]++; U[D[j]] = j; D[U[j]] = j }
    L[R[c]] = c; R[L[c]] = c
  }
  const pick: number[] = []
  let steps = 0
  const search = (): boolean => {
    if (R[0] === 0) { if (!counted) return true; counted.n++; return false }
    if (++steps > limit) throw new Error('limit')
    let c = R[0], best = S[c]
    for (let j = R[c]; j !== 0; j = R[j]) if (S[j] < best) { best = S[j]; c = j; if (!best) return false }
    if (!best) return false
    cover(c)
    for (let r = D[c]; r !== c; r = D[r]) {
      pick.push(RowOf[r])
      for (let j = R[r]; j !== r; j = R[j]) cover(C[j])
      if (search()) return true
      for (let j = L[r]; j !== r; j = L[j]) uncover(C[j])
      pick.pop()
    }
    uncover(c)
    return false
  }
  try {
    return search() ? [...fixed, ...pick.map((r) => rows[r].pl)] : null
  } catch { return undefined }
}

/** The pieces in a box as which piece covers each square ('' for none). */
export function coverage(b: Box, placed: Placement[]): string[] {
  const out = Array<string>(b.w * b.h).fill('')
  for (const pl of placed) for (const [x, y] of cellsAt(pl)) out[y * b.w + x] = pl.l
  return out
}

/**
 * A hint from the pieces already in the box: one more piece placed so the box can still be
 * finished (the one covering the first empty square), or, if it can't be finished, a piece to
 * take out. undefined if it couldn't be worked out in time.
 */
export function hintFor(b: Box, letters: string, placed: Placement[], limit = 400_000): { place: Placement } | { remove: string } | undefined {
  const s = solve(b, letters, placed, { limit })
  if (s) {
    const cov = coverage(b, s)
    const have = new Set(placed.map((p) => p.l))
    const l = cov.find((l, i) => b.open[i] && l && !have.has(l))!
    return { place: s.find((p) => p.l === l)! }
  }
  if (s === undefined) return undefined
  // Can't be finished: find a piece whose removal makes it possible again (latest first).
  for (let k = placed.length - 1; k >= 0; k--) {
    const rest = placed.filter((_, j) => j !== k)
    if (solve(b, letters, rest, { limit })) return { remove: placed[k].l }
  }
  return { remove: placed[placed.length - 1].l }
}

// ---- Today's box ----

export type Level = { box: string; pieces: string; name?: string }
const PIECES_BY_DAY = [5, 6, 6, 7, 8, 9, 10]
/**
 * Today's box: a box shape with a few squares nibbled from its edge (more pieces at the weekend),
 * packed with randomly chosen pieces by the solver, so it can always be done.
 */
export function dailyLevel(seed: string, weekday: number): Level {
  const r = seededRandom(`pentomino-box:${seed}`)
  const k = PIECES_BY_DAY[weekday]
  for (let t = 0; ; t++) {
    const box = nibbledBox(r, k * 5)
    const s = solve(parseBox(box), '', [], { optional: LETTERS, shuffle: r, limit: 200_000 })
    if (s && s.length === k) return { box, pieces: s.map((p) => p.l).sort((a, b) => LETTERS.indexOf(a) - LETTERS.indexOf(b)).join('') }
    if (t > 60) throw new Error('no box')
  }
}
/** A box of exactly `cells` squares: the smallest rectangle (at most 7 wide) that holds it, with the spare squares taken off its edge. */
export function nibbledBox(r: () => number, cells: number): string {
  const sizes: [number, number][] = []
  for (let w = 4; w <= 7; w++) for (let h = w; h <= Math.min(11, w * 1.8); h++) if (w * h >= cells && w * h - cells <= 7) sizes.push([w, h])
  const [w, h] = sizes[Math.floor(r() * sizes.length)]
  const open = Array(w * h).fill(true)
  let spare = w * h - cells
  for (let guard = 0; spare > 0 && guard < 500; guard++) {
    // A square on the edge of what's left, whose loss keeps the box in one piece with no square hanging by a corner.
    const i = Math.floor(r() * w * h)
    if (!open[i]) continue
    const x = i % w, y = Math.floor(i / w)
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const u = x + dx, v = y + dy; return u >= 0 && v >= 0 && u < w && v < h && open[v * w + u] }).length
    if (nb > 3 - (r() < 0.25 ? 1 : 0) || nb < 2) continue
    open[i] = false
    if (!connected(open, w, h) || open.some((o, j) => o && neighbours(open, w, h, j) < 2 && cells > 10)) { open[i] = true; continue }
    spare--
  }
  if (spare > 0) return nibbledBox(r, cells)
  return Array.from({ length: h }, (_, y) => open.slice(y * w, y * w + w).map((o) => (o ? '.' : '#')).join('')).join('/')
}
function neighbours(open: boolean[], w: number, h: number, i: number) {
  const x = i % w, y = Math.floor(i / w)
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const u = x + dx, v = y + dy; return u >= 0 && v >= 0 && u < w && v < h && open[v * w + u] }).length
}
function connected(open: boolean[], w: number, h: number) {
  const start = open.indexOf(true)
  const seen = new Set([start]), stack = [start]
  while (stack.length) {
    const i = stack.pop()!, x = i % w, y = Math.floor(i / w)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = x + dx, v = y + dy, j = v * w + u
      if (u >= 0 && v >= 0 && u < w && v < h && open[j] && !seen.has(j)) { seen.add(j); stack.push(j) }
    }
  }
  return seen.size === open.filter(Boolean).length
}
