// Peg Solitaire (played in France by the late 1600s): pegs in holes; a peg jumps over a neighbour
// into an empty hole just beyond, and the jumped peg comes off. On the square boards (the 33-hole
// English cross and the 37-hole French board) pegs jump up, down, left or right; on the 15-hole
// triangle, along its three directions. Leave one peg (in a given hole, when the problem says so).
// A run of jumps by the same peg counts as one move, as the game has long been counted.
//
// A position is a number: bit i is hole i (1 = a peg). Boards have at most 37 holes, so positions
// are held as two 24-bit halves (lo: holes 0-23, hi: holes 24-47) to keep the bit operations exact.
import { seededRandom } from '../../shell/daily'

export type BoardId = 'E' | 'F' | 'T'
export type Geo = {
  id: BoardId
  /** Each hole's place: column and row on the 7×7 grid, or (on the triangle) row and place in the row. */
  holes: [number, number][]
  n: number
  /** Every jump: from, over, to. */
  jumps: [number, number, number][]
  /** The jumps starting from each hole. */
  from: number[][]
  /** The board's symmetries, as where each hole goes. */
  sym: number[][]
  centre: number
}

const HALF = 16777216 // 2^24
export const bit = (i: number) => (i < 24 ? 1 << i : HALF * (1 << (i - 24)))
export const has = (p: number, i: number) => (i < 24 ? (p % HALF) & (1 << i) : Math.floor(p / HALF) & (1 << (i - 24))) !== 0
export function count(p: number): number {
  let n = 0
  for (let x = p % HALF; x; x &= x - 1) n++
  for (let x = Math.floor(p / HALF); x; x &= x - 1) n++
  return n
}
export function pegsOf(p: number, n: number): number[] {
  const out: number[] = []
  for (let i = 0; i < n; i++) if (has(p, i)) out.push(i)
  return out
}
export const fromHoles = (hs: number[]) => hs.reduce((p, i) => p + bit(i), 0)

function squareGeo(id: BoardId, cut: (x: number, y: number) => boolean): Geo {
  const holes: [number, number][] = []
  const at = new Map<string, number>()
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (!cut(x, y)) { at.set(`${x},${y}`, holes.length); holes.push([x, y]) }
  const idx = (x: number, y: number) => at.get(`${x},${y}`)
  const jumps: [number, number, number][] = []
  holes.forEach(([x, y], a) => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b = idx(x + dx, y + dy), c = idx(x + 2 * dx, y + 2 * dy)
      if (b != null && c != null) jumps.push([a, b, c])
    }
  })
  const maps: ((x: number, y: number) => [number, number])[] = [
    (x, y) => [x, y], (x, y) => [6 - x, y], (x, y) => [x, 6 - y], (x, y) => [6 - x, 6 - y],
    (x, y) => [y, x], (x, y) => [6 - y, x], (x, y) => [y, 6 - x], (x, y) => [6 - y, 6 - x],
  ]
  const sym = maps.map((m) => holes.map(([x, y]) => { const [u, v] = m(x, y); return idx(u, v)! }))
  return finish({ id, holes, n: holes.length, jumps, from: [], sym, centre: idx(3, 3)! })
}
function triangleGeo(): Geo {
  const holes: [number, number][] = []
  const at = new Map<string, number>()
  for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) { at.set(`${r},${c}`, holes.length); holes.push([r, c]) }
  const idx = (r: number, c: number) => at.get(`${r},${c}`)
  const jumps: [number, number, number][] = []
  holes.forEach(([r, c], a) => {
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]]) {
      const b = idx(r + dr, c + dc), cc = idx(r + 2 * dr, c + 2 * dc)
      if (b != null && cc != null) jumps.push([a, b, cc])
    }
  })
  // The six symmetries permute the three corner-distances (r - c, c, 4 - r).
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  const sym = perms.map((pm) => holes.map(([r, c]) => {
    const v = [r - c, c, 4 - r]
    const w = [v[pm[0]], v[pm[1]], v[pm[2]]]
    return idx(4 - w[2], w[1])!
  }))
  return finish({ id: 'T', holes, n: holes.length, jumps, from: [], sym, centre: idx(2, 1)! })
}
function finish(g: Geo): Geo {
  g.from = g.holes.map(() => [])
  g.jumps.forEach((j, k) => g.from[j[0]].push(k))
  return g
}
export const GEOS: Record<BoardId, Geo> = {
  E: squareGeo('E', (x, y) => (x < 2 || x > 4) && (y < 2 || y > 4)),
  F: squareGeo('F', (x, y) => { const dx = Math.min(x, 6 - x), dy = Math.min(y, 6 - y); return dx + dy < 2 }),
  T: triangleGeo(),
}
export const full = (g: Geo) => fromHoles(g.holes.map((_, i) => i))

