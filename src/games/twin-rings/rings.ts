// Twin Rings: two circular tracks of glass marbles that cross at two points, so two marbles sit on
// both. Turning a ring one step moves each of its marbles to the next slot. The aim is to bring the
// marbles back to their colour pattern.
//
// A frame has two rings of m slots. Ring A (left) has slots 0..m-1 clockwise from the top
// crossing; slot j is the bottom crossing. Ring B (right) has slots 0..m-1 clockwise from the
// bottom crossing; its slot j is the top crossing. A position is a string with one colour digit
// per marble: ring A's slots first (0..m-1), then ring B's own slots in order.

export type Frame = { m: number; j: number }
/** 0 left ring clockwise, 1 left anticlockwise, 2 right clockwise, 3 right anticlockwise. */
export type Move = 0 | 1 | 2 | 3
export const MOVES: Move[] = [0, 1, 2, 3]
export const inverse = (m: Move) => (m ^ 1) as Move
export const size = (f: Frame) => 2 * f.m - 2

/** The marble index in each slot of a ring, in clockwise order. */
export function ring(f: Frame, r: 0 | 1): number[] {
  if (r === 0) return Array.from({ length: f.m }, (_, i) => i)
  const out: number[] = []
  let k = f.m
  for (let i = 0; i < f.m; i++) out.push(i === 0 ? f.j : i === f.j ? 0 : k++)
  return out
}

/** For each move, where each marble comes from: after[k] = before[from[k]]. */
const fromCache = new Map<string, number[][]>()
export function moveMaps(f: Frame): number[][] {
  const key = `${f.m}:${f.j}`
  let maps = fromCache.get(key)
  if (maps) return maps
  maps = MOVES.map((mv) => {
    const n = size(f)
    const from = Array.from({ length: n }, (_, k) => k)
    const slots = ring(f, mv < 2 ? 0 : 1)
    const cw = mv % 2 === 0
    for (let i = 0; i < f.m; i++) {
      const to = slots[(i + (cw ? 1 : f.m - 1)) % f.m]
      from[to] = slots[i]
    }
    return from
  })
  fromCache.set(key, maps)
  return maps
}

export function apply(f: Frame, s: string, mv: Move): string {
  const from = moveMaps(f)[mv]
  let out = ''
  for (let k = 0; k < from.length; k++) out += s[from[k]]
  return out
}

/** A slot's place on the board, for drawing: ring centres at (-d/2, 0) and (d/2, 0), radius 1. */
export function geometry(f: Frame) {
  const step = (2 * Math.PI) / f.m
  const theta = (f.j * step) / 2
  const d = 2 * Math.cos(theta)
  const pts: { x: number; y: number }[] = []
  // Ring A slot i sits at angle -theta + i*step about (-d/2, 0); y grows downwards.
  for (let i = 0; i < f.m; i++) pts.push({ x: -d / 2 + Math.cos(-theta + i * step), y: Math.sin(-theta + i * step) })
  // Ring B slot i sits at angle (pi - theta) + i*step about (d/2, 0).
  ring(f, 1).forEach((k, i) => { if (k >= f.m) pts[k] = { x: d / 2 + Math.cos(Math.PI - theta + i * step), y: Math.sin(Math.PI - theta + i * step) } })
  return { d, step, pts }
}

/**
 * Colour patterns to sort into. 'two': the left ring red, the right blue (top crossing red, bottom
 * blue). 'three': as 'two' with both crossings gold. 'four': each ring split into an upper and a
 * lower half, red and gold on the left, blue and green on the right; top crossing red, bottom green.
 */
export type Pattern = 'two' | 'three' | 'four'
export function target(f: Frame, p: Pattern): string {
  const { pts } = geometry(f)
  return pts.map((pt, k) => {
    const shared = k === 0 || k === f.j
    const left = k < f.m
    if (p === 'two') return shared ? (k === 0 ? 0 : 1) : left ? 0 : 1
    if (p === 'three') return shared ? 2 : left ? 0 : 1
    if (shared) return k === 0 ? 0 : 3
    const up = pt.y < -1e-9
    return left ? (up ? 0 : 2) : up ? 1 : 3
  }).join('')
}

// Positions as numbers for the search: two bits per marble (at most 22 marbles: 44 bits, exact).
const P4: number[] = Array.from({ length: 23 }, (_, i) => 4 ** i)
const encode = (s: string) => { let v = 0; for (let k = 0; k < s.length; k++) v += Number(s[k]) * P4[k]; return v }
function nextOf(maps: number[][], n: number) {
  const digits = new Array<number>(n)
  return (v: number, mv: number) => {
    let x = v
    for (let k = 0; k < n; k++) { const q = Math.floor(x / 4); digits[k] = x - q * 4; x = q }
    const from = maps[mv]
    let out = 0
    for (let k = 0; k < n; k++) out += digits[from[k]] * P4[k]
    return out
  }
}

