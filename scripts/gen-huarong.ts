// Builds Huarong Pass's levels and daily puzzles (run by hand: node --experimental-strip-types
// scripts/gen-huarong.ts). For several sets of blocks it explores every position reachable from
// random starts, measures each position's fewest moves to the goal (a search outward from all the
// goal positions), and picks starts with the big block at the top across a range of difficulty.
import { writeFileSync } from 'node:fs'
import { fromKey, keyOf, neighbours, solved, SIZE, W, H, type Kind, type Piece } from '../src/games/huarong-pass/board.ts'

let seed = 12345
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
const SETS: Record<string, number> = {} // set name -> counts V H S
const sets: [number, number, number][] = [[4, 1, 4], [3, 2, 4], [2, 3, 4], [5, 0, 4], [4, 2, 2], [2, 2, 6], [1, 4, 4], [3, 3, 2], [3, 1, 6], [4, 0, 6]]

function randomStart([v, h, s]: [number, number, number]): Piece[] | null {
  const kinds: Kind[] = ['B', ...Array(v).fill('V'), ...Array(h).fill('H'), ...Array(s).fill('S')]
  const g = new Int8Array(W * H).fill(-1)
  const ps: Piece[] = []
  const fits = (k: Kind, x: number, y: number) => {
    const [w, hh] = SIZE[k]
    if (x + w > W || y + hh > H) return false
    for (let dy = 0; dy < hh; dy++) for (let dx = 0; dx < w; dx++) if (g[(y + dy) * W + x + dx] !== -1) return false
    return true
  }
  for (const k of kinds) {
    const spots: [number, number][] = []
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fits(k, x, y)) spots.push([x, y])
    if (!spots.length) return null
    const [x, y] = spots[Math.floor(rnd() * spots.length)]
    const [w, hh] = SIZE[k]
    for (let dy = 0; dy < hh; dy++) for (let dx = 0; dx < w; dx++) g[(y + dy) * W + x + dx] = ps.length
    ps.push({ k, x, y })
  }
  return ps
}

type Found = { key: string; par: number; set: string }
const found: Found[] = []
const explored = new Set<string>()
for (const set of sets) {
  const name = set.join('')
  let tries = 0
  while (tries++ < 60) {
    const st = randomStart(set)
    if (!st) continue
    const k0 = keyOf(st)
    if (explored.has(k0)) continue
    // The whole component.
    const comp = new Map<string, string[]>()
    const queue = [k0]
    comp.set(k0, [])
    while (queue.length && comp.size < 600000) {
      const k = queue.pop()!
      const ns = neighbours(k)
      comp.set(k, ns)
      for (const n of ns) if (!comp.has(n)) { comp.set(n, []); queue.push(n) }
    }
    for (const k of comp.keys()) explored.add(k)
    const goals = [...comp.keys()].filter((k) => solved(fromKey(k)))
    if (!goals.length) continue
    const dist = new Map<string, number>(goals.map((g) => [g, 0]))
    let frontier = goals
    while (frontier.length) {
      const next: string[] = []
      for (const k of frontier) {
        const ns = comp.get(k)!.length ? comp.get(k)! : neighbours(k)
        for (const n of ns) if (!dist.has(n)) { dist.set(n, dist.get(k)! + 1); next.push(n) }
      }
      frontier = next
    }
    let max = 0
    for (const [k, d] of dist) {
      max = Math.max(max, d)
      const big = k.indexOf('B')
      if (d >= 3 && (Math.floor(big / W) === 0 || (d < 14 && Math.floor(big / W) <= (d < 8 ? 2 : 1)))) found.push({ key: k, par: d, set: name })
    }
    console.error(`set ${name}: component ${comp.size}, goals ${goals.length}, hardest ${max}`)
  }
}
console.error('candidates', found.length)

const used = new Set<string>()
function pick(lo: number, hi: number, avoidSet = ''): Found {
  const pool = found.filter((f) => f.par >= lo && f.par <= hi && !used.has(f.key))
  const other = pool.filter((f) => f.set !== avoidSet)
  const from = other.length ? other : pool
  if (!from.length) throw new Error(`nothing between ${lo} and ${hi}`)
  const f = from[Math.floor(rnd() * from.length)]
  used.add(f.key)
  return f
}
const CLASSIC = 'VB.V' + '....' + 'VH.V' + '.SS.' + 'S..S'
used.add(CLASSIC)
const targets = [3, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 17, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 43, 46, 49, 52, 55, 58, 61, 64, 68, 72, 76, 80, 86, 92, 100, 110]
const levels: [string, number][] = []
let last = ''
for (const t of targets) {
  const f = pick(t, t + Math.max(1, Math.round(t * 0.08)), last)
  last = f.set
  levels.push([f.key, f.par])
}
// The famous layout goes in at its place in the climb.
const at = levels.findIndex(([, p]) => p > 81)
levels.splice(at < 0 ? levels.length : at, 0, [CLASSIC, 81])
levels.splice(levels.length - 1, 1) // keep 40
const bands: [number, number][] = [[10, 20], [16, 28], [22, 36], [28, 44], [36, 54], [46, 70], [56, 95]] // Monday .. Sunday
const daily = bands.map(([lo, hi]) => Array.from({ length: 24 }, () => { const f = pick(lo, hi); return [f.key, f.par] as [string, number] }))
const out = `// Made by scripts/gen-huarong.ts: each start and its fewest moves (checked again by board.test.ts).
// Do not edit by hand.
/** The levels, easiest first. */
export const LEVELS: [string, number][] = ${JSON.stringify(levels)}
/** Daily starts by weekday, Monday (easiest) to Sunday (hardest). */
export const DAILY: [string, number][][] = ${JSON.stringify(daily)}
export const CLASSIC = '${CLASSIC}'
`
writeFileSync(new URL('../src/games/huarong-pass/levels.ts', import.meta.url), out)
console.error('levels', levels.map(([, p]) => p).join(' '))