/** Can this jump be made? */
export const canJump = (p: number, [a, b, c]: [number, number, number]) => has(p, a) && has(p, b) && !has(p, c)
export const doJump = (p: number, [a, b, c]: [number, number, number]) => p - bit(a) - bit(b) + bit(c)

// ---- Symmetry: a position's smallest image under the symmetries that keep the goal hole fixed ----

type Tables = Int32Array[] // per symmetry: 6 chunks × 256 values × (lo, hi)
const tableCache = new Map<string, { tables: Tables; count: number }>()
function tablesFor(g: Geo, end: number) {
  const key = `${g.id}:${end}`
  let t = tableCache.get(key)
  if (t) return t
  const syms = g.sym.filter((s) => end < 0 || s[end] === end)
  const tables = syms.map((s) => {
    const tb = new Int32Array(6 * 256 * 2)
    for (let chunk = 0; chunk < 6; chunk++) for (let v = 0; v < 256; v++) {
      let lo = 0, hi = 0
      for (let k = 0; k < 8; k++) {
        if (!(v & (1 << k))) continue
        const i = (chunk < 3 ? 0 : 24) + (chunk % 3) * 8 + k
        if (i >= g.n) continue
        const j = s[i]
        if (j < 24) lo |= 1 << j; else hi |= 1 << (j - 24)
      }
      tb[(chunk * 256 + v) * 2] = lo
      tb[(chunk * 256 + v) * 2 + 1] = hi
    }
    return tb
  })
  t = { tables, count: syms.length }
  tableCache.set(key, t)
  return t
}
/** The position as the smallest of its mirror images (that keep the goal hole where it is). */
export function canon(p: number, g: Geo, end: number): number {
  const { tables } = tablesFor(g, end)
  const lo = p % HALF, hi = Math.floor(p / HALF)
  let best = Infinity
  for (const tb of tables) {
    let l = 0, h = 0
    for (let c = 0; c < 6; c++) {
      const v = ((c < 3 ? lo : hi) >> ((c % 3) * 8)) & 255
      if (!v) continue
      const o = (c * 256 + v) * 2
      l |= tb[o]; h |= tb[o + 1]
    }
    const k = h * HALF + l
    if (k < best) best = k
  }
  return best
}

// ---- Moves: a peg's run of jumps ----

export type Move = { path: number[]; to: number } // holes visited by the moving peg, first to last
/** Every position one move away (a run of one or more jumps by one peg), with one way to get there. */
export function movesFrom(p: number, g: Geo): Map<number, number[]> {
  const out = new Map<number, number[]>()
  for (let a = 0; a < g.n; a++) {
    if (!has(p, a)) continue
    const walk = (q: number, at: number, path: number[]) => {
      for (const k of g.from[at]) {
        const j = g.jumps[k]
        if (!canJump(q, j)) continue
        const r = doJump(q, j)
        const np = [...path, j[2]]
        if (!out.has(r)) out.set(r, np)
        walk(r, j[2], np)
      }
    }
    walk(p, a, [a])
  }
  return out
}
export const done = (p: number, end: number) => count(p) === 1 && (end < 0 || has(p, end))

