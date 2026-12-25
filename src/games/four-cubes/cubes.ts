// Four Cubes: wooden cubes with painted faces, stacked in a column. Turn each cube so that every
// one of the stack's four long sides shows each colour once.
//
// A cube's faces are numbered in its own frame as it starts: 0 front, 1 right, 2 back, 3 left,
// 4 top, 5 bottom. Places in the stack use the same numbers. An orientation says which face is in
// each place (o[place] = face); there are 24, and every cube starts in the first (o[p] = p).
// A quarter-turn of one cube about any of the three axes is one move. Turning the whole stack to
// look at another side is free.

export const SIDES = 4
export type Move = 'left' | 'right' | 'fwd' | 'back' | 'leanL' | 'leanR'
export const MOVES: Move[] = ['left', 'right', 'fwd', 'back', 'leanL', 'leanR']
export const INVERSE: Record<Move, Move> = { left: 'right', right: 'left', fwd: 'back', back: 'fwd', leanL: 'leanR', leanR: 'leanL' }

/** For each move, the place that the face in place p goes to. */
export const GO: Record<Move, number[]> = {
  //        F  R  B  L  U  D
  left:   [3, 0, 1, 2, 4, 5], // front to left, right to front, back to right, left to back
  right:  [1, 2, 3, 0, 4, 5],
  fwd:    [5, 1, 4, 3, 0, 2], // front to bottom, top to front, back to top, bottom to back
  back:   [4, 1, 5, 3, 2, 0], // front to top, top to back, back to bottom, bottom to front
  leanL:  [0, 4, 2, 5, 3, 1], // right to top, top to left, left to bottom, bottom to right
  leanR:  [0, 5, 2, 4, 1, 3], // right to bottom, bottom to left, left to top, top to right
}

/** Every orientation, the start first. */
export const ORIENTS: number[][] = []
const index = new Map<string, number>()
{
  const q = [[0, 1, 2, 3, 4, 5]]
  index.set(q[0].join(''), 0)
  ORIENTS.push(q[0])
  while (q.length) {
    const o = q.shift()!
    for (const m of MOVES) {
      const n = turnFaces(o, m)
      const k = n.join('')
      if (!index.has(k)) { index.set(k, ORIENTS.length); ORIENTS.push(n); q.push(n) }
    }
  }
}
function turnFaces(o: number[], m: Move): number[] {
  const n = [0, 0, 0, 0, 0, 0]
  for (let p = 0; p < 6; p++) n[GO[m][p]] = o[p]
  return n
}
/** NEXT[o][move] = the orientation after the move. */
const NEXT: number[][] = ORIENTS.map((o) => MOVES.map((m) => index.get(turnFaces(o, m).join(''))!))
export const turn = (o: number, m: Move) => NEXT[o][MOVES.indexOf(m)]

/** The fewest quarter-turns from orientation `from` to every orientation. */
export function distances(from: number): number[] {
  const d = Array(24).fill(-1)
  d[from] = 0
  const q = [from]
  while (q.length) {
    const o = q.shift()!
    for (const n of NEXT[o]) if (d[n] < 0) { d[n] = d[o] + 1; q.push(n) }
  }
  return d
}
const DIST = ORIENTS.map((_, o) => distances(o))
export const dist = (a: number, b: number) => DIST[a][b]

/** A level: each cube's six face colours (0-3), front right back left top bottom, as a string. */
export type Level = { cubes: string; name?: string }
export const cubeCount = (l: Level) => l.cubes.length / 6
export const colourCount = (l: Level) => cubeCount(l)
export const faces = (l: Level, i: number) => [...l.cubes.slice(i * 6, i * 6 + 6)].map(Number)
/** The colour in each place (front, right, back, left, top, bottom) of cube `i` turned to `o`. */
export const shown = (l: Level, i: number, o: number) => ORIENTS[o].map((f) => Number(l.cubes[i * 6 + f]))

/** Does every long side show each colour once? */
export function solved(l: Level, os: number[]): boolean {
  for (let s = 0; s < SIDES; s++) {
    let seen = 0
    for (let i = 0; i < os.length; i++) {
      const bit = 1 << Number(l.cubes[i * 6 + ORIENTS[os[i]][s]])
      if (seen & bit) return false
      seen |= bit
    }
  }
  return true
}
/** Which sides already show every colour once. */
export const sidesDone = (l: Level, os: number[]) => Array.from({ length: SIDES }, (_, s) => new Set(os.map((o, i) => shown(l, i, o)[s])).size === os.length)

