// Builds Four Cubes' levels (run by hand: node --experimental-strip-types scripts/gen-four-cubes.ts).
// Each level is a colouring with a solution planted in it, kept only when it has exactly one
// solution (counting the stack turned round, stood on its head, or with front and back swapped
// along a loop of cubes as the same) and its fewest quarter-turns fits the level's place.
import { writeFileSync } from 'node:fs'
import { makeCubes, parOf, usable } from '../src/games/four-cubes/cubes.ts'

let a = 20261225
const rnd = () => { // mulberry32
  a = (a + 0x6d2b79f5) >>> 0
  let t = Math.imul(a ^ (a >>> 15), a | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// [cubes, fewest turns] for each level, easiest first.
const PLAN: [number, number][] = [
  [2, 1], [2, 2], [2, 2], [2, 3],
  [3, 2], [3, 2], [3, 3], [3, 3], [3, 4], [3, 4], [3, 5],
  [4, 3], [4, 3], [4, 4], [4, 4], [4, 4], [4, 5], [4, 5], [4, 5], [4, 5], [4, 6], [4, 6], [4, 6], [4, 6], [4, 6], [4, 7], [4, 7], [4, 7],
]
const used = new Set<string>()
const out: [string, number][] = []
for (const [n, par] of PLAN) {
  for (let t = 0; ; t++) {
    const cubes = makeCubes(n, rnd)
    if (used.has(cubes)) continue
    const l = { cubes }
    if (!usable(l) || parOf(l) !== par) continue
    used.add(cubes)
    out.push([cubes, par])
    break
  }
}
writeFileSync(new URL('../src/games/four-cubes/levels.ts', import.meta.url), `// Made by scripts/gen-four-cubes.ts: each stack's faces (six per cube: front, right, back, left,
// top, bottom; colours 0-3) and its fewest quarter-turns (checked again by cubes.test.ts).
// Do not edit by hand.
export const LEVELS: [string, number][] = ${JSON.stringify(out)}
`)
console.log(out.map(([c, p]) => `${c.length / 6}:${p}`).join(' '))