/**
 * The fewest moves from p to one peg (in hole `end`, or anywhere if end < 0), by a search over
 * every position with a memo of positions up to symmetry. Infinity if it can't be done.
 * `limit` caps the positions remembered (then it gives up and returns NaN).
 */
export class Solver {
  memo = new Map<number, number>()
  g: Geo
  end: number
  limit: number
  constructor(g: Geo, end: number, limit = 3_000_000) { this.g = g; this.end = end; this.limit = limit }
  f(p: number): number {
    if (count(p) === 1) return done(p, this.end) ? 0 : Infinity
    const k = canon(p, this.g, this.end)
    const m = this.memo.get(k)
    if (m !== undefined) return m
    if (this.memo.size >= this.limit) throw new Error('too big')
    let best = Infinity
    for (const r of movesFrom(p, this.g).keys()) {
      const v = this.f(r)
      if (v + 1 < best) best = v + 1
      if (best === 1) break
    }
    this.memo.set(k, best)
    return best
  }
}
export function fewest(p: number, g: Geo, end: number, limit?: number): number {
  try { return new Solver(g, end, limit).f(p) } catch { return NaN }
}

/**
 * The next jump of a shortest way from here, given the hole the last jump landed in (a run of
 * jumps by that peg goes on as the same move). Returns the jump, the whole run it starts, and the
 * moves still needed, or null if there's no way to one peg from here.
 */
export function bestNext(p: number, g: Geo, end: number, last: number, solver = new Solver(g, end)): { jump: [number, number, number]; path: number[]; left: number } | null {
  if (done(p, end)) return null
  // Carrying on the run with the last peg costs nothing more.
  let best: { path: number[]; left: number } | null = null
  if (last >= 0 && has(p, last)) {
    const walk = (q: number, at: number, path: number[]) => {
      for (const k of g.from[at]) {
        const j = g.jumps[k]
        if (!canJump(q, j)) continue
        const r = doJump(q, j), np = [...path, j[2]]
        const v = solver.f(r)
        if (v < Infinity && (!best || v < best.left)) best = { path: np, left: v }
        walk(r, j[2], np)
      }
    }
    walk(p, last, [last])
  }
  for (const [r, path] of movesFrom(p, g)) {
    const v = solver.f(r) + 1
    if (v < Infinity && (!best || v < best.left)) best = { path, left: v }
  }
  if (!best) return null
  const b = best as { path: number[]; left: number }
  const a = b.path[0], c = b.path[1]
  const over = g.jumps.find((j) => j[0] === a && j[2] === c)!
  return { jump: over, path: b.path, left: b.left }
}

/** Any way to one peg from here (not always the shortest), as a list of jumps; for big boards. */
export function anyWay(p: number, g: Geo, end: number, budget = 4_000_000): [number, number, number][] | null | undefined {
  const dead = new Set<number>()
  let nodes = 0
  const way: [number, number, number][] = []
  const go = (q: number): boolean => {
    if (count(q) === 1) return done(q, end)
    const k = canon(q, g, end)
    if (dead.has(k)) return false
    if (++nodes > budget) throw new Error('budget')
    for (const j of g.jumps) {
      if (!canJump(q, j)) continue
      way.push(j)
      if (go(doJump(q, j))) return true
      way.pop()
    }
    dead.add(k)
    return false
  }
  try { return go(p) ? way : null } catch { return undefined }
}

/** Moves counted the traditional way: a jump starting where the last one landed carries on the same move. */
export function countMoves(jumps: { from: number; to: number }[]): number {
  let n = 0
  for (let i = 0; i < jumps.length; i++) if (i === 0 || jumps[i].from !== jumps[i - 1].to) n++
  return n
}

// ---- Today's position: played backwards from one peg ----

