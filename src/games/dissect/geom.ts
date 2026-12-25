// The shared engine of the dissection puzzles (Tangram, Stomachion, Four Pieces): pieces are
// polygons that turn in fixed steps, may flip, and are placed by translation; a figure is solved
// when the placed pieces cover its silhouette and nothing else, checked on a fine raster so any
// correct arrangement counts, not only the stored one. Kept free of imports (the level scripts
// run it in plain Node).

export type Pt = [number, number]
/** A kind of piece: its outline around its own origin (the point it turns about). */
export type Kind = { name: string; poly: Pt[]; flip: boolean }
/** A set of pieces: their kinds, how they turn, and how placing snaps. */
export type PieceSet = {
  kinds: Kind[]
  /** Piece index → kind index (two pieces of one kind are interchangeable). */
  of: number[]
  /** Turning steps in a full turn: 8 (45°) or 4 (90°). */
  steps: number
  /** Grid that positions snap to (1 = whole units), or 0 for free placing with corner snapping. */
  grid: number
}
/**
 * Where a piece is: turned `r` steps clockwise (any integer; only r mod steps matters), mirrored
 * left to right when `f` (after turning), its origin at (x, y); `on` false means it is in the tray.
 */
export type Place = { r: number; f: number; x: number; y: number; on: boolean }

const H = Math.SQRT1_2
const COS8 = [1, H, 0, -H, -1, -H, 0, H]
const mod = (a: number, n: number) => ((a % n) + n) % n
function trig(r: number, steps: number): [number, number] {
  const k = mod(r, steps) * (8 / steps)
  return [COS8[k], COS8[mod(k - 2, 8)]]
}

/** The outline of a kind turned and mirrored (still about its origin). */
export function oriented(kind: Kind, r: number, f: number, steps: number): Pt[] {
  const [c, s] = trig(r, steps)
  const round = steps === 4
  return kind.poly.map(([px, py]) => {
    let x = px * c - py * s, y = px * s + py * c
    if (f) x = -x
    if (round) { x = Math.round(x * 1e6) / 1e6; y = Math.round(y * 1e6) / 1e6 }
    return [x + 0, y + 0] as Pt
  })
}

/** A placed piece's outline in board units. */
export function outline(set: PieceSet, i: number, p: Place): Pt[] {
  return oriented(set.kinds[set.of[i]], p.r, p.f, set.steps).map(([x, y]) => [x + p.x, y + p.y] as Pt)
}

export type Box = { x0: number; y0: number; x1: number; y1: number }
export function boxOf(polys: Pt[][]): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const poly of polys) for (const [x, y] of poly) {
    if (x < b.x0) b.x0 = x
    if (y < b.y0) b.y0 = y
    if (x > b.x1) b.x1 = x
    if (y > b.y1) b.y1 = y
  }
  return b
}

export function area(poly: Pt[]): number {
  let a = 0
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]
    a += x0 * y1 - x1 * y0
  }
  return Math.abs(a) / 2
}
export function centroid(poly: Pt[]): Pt {
  let a = 0, cx = 0, cy = 0
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]
    const k = x0 * y1 - x1 * y0
    a += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k
  }
  return [cx / (3 * a), cy / (3 * a)]
}

/** A raster of `cols` × `rows` square cells over `box` (cell size `cell`). */
export type Grid = { x0: number; y0: number; cell: number; cols: number; rows: number }
export function gridFor(box: Box, n = 240): Grid {
  const cell = Math.max(box.x1 - box.x0, box.y1 - box.y0) / n
  // Shifted by odd fractions of a cell, so cell centres don't sit on the pieces' edges.
  const x0 = box.x0 - cell * 0.3137, y0 = box.y0 - cell * 0.2718
  return { x0, y0, cell, cols: Math.ceil((box.x1 - x0) / cell), rows: Math.ceil((box.y1 - y0) / cell) }
}

/** Adds 1 to every cell whose centre is inside `poly` (scanline, half-open so shared edges count once). */
export function fill(counts: Uint8Array, g: Grid, poly: Pt[]) {
  const xs: number[] = []
  for (let j = 0; j < g.rows; j++) {
    const yc = g.y0 + (j + 0.5) * g.cell
    xs.length = 0
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length]
      if ((ay <= yc && yc < by) || (by <= yc && yc < ay)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil((xs[k] - g.x0) / g.cell - 0.5))
      const to = Math.min(g.cols, Math.ceil((xs[k + 1] - g.x0) / g.cell - 0.5))
      for (let i = from; i < to; i++) counts[j * g.cols + i]++
    }
  }
}

export type Check = { solved: boolean; xor: number; overlap: number; area: number; outside: boolean }
/**
 * Compares the placed pieces with the silhouette on a fine raster: solved when every piece is down,
 * the cells covered differ from the silhouette's by under 1.2% of its area, pieces overlap by under
 * 0.4%, and nothing hangs outside the silhouette's box.
 */
export function check(silhouette: Pt[][], placed: Pt[][], allDown: boolean, n = 240): Check {
  const b = boxOf(silhouette)
  const pad = Math.max(b.x1 - b.x0, b.y1 - b.y0) / n * 2
  const box = { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad }
  const g = gridFor(box, n + 4)
  const t = new Uint8Array(g.cols * g.rows), p = new Uint8Array(g.cols * g.rows)
  for (const poly of silhouette) fill(t, g, poly)
  for (const poly of placed) fill(p, g, poly)
  let xor = 0, overlap = 0, a = 0
  for (let i = 0; i < t.length; i++) {
    if (t[i]) a++
    if (!t[i] !== !p[i]) xor++
    if (p[i] > 1) overlap++
  }
  const tol = pad / 2
  const outside = placed.some((poly) => poly.some(([x, y]) => x < box.x0 + tol || y < box.y0 + tol || x > box.x1 - tol || y > box.y1 - tol))
  return { solved: allDown && !outside && xor <= a * 0.012 && overlap <= a * 0.004, xor: xor / a, overlap: overlap / a, area: a, outside }
}

