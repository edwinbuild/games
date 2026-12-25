// Builds Twin Rings' levels (run by hand: node --experimental-strip-types scripts/gen-twin-rings.ts).
// Each level is the colour pattern turned by a seeded number of random steps; the fewest steps back
// (a search from both ends) is its par, which must fit the level's place in the list.
import { writeFileSync } from 'node:fs'
import { parOf, scramble, type Level, type Pattern } from '../src/games/twin-rings/rings.ts'

let a = 20261225
const rnd = () => { // mulberry32
  a = (a + 0x6d2b79f5) >>> 0
  let t = Math.imul(a ^ (a >>> 15), a | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// [ring size, crossing gap, pattern, fewest steps] for each level, easiest first.
const PLAN: [number, number, Pattern, number][] = [
  [6, 2, 'two', 1], [6, 2, 'two', 2], [6, 2, 'two', 3],
  [8, 2, 'two', 3], [8, 2, 'two', 4], [8, 2, 'two', 5],
  [8, 2, 'three', 3], [8, 2, 'three', 4], [8, 2, 'three', 5], [8, 2, 'three', 6],
  [10, 3, 'three', 5], [10, 3, 'three', 6], [10, 3, 'three', 7], [10, 3, 'three', 8],
  [10, 3, 'four', 6], [10, 3, 'four', 7], [10, 3, 'four', 8], [10, 3, 'four', 9], [10, 3, 'four', 10],
  [12, 4, 'four', 8], [12, 4, 'four', 9], [12, 4, 'four', 10], [12, 4, 'four', 11], [12, 4, 'four', 12],
  [12, 4, 'four', 12], [12, 4, 'four', 13], [12, 4, 'four', 14],
]
const used = new Set<string>()
const out: [number, number, Pattern, string, number][] = []
for (const [m, j, p, par] of PLAN) {
  for (let t = 0; ; t++) {
    const s = scramble({ m, j }, p, par + 1 + Math.floor(rnd() * 3), rnd)
    const l: Level = { m, j, p, s }
    if (used.has(s) || parOf(l) !== par) continue
    used.add(s)
    out.push([m, j, p, s, par])
    break
  }
}
writeFileSync(new URL('../src/games/twin-rings/levels.ts', import.meta.url), `// Made by scripts/gen-twin-rings.ts: ring size, crossing gap, colour pattern, the marbles' start
// (one colour digit per marble) and the fewest steps (checked again by rings.test.ts).
// Do not edit by hand.
import type { Pattern } from './rings'
export const LEVELS: [number, number, Pattern, string, number][] = ${JSON.stringify(out)}
`)
console.log(out.map((l) => `${l[0]}${l[2][0]}:${l[4]}`).join(' '))
