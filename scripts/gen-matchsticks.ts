// Builds Matchsticks' levels (run by hand: node --experimental-strip-types scripts/gen-matchsticks.ts).
// Each puzzle is made at random and kept only if the solver finds that it needs exactly the
// matches it says and has only a few answers; the parlour classics the solver confirms are put in
// by hand. Writes src/games/matchsticks/levels.ts (checked again by sticks.test.ts).
import { writeFileSync } from 'node:fs'
import { across, codeOf, edgeCount, layoutOf, makeSum, solutions, squaresIn, upright, type Level, parseLevel } from '../src/games/matchsticks/sticks.ts'

let seed = 20261225
const r = () => { // mulberry32
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Every squares puzzle on a w×h grid made of unit squares that k matches solve in at most `most` ways (cached). */
const catalogue = new Map<string, string[]>()
function every(k: number, remove: boolean, w: number, h: number, most: number): string[] {
  const key = [k, remove, w, h, most].join()
  if (catalogue.has(key)) return catalogue.get(key)!
  const found: string[] = []
  for (let cells = 1; cells < 1 << (w * h); cells++) {
    if ((cells & (cells - 1)) === 0) continue // at least two squares
    const b = new Uint8Array(edgeCount(w, h))
    for (let c = 0; c < w * h; c++) if (cells >> c & 1) {
      const x = c % w, y = Math.floor(c / w)
      b[across(w, x, y)] = b[across(w, x, y + 1)] = b[upright(w, h, x, y)] = b[upright(w, h, x + 1, y)] = 1
    }
    const start = b.join('')
    const base: Level = { kind: remove ? 'rm' : 'sq', w, h, start, k, n: 0 }
    const now = squaresIn(layoutOf(base), start).count
    for (let n = 1; n <= now + 2; n++) {
      if (n === now && !remove) continue
      const l = { ...base, n }
      const { all, fewest } = solutions(l)
      if (fewest === k && all.length <= most) found.push(codeOf(l))
    }
  }
  catalogue.set(key, found)
  return found
}
const pickFrom = (list: string[]) => parseLevel(list[Math.floor(r() * list.length)])

// The classics: twelve matches in a 2×2 window, seventeen in a 2×3 one, twenty-four in a 3×3 one.
const CLASSIC: Record<string, string> = {
  'q3:3x2:3:rdrg': 'Twelve matches',
  'r5:3x2:3:vvvo': 'Seventeen matches',
  'r8:3x3:2:vvvvu': 'Twenty-four matches',
}
type Plan = string | (() => Level)
const sum = (k: number, big: boolean, most = 2) => () => makeSum(r, k, big, most)
const sq = (k: number, w: number, h: number, most = 3) => () => pickFrom(every(k, false, w, h, most))
const rm = (k: number, w: number, h: number, most = 3) => () => pickFrom(every(k, true, w, h, most))
const PLAN: Plan[] = [
  sum(1, false, 1), sq(1, 3, 2), sum(1, false), rm(2, 3, 2, 1), sum(1, false), sq(1, 3, 2),
  sum(1, true), 'r3:3x2:2:vvvo', sq(1, 3, 3, 2), sum(1, true), 'q3:3x2:3:rdrg', sum(2, false, 1),
  sq(2, 3, 2, 1), 'r5:3x2:3:vvvo', sum(2, false), rm(4, 3, 3, 1), sum(1, true, 1), sq(2, 3, 3, 2),
  sum(2, true), sq(3, 3, 2, 1), sum(2, false, 1), 'r8:3x3:2:vvvvu', sq(2, 3, 3, 1), sum(2, true),
  sq(3, 3, 3, 2), rm(6, 3, 3, 1), sum(2, true, 1), 'q4:3x3:2:rc7e0', sq(3, 4, 3, 2), sum(2, true, 1),
  sq(3, 3, 3, 1), sq(3, 4, 3, 1),
]
const seen = new Set<string>()
const out: string[] = []
for (const p of PLAN) {
  let code = ''
  for (let i = 0; i < 200; i++) {
    code = codeOf(typeof p === 'string' ? parseLevel(p) : p())
    if (!seen.has(code)) break
  }
  if (seen.has(code)) throw new Error('no new puzzle for ' + code)
  seen.add(code)
  const l = parseLevel(code)
  const { all, fewest } = solutions(l)
  console.log(code.padEnd(26), 'answers', all.length, 'fewest', fewest)
  out.push(code)
}
writeFileSync(new URL('../src/games/matchsticks/levels.ts', import.meta.url), `// Made by scripts/gen-matchsticks.ts: each level as a short code (see parseLevel), easiest first.
// Do not edit by hand.
export const LEVELS: string[] = ${JSON.stringify(out)}
/** The classics, by code. */
export const NAMES: Record<string, string> = ${JSON.stringify(CLASSIC)}
`)
