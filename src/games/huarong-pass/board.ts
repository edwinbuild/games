// Huarong Pass, the old Chinese sliding-block puzzle (sold in Europe from about 1900): blocks in a
// 4×5 tray; slide the big block out through the gap at the bottom. One move is one block moved
// any distance, even round a corner; moving the same block again straight after is the same move.

export const W = 4
export const H = 5
export type Kind = 'B' | 'V' | 'H' | 'S' // big 2×2, upright 1×2, flat 2×1, small 1×1
export type Piece = { k: Kind; x: number; y: number }
export const SIZE: Record<Kind, [number, number]> = { B: [2, 2], V: [1, 2], H: [2, 1], S: [1, 1] }
/** Where the big block's top-left must reach: in front of the gap at the bottom middle. */
export const GOAL = { x: 1, y: 3 }

/** A position as a short string: each cell holds the kind of block whose top-left corner is there, or '.'. Blocks of a kind are alike, so this is all that matters. */
export function keyOf(ps: Piece[]): string {
  const c = Array<string>(W * H).fill('.')
  for (const p of ps) c[p.y * W + p.x] = p.k
  return c.join('')
}
export function fromKey(k: string): Piece[] {
  const ps: Piece[] = []
  for (let i = 0; i < k.length; i++) if (k[i] !== '.') ps.push({ k: k[i] as Kind, x: i % W, y: Math.floor(i / W) })
  return ps
}

/** Which block covers each cell (-1: empty). */
export function occupancy(ps: Piece[]): Int8Array {
  const g = new Int8Array(W * H).fill(-1)
  ps.forEach((p, i) => {
    const [w, h] = SIZE[p.k]
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) g[(p.y + dy) * W + p.x + dx] = i
  })
  return g
}

export const solved = (ps: Piece[]) => ps.some((p) => p.k === 'B' && p.x === GOAL.x && p.y === GOAL.y)

/** Every place block `i` can slide to from where it is (through empty cells, one step at a time, turning corners), not counting where it is now. */
export function reach(ps: Piece[], i: number, g = occupancy(ps)): { x: number; y: number }[] {
  const p = ps[i]
  const [w, h] = SIZE[p.k]
  const fits = (x: number, y: number) => {
    if (x < 0 || y < 0 || x + w > W || y + h > H) return false
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const o = g[(y + dy) * W + x + dx]
      if (o !== -1 && o !== i) return false
    }
    return true
  }
  const seen = new Set([p.y * W + p.x])
  const out: { x: number; y: number }[] = []
  const queue = [[p.x, p.y]]
  while (queue.length) {
    const [x, y] = queue.shift()!
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy
      if (seen.has(ny * W + nx) || !fits(nx, ny)) continue
      seen.add(ny * W + nx)
      out.push({ x: nx, y: ny })
      queue.push([nx, ny])
    }
  }
  return out
}

/** Can block `i` step one square in this direction? */
export const canStep = (ps: Piece[], i: number, dx: number, dy: number): boolean =>
  reach(ps, i).some((q) => q.x === ps[i].x + dx && q.y === ps[i].y + dy)

export const moveTo = (ps: Piece[], i: number, x: number, y: number): Piece[] => ps.map((p, j) => (j === i ? { ...p, x, y } : p))

/** Every position one move away (as keys). */
export function neighbours(key: string): string[] {
  const ps = fromKey(key)
  const g = occupancy(ps)
  const out: string[] = []
  ps.forEach((_, i) => { for (const q of reach(ps, i, g)) out.push(keyOf(moveTo(ps, i, q.x, q.y))) })
  return out
}

/**
 * The fewest moves from this position to the goal, and a way to do it (the positions after each
 * move), or null if it can't be done. Searches every position, nearest first.
 */
export function solve(ps: Piece[], limit = 400000): { moves: number; path: string[] } | null {
  const start = keyOf(ps)
  if (solved(ps)) return { moves: 0, path: [] }
  const prev = new Map<string, string | null>([[start, null]])
  let frontier = [start]
  while (frontier.length && prev.size < limit) {
    const next: string[] = []
    for (const k of frontier) {
      for (const n of neighbours(k)) {
        if (prev.has(n)) continue
        prev.set(n, k)
        if (solved(fromKey(n))) {
          const path = [n]
          let c = k
          while (c !== start) { path.unshift(c); c = prev.get(c)! }
          return { moves: path.length, path }
        }
        next.push(n)
      }
    }
    frontier = next
  }
  return null
}

/** The moves (block, where to) that take `ps` along a path of positions, keeping each block's identity. */
export function stepsOf(ps: Piece[], path: string[]): { i: number; x: number; y: number }[] {
  const out: { i: number; x: number; y: number }[] = []
  let cur = ps
  for (const k of path) {
    let found: { i: number; x: number; y: number } | null = null
    for (let i = 0; i < cur.length && !found; i++) {
      for (const q of reach(cur, i)) if (keyOf(moveTo(cur, i, q.x, q.y)) === k) { found = { i, ...q }; break }
    }
    if (!found) break
    out.push(found)
    cur = moveTo(cur, found.i, found.x, found.y)
  }
  return out
}

/** The block to move next and where it goes, for a hint: the first move of a shortest way from here. */
export function hintFrom(ps: Piece[]): { i: number; x: number; y: number } | null {
  const s = solve(ps)
  return s?.path.length ? stepsOf(ps, s.path.slice(0, 1))[0] ?? null : null
}

/** Moves counted the traditional way: steps of the same block in a row are one move. */
export function countMoves(moved: number[]): number {
  let n = 0
  for (let i = 0; i < moved.length; i++) if (i === 0 || moved[i] !== moved[i - 1]) n++
  return n
}