/**
 * A shortest way from one position to another (a search outward from both ends at once, a whole
 * layer at a time, so the first layer where they meet gives the fewest steps). Null if it would
 * take more than `limit` positions to find.
 */
export function solve(f: Frame, from: string, to: string, limit = 600_000): Move[] | null {
  if (from === to) return []
  const n = size(f)
  const next = nextOf(moveMaps(f), n)
  const a = encode(from), b = encode(to)
  // For each side: position -> [the move that reached it, the position it came from].
  const seenA = new Map<number, [number, number]>([[a, [-1, -1]]])
  const seenB = new Map<number, [number, number]>([[b, [-1, -1]]])
  let frontA = [a], frontB = [b]
  while (frontA.length && frontB.length) {
    if (seenA.size + seenB.size > limit) return null
    const forward = frontA.length <= frontB.length
    const front = forward ? frontA : frontB
    const seen = forward ? seenA : seenB, other = forward ? seenB : seenA
    const grown: number[] = []
    let meet = -1, best = Infinity
    for (const v of front) {
      for (let mv = 0; mv < 4; mv++) {
        const w = next(v, mv)
        if (seen.has(w)) continue
        seen.set(w, [mv, v])
        grown.push(w)
        if (other.has(w)) {
          const len = depth(seen, w) + depth(other, w)
          if (len < best) { best = len; meet = w }
        }
      }
    }
    if (meet >= 0) {
      const head: Move[] = []
      for (let v = meet; ; ) { const [mv, p] = seenA.get(v)!; if (mv < 0) break; head.unshift(mv as Move); v = p }
      const tail: Move[] = []
      // Side B grew from the goal backwards: undoing each of its moves walks towards the goal.
      for (let v = meet; ; ) { const [mv, p] = seenB.get(v)!; if (mv < 0) break; tail.push(inverse(mv as Move)); v = p }
      return [...head, ...tail]
    }
    if (forward) frontA = grown; else frontB = grown
  }
  return null
}
function depth(seen: Map<number, [number, number]>, v: number): number {
  let d = 0
  for (let x = v; ; d++) { const [mv, p] = seen.get(x)!; if (mv < 0) return d; x = p }
}

export const fewest = (f: Frame, from: string, to: string) => solve(f, from, to)?.length ?? -1

/** A level: the frame, the pattern to make, and where the marbles start. */
export type Level = { m: number; j: number; p: Pattern; s: string; name?: string }
export const goalOf = (l: Level) => target(l, l.p)
export const parOf = (l: Level) => fewest(l, l.s, goalOf(l))
/** One step on a shortest way from here (null when sorted, or if the search is too big). */
export const hintFrom = (l: Level, s: string): Move | null => solve(l, s, goalOf(l))?.[0] ?? null

/** A seeded number of random steps from the pattern, never undoing the step just made. */
export function scramble(f: Frame, p: Pattern, steps: number, r: () => number): string {
  let s = target(f, p)
  let last = -1
  for (let i = 0; i < steps; i++) {
    let mv: Move
    do mv = Math.floor(r() * 4) as Move; while (last >= 0 && mv === inverse(last as Move))
    s = apply(f, s, mv)
    last = mv
  }
  return s
}

/** Today's rings by weekday, Monday first: frame, pattern, and the band the fewest steps falls in. */
export const DAILY: [Frame, Pattern, number, number][] = [
  [{ m: 8, j: 2 }, 'three', 4, 5],
  [{ m: 8, j: 2 }, 'three', 5, 6],
  [{ m: 10, j: 3 }, 'three', 6, 7],
  [{ m: 10, j: 3 }, 'four', 7, 8],
  [{ m: 10, j: 3 }, 'four', 8, 9],
  [{ m: 12, j: 4 }, 'four', 9, 10],
  [{ m: 12, j: 4 }, 'four', 10, 12],
]
export function dailyLevel(r: () => number, weekday: number): Level {
  const [f, p, lo, hi] = DAILY[weekday]
  let fallback: Level | null = null
  for (let i = 0; i < 300; i++) {
    const s = scramble(f, p, hi + 2, r)
    const l: Level = { ...f, p, s }
    const par = parOf(l)
    if (par >= lo && par <= hi) return l
    if (par > 0 && (!fallback || Math.abs(par - lo) < Math.abs(parOf(fallback) - lo))) fallback = l
  }
  return fallback!
}
