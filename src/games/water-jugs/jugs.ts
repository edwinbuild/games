// Water jugs (Bachet put one in his book of 1612; the 8-5-3 share is older, from Tartaglia in the
// 1500s): jugs with no markings but their size. Fill one from the tap, empty one down the drain, or
// pour one into another until the first is empty or the second is full. Get an exact amount.
import { seededRandom } from '../../shell/daily'

export type Level = {
  /** Jug sizes, in litres. */
  c: number[]
  /** What's in each jug to start with (default all empty). */
  s?: number[]
  /** The amount to measure (in any jug, or in jug `jug`). */
  goal?: number
  jug?: number
  /** Or: exactly these amounts in every jug. */
  to?: number[]
  /** A tap and a drain (default both, unless the level starts with water and has `to`). */
  tap?: boolean
  name?: string
  par?: number
}

/** A move: from a jug (or -1, the tap) to a jug (or -1, the drain). */
export type Move = [number, number]

export const startOf = (l: Level): number[] => l.s ?? l.c.map(() => 0)
export const hasTap = (l: Level) => l.tap ?? !l.to
export function isDone(l: Level, a: number[]): boolean {
  if (l.to) return l.to.every((v, i) => a[i] === v)
  if (l.jug != null) return a[l.jug] === l.goal
  return a.some((v) => v === l.goal)
}

/** What happens: the new amounts, or null when the move does nothing (or isn't allowed). */
export function apply(l: Level, a: number[], [from, to]: Move): number[] | null {
  if (from === to) return null
  if (from === -1) {
    if (!hasTap(l) || to < 0 || a[to] === l.c[to]) return null
    return a.map((v, i) => (i === to ? l.c[i] : v))
  }
  if (to === -1) {
    if (!hasTap(l) || a[from] === 0) return null
    return a.map((v, i) => (i === from ? 0 : v))
  }
  const q = Math.min(a[from], l.c[to] - a[to])
  if (q === 0) return null
  return a.map((v, i) => (i === from ? v - q : i === to ? v + q : v))
}

/** Why a move does nothing, in plain words. */
export function whyNot(l: Level, a: number[], [from, to]: Move): string {
  if (from === -1) return `The ${l.c[to]}-litre jug is already full.`
  if (to === -1) return `The ${l.c[from]}-litre jug is already empty.`
  if (a[from] === 0) return `The ${l.c[from]}-litre jug is empty.`
  return `The ${l.c[to]}-litre jug is already full.`
}

export function movesFrom(l: Level, a: number[]): Move[] {
  const out: Move[] = []
  const n = l.c.length
  for (let i = -1; i < n; i++) for (let j = -1; j < n; j++) if (i !== j && !(i === -1 && j === -1) && apply(l, a, [i, j])) out.push([i, j])
  return out
}

/** The fewest moves from `a` and one shortest way (searching every position, nearest first). */
export function solve(l: Level, a: number[] = startOf(l)): { moves: number; path: Move[] } | null {
  if (isDone(l, a)) return { moves: 0, path: [] }
  const key = (x: number[]) => x.join(',')
  const prev = new Map<string, [string, Move] | null>([[key(a), null]])
  let frontier = [a]
  while (frontier.length) {
    const next: number[][] = []
    for (const cur of frontier) {
      for (const m of movesFrom(l, cur)) {
        const b = apply(l, cur, m)!
        const k = key(b)
        if (prev.has(k)) continue
        prev.set(k, [key(cur), m])
        if (isDone(l, b)) {
          const path: Move[] = []
          for (let at: string = k; prev.get(at); at = prev.get(at)![0]) path.unshift(prev.get(at)![1])
          return { moves: path.length, path }
        }
        next.push(b)
      }
    }
    frontier = next
  }
  return null
}

export const hintFrom = (l: Level, a: number[]): Move | null => solve(l, a)?.path[0] ?? null

/** What a level asks, in a few words. */
export function askOf(l: Level): string {
  if (l.to) return `Share it out: ${l.to.join(', ')}`
  if (l.jug != null) return `${l.goal} litre${l.goal === 1 ? '' : 's'} in the ${l.c[l.jug]}-litre jug`
  return `${l.goal} litre${l.goal === 1 ? '' : 's'} in any jug`
}