/**
 * A position on the English board made by "un-jumping" from a single peg (a peg jumps back over an
 * empty hole, and a peg appears in the hole it crossed), so it can always be solved.
 */
export function backwards(r: () => number, pegs: number, start: number, g = GEOS.E): number {
  let p = bit(start)
  for (let n = 1; n < pegs; n++) {
    // Reverse jump: peg at c, holes b and a empty -> pegs at a and b, c empty.
    const options = g.jumps.filter(([a, b, c]) => has(p, c) && !has(p, b) && !has(p, a))
    if (!options.length) break
    // Favour un-jumps that keep the pegs together, so positions look like a game, not scattered pegs.
    const weight = options.map(([a, b]) => 1 + g.jumps.filter((j) => (j[1] === a || j[1] === b) && has(p, j[0])).length)
    let x = r() * weight.reduce((s, w) => s + w, 0), k = 0
    while (x >= weight[k]) x -= weight[k++]
    const [a, b, c] = options[Math.min(k, options.length - 1)]
    p = p - bit(c) + bit(a) + bit(b)
  }
  return p
}
export type Level = { b: BoardId; p: number; end: number; par: number; name?: string; way?: string }
const PEGS = [6, 7, 8, 9, 10, 12, 14]
/** Today's position: 6 pegs on Monday up to 14 on Sunday, the fewest moves at least a band's floor. */
export function dailyLevel(seed: string, weekday: number): Level {
  const r = seededRandom(`peg-solitaire:${seed}`)
  const g = GEOS.E
  const floor = [3, 3, 4, 4, 5, 6, 7][weekday]
  let best: Level | null = null
  for (let t = 0; t < 40; t++) {
    const start = Math.floor(r() * g.n)
    const p = backwards(r, PEGS[weekday], start, g)
    if (count(p) !== PEGS[weekday]) continue
    const par = fewest(p, g, -1)
    if (!(par < Infinity)) continue
    if (par >= floor) return { b: 'E', p, end: -1, par }
    if (!best || par > best.par) best = { b: 'E', p, end: -1, par }
  }
  return best!
}

export const levelOf = ([b, key, end, par, name, way]: [string, string, number, number, string?, string?]): Level =>
  ({ b: b as BoardId, p: parseInt(key, 36), end, par, name, way })
/** A stored way as single jumps (from, to). */
export const wayJumps = (way: string) => way.split(' ').flatMap((run) => { const hs = run.split('').map((c) => parseInt(c, 36)); return hs.slice(1).map((to, i) => ({ from: hs[i], to })) })
const overOf = (g: Geo, from: number, to: number) => g.jumps.find((j) => j[0] === from && j[2] === to)!

/**
 * A hint from the current position, given the jumps made so far: the next jump of a shortest way
 * (or, on the full board away from the stored way, of some way), with the rest of its run.
 * null: there's no way to one peg from here. undefined: too big to work out quickly.
 */
export function hintFor(lv: Level, p: number, made: { from: number; to: number }[], solver?: Solver): { jump: [number, number, number]; path: number[] } | null | undefined {
  const g = GEOS[lv.b]
  if (done(p, lv.end)) return null
  if (lv.way) {
    const way = wayJumps(lv.way)
    if (made.length < way.length && made.every((m, i) => m.from === way[i].from && m.to === way[i].to)) {
      const path = [way[made.length].from]
      for (let i = made.length; i < way.length && way[i].from === path[path.length - 1]; i++) path.push(way[i].to)
      return { jump: overOf(g, path[0], path[1]), path }
    }
  }
  const last = made.length ? made[made.length - 1].to : -1
  try {
    const s = solver ?? new Solver(g, lv.end, 400_000)
    const b = bestNext(p, g, lv.end, last, s)
    return b && { jump: b.jump, path: b.path }
  } catch {
    const w = anyWay(p, g, lv.end)
    if (!w) return w
    return { jump: w[0], path: [w[0][0], w[0][2]] }
  }
}
