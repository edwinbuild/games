// Proves the fewest moves for the classic English game (33 holes, all full but the centre, finish
// with one peg in the centre), counting a run of jumps by one peg as one move, and finds a way that
// short. Run by hand (takes some minutes and a few GB):
//   node --max-old-space-size=8000 --import ./scripts/ts-paths.mjs --experimental-strip-types scripts/gen-pegs-central.ts
// 1. Every position reachable from the start, jump by jump, up to symmetry (about 23 million).
// 2. Of those, the ones that can still finish in the centre: x can finish iff its complement is
//    reachable from the start (the game played backwards is the game on the complement).
// 3. A search outward from the start, one move (run of jumps) at a time, through those positions
//    only, until the finish turns up: that many moves is the fewest, and the way is kept.
import { writeFileSync } from 'node:fs'
import { canon, doJump, canJump, full, GEOS, bit, count, has } from '../src/games/peg-solitaire/pegs.ts'

const g = GEOS.E
const END = g.centre
const FULL = full(g)
const start = FULL - bit(END)
const goal = bit(END)
const t0 = Date.now()
const log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a)

// A growable hash set of positions (numbers below 2^48; 0 marks an empty slot).
class PosSet {
  t: Float64Array
  n = 0
  constructor(bits = 16) { this.t = new Float64Array(1 << bits) }
  private slot(k: number) { return (Math.imul((k % 16777216) | 0, 0x9e3779b1) ^ Math.imul(Math.floor(k / 16777216) | 0, 0x85ebca6b)) >>> 0 }
  add(k: number): boolean {
    if (this.n * 2 > this.t.length) this.grow()
    const m = this.t.length - 1
    for (let i = this.slot(k) & m; ; i = (i + 1) & m) {
      const v = this.t[i]
      if (v === 0) { this.t[i] = k; this.n++; return true }
      if (v === k) return false
    }
  }
  private grow() {
    const old = this.t
    this.t = new Float64Array(old.length * 2)
    this.n = 0
    for (const v of old) if (v) this.add(v)
  }
  sorted(): Float64Array {
    const out = new Float64Array(this.n)
    let j = 0
    for (const v of this.t) if (v) out[j++] = v
    return out.sort()
  }
}
const inSorted = (a: Float64Array, k: number) => {
  let lo = 0, hi = a.length - 1
  while (lo <= hi) { const mid = (lo + hi) >> 1; const v = a[mid]; if (v === k) return true; if (v < k) lo = mid + 1; else hi = mid - 1 }
  return false
}

// 1. Forward levels: F[k] = positions after k jumps (32 - k pegs), canonical, sorted.
const F: Float64Array[] = [Float64Array.of(canon(start, g, END))]
for (let k = 0; k < 31; k++) {
  const next = new PosSet(20)
  for (const p of F[k]) for (const j of g.jumps) if (canJump(p, j)) next.add(canon(doJump(p, j), g, END))
  F.push(next.sorted())
  log(`after ${k + 1} jumps: ${F[k + 1].length} positions`)
}
// 2. Solvable: x (after k jumps) can finish iff its complement is in F[31 - k].
const S: Float64Array[] = F.map((level, k) => {
  const keep: number[] = []
  for (const x of level) if (inSorted(F[31 - k], canon(FULL - x, g, END))) keep.push(x)
  return Float64Array.from(keep)
})
log('solvable by jumps made:', S.map((s) => s.length).join(' '), 'total', S.reduce((a, s) => a + s.length, 0))
for (let k = 0; k < F.length; k++) if (k !== 0 && k !== 31) F[k] = new Float64Array(0) // free memory
const solvable = (p: number) => inSorted(S[32 - count(p)], canon(p, g, END))

// 3. Moves outward from the start through solvable positions only.
const parent = new Map<number, number>([[canon(start, g, END), -1]])
let frontier = [start]
let moves = 0
const goalKey = canon(goal, g, END)
search: while (frontier.length) {
  moves++
  const next: number[] = []
  for (const p of frontier) {
    const pk = canon(p, g, END)
    for (let a = 0; a < g.n; a++) {
      if (!has(p, a)) continue
      const walk = (q: number, at: number) => {
        for (const kk of g.from[at]) {
          const j = g.jumps[kk]
          if (!canJump(q, j)) continue
          const r = doJump(q, j)
          if (!solvable(r)) continue
          const rk = canon(r, g, END)
          if (!parent.has(rk)) { parent.set(rk, pk); next.push(rk) }
          walk(r, j[2])
        }
      }
      walk(p, a)
    }
  }
  log(`move ${moves}: ${next.length} new positions`)
  if (parent.has(goalKey)) break search
  frontier = next
}
// The way, as canonical positions, then as real runs of jumps from the real start.
const chain: number[] = []
for (let k = goalKey; k !== -1; k = parent.get(k)!) chain.unshift(k)
let cur = start
const runs: number[][] = []
for (let i = 1; i < chain.length; i++) {
  let found: number[] | null = null
  for (let a = 0; a < g.n && !found; a++) {
    if (!has(cur, a)) continue
    const walk = (q: number, at: number, path: number[]): boolean => {
      for (const kk of g.from[at]) {
        const j = g.jumps[kk]
        if (!canJump(q, j)) continue
        const r = doJump(q, j), np = [...path, j[2]]
        if (canon(r, g, END) === chain[i]) { found = np; cur = r; return true }
        if (walk(r, j[2], np)) return true
      }
      return false
    }
    walk(cur, a, [a])
  }
  runs.push(found!)
}
log(`fewest moves: ${moves}`, JSON.stringify(runs))
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ moves, runs }) + '\n')
