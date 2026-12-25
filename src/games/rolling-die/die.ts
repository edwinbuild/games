// Rolling Die: a die on a board of squares, some numbered 1-6, some blank, some walls. It rolls one
// square at a time and tips over as it goes. It may land on a blank square, or on a number only
// when that number comes up on top. Reach the goal with the asked-for face (6 unless the board
// says otherwise) on top. Every roll is a move.
import { seededRandom } from '../../shell/daily'

/** How the die lies: the faces on top, facing south (towards you) and facing east. */
export type Die = { t: number; s: number; e: number }
export const START_DIE: Die = { t: 1, s: 2, e: 3 }
export type Dir = 'N' | 'S' | 'E' | 'W'
export const DIRS: Dir[] = ['N', 'E', 'S', 'W']
export const STEP: Record<Dir, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }

/** The die after one roll (opposite faces add up to 7). */
export function roll(d: Die, dir: Dir): Die {
  switch (dir) {
    case 'N': return { t: d.s, s: 7 - d.t, e: d.e }
    case 'S': return { t: 7 - d.s, s: d.t, e: d.e }
    case 'E': return { t: 7 - d.e, s: d.s, e: d.t }
    case 'W': return { t: d.e, s: d.s, e: 7 - d.t }
  }
}
/** All six faces: top, bottom, north, south, east, west. */
export const faces = (d: Die) => ({ top: d.t, bottom: 7 - d.t, north: 7 - d.s, south: d.s, east: d.e, west: 7 - d.e })

/**
 * A board: rows of characters joined by '/'. '#' is a wall, '.' blank, '1'-'6' a number, 'A' the
 * start (blank) and 'G' the goal (blank). `face` is the face that must be on top at the goal.
 */
export type Board = { w: number; h: number; cells: string[]; start: number; goal: number; face: number }
export function parse(rows: string, face = 6): Board {
  const rs = rows.split('/')
  const w = rs[0].length, h = rs.length
  const cells = rs.join('').split('')
  return { w, h, cells, start: cells.indexOf('A'), goal: cells.indexOf('G'), face }
}
export const isWall = (b: Board, i: number) => b.cells[i] === '#'
export const numberAt = (b: Board, i: number) => { const c = b.cells[i]; return c >= '1' && c <= '6' ? Number(c) : 0 }

export type Pos = { at: number; d: Die }
/** Where a roll goes, or null if it would leave the board, hit a wall or land on the wrong number. */
export function step(b: Board, p: Pos, dir: Dir): Pos | null {
  const x = (p.at % b.w) + STEP[dir][0], y = Math.floor(p.at / b.w) + STEP[dir][1]
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return null
  const at = y * b.w + x
  if (isWall(b, at)) return null
  const d = roll(p.d, dir)
  const n = numberAt(b, at)
  if (n && n !== d.t) return null
  return { at, d }
}
/** Why a roll can't be made, in plain words (empty if it can). */
export function whyNot(b: Board, p: Pos, dir: Dir): string {
  const x = (p.at % b.w) + STEP[dir][0], y = Math.floor(p.at / b.w) + STEP[dir][1]
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return 'That’s the edge of the board.'
  const at = y * b.w + x
  if (isWall(b, at)) return 'That square is a wall.'
  const d = roll(p.d, dir), n = numberAt(b, at)
  if (n && n !== d.t) return `Rolling there would put ${d.t} on top, but the square says ${n}.`
  return ''
}
export const solved = (b: Board, p: Pos) => p.at === b.goal && p.d.t === b.face

// The 24 ways a die can lie, numbered, so a position is one small number.
const ORI: string[] = []
const oriKey = (d: Die) => d.t * 100 + d.s * 10 + d.e
const ORI_INDEX = new Map<number, number>()
;(function all() {
  const queue: Die[] = [START_DIE]
  ORI_INDEX.set(oriKey(START_DIE), 0)
  ORI.push(`${START_DIE.t}${START_DIE.s}${START_DIE.e}`)
  while (queue.length) {
    const d = queue.shift()!
    for (const dir of DIRS) {
      const n = roll(d, dir)
      if (!ORI_INDEX.has(oriKey(n))) { ORI_INDEX.set(oriKey(n), ORI.length); ORI.push(`${n.t}${n.s}${n.e}`); queue.push(n) }
    }
  }
})()
export const ORIENTATIONS = ORI.length
const code = (p: Pos) => p.at * 24 + ORI_INDEX.get(oriKey(p.d))!
const decode = (c: number): Pos => { const o = ORI[c % 24]; return { at: Math.floor(c / 24), d: { t: +o[0], s: +o[1], e: +o[2] } } }