/** Every set of orientations that solves the level. */
export function solutions(l: Level): number[][] {
  const n = cubeCount(l)
  const sides = Array.from({ length: n }, (_, i) => ORIENTS.map((_, o) => shown(l, i, o).slice(0, 4)))
  const out: number[][] = []
  const pick: number[] = []
  const used = [0, 0, 0, 0]
  const go = (i: number) => {
    if (i === n) { out.push([...pick]); return }
    for (let o = 0; o < 24; o++) {
      const s = sides[i][o]
      if (used[0] & (1 << s[0]) || used[1] & (1 << s[1]) || used[2] & (1 << s[2]) || used[3] & (1 << s[3])) continue
      for (let k = 0; k < 4; k++) used[k] |= 1 << s[k]
      pick.push(o)
      go(i + 1)
      pick.pop()
      for (let k = 0; k < 4; k++) used[k] &= ~(1 << s[k])
    }
  }
  go(0)
  return out
}

/**
 * How many really different solutions there are. Each solution puts one pair of opposite faces of
 * every cube on the front and back of the stack and another pair on the left and right; turning
 * the stack, standing it on its head, or swapping front and back on some of the cubes (which
 * still works whenever the swapped cubes' colours go round in a loop) gives the "same" solution.
 * So a solution is counted by its colour pairs alone: front-and-back and left-and-right of each
 * cube, with the two kinds of pair swappable.
 */
export function distinctSolutions(l: Level): number {
  const seen = new Set<string>()
  for (const os of solutions(l)) {
    const cols = os.map((o, i) => shown(l, i, o))
    const pair = (a: number, b: number) => (a < b ? `${a}${b}` : `${b}${a}`)
    const fb = cols.map((c) => pair(c[0], c[2])).join(','), lr = cols.map((c) => pair(c[1], c[3])).join(',')
    seen.add(fb < lr ? `${fb}/${lr}` : `${lr}/${fb}`)
  }
  return seen.size
}

/** The fewest quarter-turns from these orientations to a solution, and that solution. */
export function nearest(l: Level, from: number[]): { moves: number; to: number[] } | null {
  let best: { moves: number; to: number[] } | null = null
  for (const os of solutions(l)) {
    const m = os.reduce((a, o, i) => a + DIST[from[i]][o], 0)
    if (!best || m < best.moves) best = { moves: m, to: os }
  }
  return best
}
export const start = (l: Level) => Array(cubeCount(l)).fill(0) as number[]
export const parOf = (l: Level) => nearest(l, start(l))?.moves ?? -1

/** A shortest way from these orientations to a solution, one quarter-turn at a time. */
export function wayFrom(l: Level, from: number[]): { cube: number; move: Move }[] {
  const t = nearest(l, from)
  if (!t) return []
  const out: { cube: number; move: Move }[] = []
  from.forEach((o, i) => {
    let cur = o
    while (cur !== t.to[i]) {
      const m = MOVES.find((mv) => DIST[turn(cur, mv)][t.to[i]] === DIST[cur][t.to[i]] - 1)!
      out.push({ cube: i, move: m })
      cur = turn(cur, m)
    }
  })
  return out
}
/** One quarter-turn on a shortest way from here (null when solved). */
export const hintFrom = (l: Level, from: number[]) => wayFrom(l, from)[0] ?? null

/**
 * A colouring of n cubes with n colours that has at least one solution: each long side gets the
 * colours in a random order, the tops and bottoms are random, and every cube is put in the stack
 * in a random orientation.
 */
export function makeCubes(n: number, r: () => number): string {
  const shuffle = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const sides = [0, 1, 2, 3].map(() => shuffle(Array.from({ length: n }, (_, c) => c)))
  let out = ''
  for (let i = 0; i < n; i++) {
    const f = [sides[0][i], sides[1][i], sides[2][i], sides[3][i], Math.floor(r() * n), Math.floor(r() * n)]
    out += ORIENTS[Math.floor(r() * 24)].map((x) => f[x]).join('')
  }
  return out
}

/** A good puzzle: exactly one way up to turning the stack, and not solved at the start. */
export function usable(l: Level): boolean {
  if (solved(l, start(l))) return false
  for (let i = 0; i < cubeCount(l); i++) if (new Set(faces(l, i)).size < Math.min(3, cubeCount(l))) return false
  return distinctSolutions(l) === 1
}

/** Today's stack: three cubes on Monday and Tuesday, four from Wednesday, more turns needed at the weekend. */
export const DAILY_BANDS: [number, number, number][] = [[3, 2, 3], [3, 3, 4], [4, 3, 4], [4, 4, 5], [4, 5, 5], [4, 5, 6], [4, 6, 7]]
export function dailyLevel(r: () => number, weekday: number): Level {
  const [n, lo, hi] = DAILY_BANDS[weekday]
  let fallback: Level | null = null
  for (let i = 0; i < 4000; i++) {
    const l = { cubes: makeCubes(n, r) }
    if (!usable(l)) continue
    const p = parOf(l)
    if (p >= lo && p <= hi) return l
    if (!fallback || Math.abs(p - lo) < Math.abs(parOf(fallback) - lo)) fallback = l
  }
  return fallback!
}