/** Whether two outlines are the same polygon (the same corners, in any order). */
export function samePoly(a: Pt[], b: Pt[], eps = 0.05): boolean {
  if (a.length !== b.length) return false
  return a.every(([x, y]) => b.some(([u, v]) => Math.abs(x - u) < eps && Math.abs(y - v) < eps))
}

/**
 * The nudge that lands a moving piece's corner on the nearest corner (or, failing that, edge) of
 * the others within `radius`, or [0, 0].
 */
export function snapNudge(moving: Pt[], corners: Pt[], edges: [Pt, Pt][], radius: number): Pt {
  let best: Pt = [0, 0], bd = radius * radius
  for (const [x, y] of moving) for (const [u, v] of corners) {
    const d = (u - x) ** 2 + (v - y) ** 2
    if (d < bd) { bd = d; best = [u - x, v - y] }
  }
  if (best[0] || best[1]) return best
  bd = (radius * 0.7) ** 2
  for (const [x, y] of moving) for (const [[ax, ay], [bx, by]] of edges) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy
    if (!l2) continue
    const t = ((x - ax) * dx + (y - ay) * dy) / l2
    if (t <= 0.02 || t >= 0.98) continue
    const px = ax + t * dx, py = ay + t * dy
    const d = (px - x) ** 2 + (py - y) ** 2
    if (d < bd) { bd = d; best = [px - x, py - y] }
  }
  return best
}

/** Which stored slot each piece fills correctly (−1 when none); pieces of one kind are interchangeable. */
export function correctSlots(set: PieceSet, sol: (Place | null)[], ps: Place[]): number[] {
  const out = ps.map(() => -1)
  const taken = new Set<number>()
  ps.forEach((p, i) => {
    if (!p.on) return
    const mine = outline(set, i, p)
    for (let s = 0; s < sol.length; s++) {
      const q = sol[s]
      if (!q || taken.has(s) || set.of[s] !== set.of[i]) continue
      if (samePoly(mine, outline(set, s, q))) { out[i] = s; taken.add(s); return }
    }
  })
  return out
}

/** Whether a point is inside a polygon (even-odd). */
export function inside([x, y]: Pt, poly: Pt[]): boolean {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j]
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c
  }
  return c
}

/** How much of polygon `a` (as a share of its area) polygon `b` covers, on a small raster. */
export function coverShare(a: Pt[], b: Pt[]): number {
  const g = gridFor(boxOf([a]), 32)
  let n = 0, hit = 0
  for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
    const c: Pt = [g.x0 + (i + 0.5) * g.cell, g.y0 + (j + 0.5) * g.cell]
    if (!inside(c, a)) continue
    n++
    if (inside(c, b)) hit++
  }
  return n ? hit / n : 0
}

/**
 * A hint: the next stored slot not yet filled correctly, the piece to put there (one of that kind
 * that isn't already right), and the pieces in the way that should go back to the tray.
 */
export function hintMove(set: PieceSet, sol: (Place | null)[], ps: Place[]): { i: number; to: Place; clear: number[] } | null {
  const right = correctSlots(set, sol, ps)
  const filled = new Set(right.filter((s) => s >= 0))
  for (let s = 0; s < sol.length; s++) {
    const q = sol[s]
    if (!q || filled.has(s)) continue
    const free = ps.map((_, i) => i).filter((i) => set.of[i] === set.of[s] && right[i] < 0)
    const i = free.includes(s) ? s : free[0]
    if (i == null) continue
    const to = { ...q, on: true }
    const spot = outline(set, s, q)
    const clear = ps.map((_, j) => j).filter((j) => j !== i && ps[j].on && right[j] < 0 && coverShare(spot, outline(set, j, ps[j])) > 0.03)
    return { i, to, clear }
  }
  return null
}

/** Parses a stored arrangement: "r f x y" per piece, comma-separated; "-" for a piece not used, "*" after a fixed one. */
export function parseSol(s: string): { sol: (Place | null)[]; fixed: number[] } {
  const fixed: number[] = []
  const sol = s.split(',').map((t, i) => {
    t = t.trim()
    if (t === '-') return null
    if (t.endsWith('*')) { fixed.push(i); t = t.slice(0, -1) }
    const [r, f, x, y] = t.split(' ').map(Number)
    return { r, f, x, y, on: true }
  })
  return { sol, fixed }
}

/** A level: its key (for the scattered start), name, difficulty and stored arrangement. */
export type DLevel = { key: string; name: string; d: number; sol: (Place | null)[]; fixed: number[] }
export function dlevel(key: string, name: string, d: number, s: string): DLevel {
  return { key, name, d, ...parseSol(s) }
}

/** Picks a daily level: easy figures early in the week, hard ones at the weekend (Monday = 0). */
export function pickDaily<T extends { d: number }>(pool: T[], weekday: number, rnd: () => number, bands: number[][]): T {
  const want = bands[weekday]
  const d = want[Math.floor(rnd() * want.length)]
  const choice = pool.filter((l) => l.d === d)
  return choice[Math.floor(rnd() * choice.length)]
}