/** The fewest rolls from `from` to the goal, and the rolls of one shortest way (null if there is none). */
export function solve(b: Board, from: Pos = { at: b.start, d: START_DIE }): { moves: number; path: Dir[] } | null {
  if (solved(b, from)) return { moves: 0, path: [] }
  const start = code(from)
  const prev = new Int32Array(b.w * b.h * 24).fill(-1)
  const how = new Int8Array(b.w * b.h * 24)
  prev[start] = start
  let frontier = [start]
  while (frontier.length) {
    const next: number[] = []
    for (const c of frontier) {
      const p = decode(c)
      for (let k = 0; k < 4; k++) {
        const q = step(b, p, DIRS[k])
        if (!q) continue
        const qc = code(q)
        if (prev[qc] !== -1) continue
        prev[qc] = c
        how[qc] = k
        if (solved(b, q)) {
          const path: Dir[] = []
          for (let x = qc; x !== start; x = prev[x]) path.unshift(DIRS[how[x]])
          return { moves: path.length, path }
        }
        next.push(qc)
      }
    }
    frontier = next
  }
  return null
}

/** The next roll of a shortest way from here (null if solved or impossible). */
export function hintFrom(b: Board, p: Pos): Dir | null {
  return solve(b, p)?.path[0] ?? null
}

// ---- Making boards ----

/** A board with the same walls but every number wiped: how far it would be without the number rule. */
const blanked = (b: Board): Board => ({ ...b, cells: b.cells.map((c) => (c >= '1' && c <= '6' ? '.' : c)) })

export type Made = { rows: string; par: number; face: number }
/**
 * A random board w×h whose fewest rolls is between lo and hi, where the numbers really matter (at
 * least `extra` rolls more than the same board without numbers) and the way isn't a straight run.
 */
export function makeBoard(r: () => number, w: number, h: number, lo: number, hi: number, opts: { walls?: number; nums?: number; extra?: number; face?: number; tries?: number } = {}): Made | null {
  const { walls = 0.14, nums = 0.34, extra = 2, face = 6, tries = 4000 } = opts
  let best: Made | null = null, bestGap = Infinity
  for (let t = 0; t < tries; t++) {
    const cells = Array.from({ length: w * h }, () => {
      const x = r()
      return x < walls ? '#' : x < walls + nums ? String(1 + Math.floor(r() * 6)) : '.'
    })
    const a = Math.floor(r() * w * h)
    let g = Math.floor(r() * w * h)
    const dist = Math.abs((a % w) - (g % w)) + Math.abs(Math.floor(a / w) - Math.floor(g / w))
    if (g === a || dist < Math.min(w, h) - 1) continue
    cells[a] = 'A'; cells[g] = 'G'
    const rows = Array.from({ length: h }, (_, y) => cells.slice(y * w, y * w + w).join('')).join('/')
    const b = parse(rows, face)
    const s = solve(b)
    if (!s) continue
    const plain = solve(blanked(b))!
    if (s.moves - plain.moves < extra) continue
    if (s.moves >= lo && s.moves <= hi) return { rows, par: s.moves, face }
    const gap = s.moves < lo ? lo - s.moves : s.moves - hi
    if (gap < bestGap) { bestGap = gap; best = { rows, par: s.moves, face } }
  }
  return best
}

const SIZES: [number, number, number, number][] = [
  // w, h, lo, hi by weekday, Monday (smallest) to Sunday (biggest)
  [5, 5, 8, 11], [5, 6, 10, 13], [6, 6, 12, 15], [6, 6, 13, 17], [6, 7, 15, 19], [7, 7, 18, 23], [7, 8, 21, 27],
]
/** Today's board: small and short on Monday, bigger and longer at the weekend. */
export function dailyBoard(seed: string, weekday: number): Made {
  const [w, h, lo, hi] = SIZES[weekday]
  const r = seededRandom(`rolling-die:${seed}`)
  return makeBoard(r, w, h, lo, hi, { extra: 3 })!
}