// [sizes, goal, par] or, for a share, [sizes, start, to, par]; a name where there's a classic.
const L = (c: number[], goal: number, par: number, more: Partial<Level> = {}): Level => ({ c, goal, par, ...more })
const share = (c: number[], s: number[], to: number[], par: number, name?: string): Level => ({ c, s, to, par, name })

/** The levels, easiest first, each with its fewest moves (checked against the solver by the tests). */
export const LEVELS: Level[] = [
  L([3, 5], 2, 2, { name: 'First pour' }),
  L([2, 5], 1, 4),
  L([3, 5], 1, 4),
  L([3, 5], 4, 6, { name: 'Three and five' }),
  L([5, 11], 4, 6),
  L([3, 5, 8], 4, 6),
  share([8, 5, 3], [8, 0, 0], [4, 4, 0], 7, 'Tartaglia’s share'),
  L([4, 9], 6, 8),
  L([3, 7], 5, 8),
  L([6, 11], 4, 8),
  share([10, 7, 3], [10, 0, 0], [5, 5, 0], 9),
  L([4, 9, 13], 7, 9),
  L([2, 9, 11, 13], 12, 9),
  L([2, 9, 11], 1, 10, { jug: 0 }),
  share([12, 8, 6, 3], [12, 0, 0, 0], [4, 4, 4, 0], 10),
  L([4, 7, 11], 2, 10, { jug: 0 }),
  share([12, 7, 5], [12, 0, 0], [6, 6, 0], 11),
  L([5, 7, 12], 6, 11, { jug: 2 }),
  share([15, 13, 6, 2], [15, 0, 0, 0], [5, 5, 5, 0], 11),
  L([3, 10, 13], 5, 12, { jug: 1 }),
  L([5, 8, 13], 4, 12, { jug: 1 }),
  share([12, 11, 8, 3], [12, 0, 0, 0], [4, 4, 4, 0], 12),
  share([14, 9, 5], [14, 0, 0], [7, 7, 0], 13),
  L([7, 9], 8, 14, { name: 'Seven and nine' }),
  share([16, 14, 9, 7], [16, 0, 0, 0], [8, 0, 8, 0], 14),
  share([15, 11, 8, 4], [15, 0, 0, 0], [5, 5, 5, 0], 14),
  share([16, 9, 7], [16, 0, 0], [8, 8, 0], 15),
  share([15, 13, 11, 2], [15, 0, 0, 0], [5, 5, 5, 0], 17, 'The long share'),
]

// ——— Today's puzzle ———

/** How long today's should be (fewest moves), Monday first. */
const BAND: [number, number][] = [[4, 6], [5, 7], [6, 8], [7, 9], [8, 10], [9, 12], [10, 14]]

/**
 * Jugs and an amount from the seed, kept only when the fewest moves fall in today's band (so it's
 * never trivial). Two jugs early in the week; later three, a named jug, or a share with no tap.
 */
export function dailyLevel(seed: string, weekday: number): Level {
  const r = seededRandom(`water-jugs:${seed}`)
  const [lo, hi] = BAND[weekday]
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  for (let tries = 0; tries < 600; tries++) {
    const kind = weekday < 2 ? 0 : weekday < 4 ? int(0, 1) : int(0, 2)
    let l: Level
    if (kind === 2) {
      // Share out a full big jug into two equal halves.
      const big = 2 * int(4, 10)
      const a = int(big / 2 + 1, big - 3)
      l = { c: [big, a, big - a], s: [big, 0, 0], to: [big / 2, big / 2, 0] }
    } else {
      const n = kind + 2
      const c = Array.from({ length: n }, () => int(2, n === 2 ? 15 : 13)).sort((x, y) => x - y)
      if (new Set(c).size < n) continue
      const goal = int(1, c[n - 1] - 1)
      if (c.includes(goal)) continue
      const jug = weekday >= 3 && r() < 0.5 ? c.findIndex((x) => x > goal) : undefined
      l = jug == null ? { c, goal } : { c, goal, jug }
    }
    const s = solve(l)
    if (s && s.moves >= lo && s.moves <= hi) return { ...l, par: s.moves }
  }
  return { ...LEVELS[6 + weekday * 3] }
}
