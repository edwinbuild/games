// A secret box (himitsu-bako): a wooden box whose panels slide in a hidden order. Every panel slides
// along its own line, one step at a time, between position 0 and its last position; a lock says a
// panel can make a certain step (either way) only while another panel is in certain positions.
// The box opens when the lid slides off (reaches its last position). A move is one panel sliding
// one step, the way box makers count ("a 7-step box").

/** The seven panels: the lid, two strips on the front and on the back, and the two end panels. */
export const PANELS = ['lid', 'front upper panel', 'front lower panel', 'back upper panel', 'back lower panel', 'left end', 'right end'] as const
export const LID = 0
/** Lid and side strips slide along the box (toward the right end is +); the end panels slide up (+) and down. */
export const AXIS: ('x' | 'y')[] = ['x', 'x', 'x', 'x', 'x', 'y', 'y']
const N = PANELS.length

/** Panel p's step between positions a and a+1 needs panel q in one of the positions in `mask` (bit i: position i). */
export type Lock = { p: number; a: number; q: number; mask: number }
export type Box = { max: number[]; start: number[]; locks: Lock[]; name?: string }

// ---------- Codes ----------

/** A box as a short code: max and start of each panel (two digits each), then four characters per lock. */
export const codeOf = (b: Box) => b.max.map((m, i) => `${m}${b.start[i]}`).join('') + b.locks.map((l) => `${l.p}${l.a}${l.q}${l.mask.toString(16)}`).join('')
export function parseBox(code: string, name?: string): Box {
  const max: number[] = [], start: number[] = [], locks: Lock[] = []
  for (let i = 0; i < N; i++) { max.push(+code[2 * i]); start.push(+code[2 * i + 1]) }
  for (let i = 2 * N; i + 3 < code.length; i += 4) locks.push({ p: +code[i], a: +code[i + 1], q: +code[i + 2], mask: parseInt(code[i + 3], 16) })
  return { max, start, locks, name }
}

// ---------- Rules ----------

/** Why panel p can't slide dir (±1) from here: 'end' (as far as it goes), 'locked', or null (it can). */
export function blocked(b: Box, pos: number[], p: number, dir: number): 'end' | 'locked' | null {
  const to = pos[p] + dir
  if (to < 0 || to > b.max[p]) return 'end'
  const a = Math.min(pos[p], to)
  for (const l of b.locks) if (l.p === p && l.a === a && !((l.mask >> pos[l.q]) & 1)) return 'locked'
  return null
}
export const canSlide = (b: Box, pos: number[], p: number, dir: number) => blocked(b, pos, p, dir) == null
export const slide = (pos: number[], p: number, dir: number) => pos.map((v, i) => (i === p ? v + dir : v))
export const isOpen = (b: Box, pos: number[]) => pos[LID] === b.max[LID]

// ---------- The solver ----------

export type Move = { p: number; dir: number }
/** Positions as whole numbers (each panel a digit in its own base), for fast searching. */
function compile(b: Box) {
  const stride: number[] = []
  let size = 1
  for (let p = 0; p < N; p++) { stride.push(size); size *= b.max[p] + 1 }
  const locks: [number, number][][][] = b.max.map((m) => Array.from({ length: m }, () => []))
  for (const l of b.locks) if (l.a < b.max[l.p]) locks[l.p][l.a].push([l.q, l.mask])
  const at = (s: number, p: number) => Math.floor(s / stride[p]) % (b.max[p] + 1)
  /** Calls f with each position one move from s. */
  const each = (s: number, f: (t: number) => void) => {
    for (let p = 0; p < N; p++) {
      const v = at(s, p)
      for (const d of [1, -1]) {
        const to = v + d
        if (to < 0 || to > b.max[p]) continue
        const ls = locks[p][Math.min(v, to)]
        let ok = true
        for (let i = 0; i < ls.length; i++) if (!((ls[i][1] >> at(s, ls[i][0])) & 1)) { ok = false; break }
        if (ok) f(s + d * stride[p])
      }
    }
  }
  const index = (pos: number[]) => pos.reduce((a, v, p) => a + v * stride[p], 0)
  const open = (s: number) => at(s, LID) === b.max[LID]
  return { size, each, index, open }
}

/**
 * Every position the box can reach from `from`, with each one's fewest moves to open it (-1: it
 * can't be opened from there), found by a search outward from the open positions (slides go both
 * ways, so the search can run backwards).
 */
export function explore(b: Box, from = b.start): { toOpen: (pos: number[]) => number; reached: number; fewest: number } {
  const c = compile(b)
  const seen = new Uint8Array(c.size)
  const s0 = c.index(from)
  const queue = [s0]
  seen[s0] = 1
  for (let i = 0; i < queue.length; i++) c.each(queue[i], (t) => { if (!seen[t]) { seen[t] = 1; queue.push(t) } })
  const dist = new Int32Array(c.size).fill(-1)
  const q = queue.filter(c.open)
  for (const s of q) dist[s] = 0
  for (let i = 0; i < q.length; i++) { const d = dist[q[i]] + 1; c.each(q[i], (t) => { if (dist[t] < 0) { dist[t] = d; q.push(t) } }) }
  return { toOpen: (pos) => dist[c.index(pos)], reached: queue.length, fewest: dist[s0] }
}

/** The fewest moves that open the box from `from` (-1: it can't be opened), stopping as soon as it knows. */
export function fewest(b: Box, from = b.start): number {
  const c = compile(b)
  const dist = new Int32Array(c.size).fill(-1)
  const s0 = c.index(from)
  dist[s0] = 0
  const queue = [s0]
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i]
    if (c.open(s)) return dist[s]
    c.each(s, (t) => { if (dist[t] < 0) { dist[t] = dist[s] + 1; queue.push(t) } })
  }
  return -1
}

/** The next move on a shortest way to open the box from `pos` (null when open or stuck). */
export function hintFrom(b: Box, pos: number[], toOpen = explore(b, pos).toOpen): Move | null {
  const d = toOpen(pos)
  if (d <= 0) return null
  for (let p = N - 1; p >= 0; p--) for (const dir of [1, -1]) {
    if (canSlide(b, pos, p, dir) && toOpen(slide(pos, p, dir)) === d - 1) return { p, dir }
  }
  return null
}

/** A shortest way to open the box from the start. */
export function solveBox(b: Box): Move[] {
  const { toOpen } = explore(b)
  const out: Move[] = []
  let s = b.start
  for (let m = hintFrom(b, s, toOpen); m; m = hintFrom(b, s, toOpen)) { out.push(m); s = slide(s, m.p, m.dir) }
  return out
}

/** Moves open at a position (panel and direction). */
export const movesAt = (b: Box, pos: number[]) => {
  const out: Move[] = []
  for (let p = 0; p < N; p++) for (const dir of [1, -1]) if (canSlide(b, pos, p, dir)) out.push({ p, dir })
  return out
}

// ---------- Making boxes ----------

/**
 * A box whose fewest opening moves is exactly `target`, made from a seeded random `r`: random
 * panels and locks, then locks changed one at a time while the fewest moves gets nearer the target.
 * It must also have false trails: more than one way to start (past the smallest boxes), and many
 * positions that lead nowhere.
 */
/** A seeded shuffle (Fisher–Yates): the same order in every browser, unlike sorting with a random comparison. */
function shuffle<T>(xs: T[], r: () => number): T[] {
  for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]] }
  return xs
}

export function makeBox(r: () => number, target: number, budget = 4000): Box {
  const int = (n: number) => Math.floor(r() * n)
  for (;;) {
    const extra = target <= 2 ? 1 : target <= 6 ? 2 + int(2) : target <= 12 ? 3 + int(2) : target <= 20 ? 4 + int(2) : 5 + int(2)
    const order = shuffle([1, 2, 3, 4, 5, 6], r)
    const active = [LID, ...order.slice(0, extra)]
    const max = Array(N).fill(0), start = Array(N).fill(0)
    for (const p of active) {
      max[p] = p === LID ? 1 + int(target > 8 ? 2 : 1) : 1 + int(target <= 4 ? 1 : target <= 12 ? 2 : 3)
      if (p !== LID && r() < 0.35) start[p] = int(max[p] + 1)
    }
    const transitions: [number, number][] = []
    for (const p of active) for (let a = 0; a < max[p]; a++) transitions.push([p, a])
    const randomLock = (p: number, a: number): Lock | null => {
      const others = active.filter((q) => q !== p && q !== LID)
      if (!others.length) return null
      const q = others[int(others.length)]
      const all = (1 << (max[q] + 1)) - 1
      let mask = 1 << int(max[q] + 1)
      if (max[q] >= 2 && r() < 0.3) mask = all & ~(1 << int(max[q] + 1))
      return { p, a, q, mask }
    }
    let locks: Lock[] = []
    const add = (ls: Lock[], l: Lock | null) => { if (l) ls.push(l) }
    for (const [p, a] of transitions) {
      if (p === LID || r() < 0.75) add(locks, randomLock(p, a))
      if (r() < 0.2) add(locks, randomLock(p, a))
    }
    const box = (ls: Lock[]): Box => ({ max, start, locks: ls })
    const score = (ls: Lock[]) => {
      const f = fewest(box(ls))
      return f < 0 ? -1000 : -Math.abs(f - target)
    }
    let s = score(locks)
    for (let it = 0; it < budget; it++) {
      if (s === 0) {
        const b = box(locks)
        if (target < 4 || (movesAt(b, start).length >= 2 && explore(b).reached >= target + 4)) return tidy(b)
      }
      const next = locks.slice()
      const roll = r()
      if (roll < 0.4 && next.length) { const i = int(next.length); next[i] = randomLock(next[i].p, next[i].a) ?? next[i] }
      else if (roll < 0.75) { const [p, a] = transitions[int(transitions.length)]; add(next, randomLock(p, a)) }
      else if (next.length > 1) next.splice(int(next.length), 1)
      if (!next.some((l) => l.p === LID)) continue
      const s2 = score(next)
      if (s2 >= s || r() < 0.03) { locks = next; s = s2 }
    }
  }
}

/** Merges locks on the same step and panel, then drops every lock the fewest moves doesn't need. */
function tidy(b: Box): Box {
  const sorted = b.locks.slice().sort((x, y) => x.p - y.p || x.a - y.a || x.q - y.q)
  let out: Lock[] = []
  for (const l of sorted) {
    const dup = out.find((o) => o.p === l.p && o.a === l.a && o.q === l.q)
    if (dup) dup.mask &= l.mask
    else out.push({ ...l })
  }
  const par = fewest(b)
  for (let i = out.length - 1; i >= 0; i--) {
    const fewer = out.filter((_, j) => j !== i)
    if (fewer.some((l) => l.p === LID) && fewest({ ...b, locks: fewer }) === par) out = fewer
  }
  return { ...b, locks: out }
}

/** The fewest moves for today's box by weekday (Monday first): a band each day, longer at the weekend. */
export const DAILY_BANDS: [number, number][] = [[4, 6], [6, 8], [7, 10], [9, 12], [10, 14], [12, 18], [14, 21]]
/** Today's box (r: the day's seeded random). */
export function dailyBox(r: () => number, weekday: number): Box {
  const [lo, hi] = DAILY_BANDS[weekday]
  return makeBox(r, lo + Math.floor(r() * (hi - lo + 1)))
}
