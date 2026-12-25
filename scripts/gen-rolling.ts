// Builds Rolling Die's levels (run by hand: node --import ./scripts/ts-paths.mjs
// --experimental-strip-types scripts/gen-rolling.ts). Random boards, each measured by a search
// over every square and every way the die can lie, kept when the fewest rolls lands in the band
// for that level and the numbers really matter (the same board without numbers would be shorter).
import { writeFileSync } from 'node:fs'
import { makeBoard, type Made } from '../src/games/rolling-die/die.ts'
import { seededRandom } from '../src/shell/daily.ts'

// w, h, lowest and highest fewest rolls, how many rolls the numbers must add, face at the goal, numbers' share
const PLAN: [number, number, number, number, number, number, number][] = [
  [4, 3, 3, 4, 0, 6, 0], [4, 4, 4, 5, 0, 6, 0.12], [4, 4, 5, 6, 1, 6, 0.25], [5, 4, 6, 7, 1, 6, 0.3],
  [5, 4, 6, 8, 2, 3, 0.3], [5, 5, 7, 9, 2, 6, 0.32], [5, 5, 8, 10, 2, 6, 0.34], [5, 5, 9, 11, 3, 6, 0.34],
  [6, 5, 9, 11, 3, 2, 0.34], [6, 5, 10, 12, 3, 6, 0.34], [6, 6, 11, 13, 3, 6, 0.34], [6, 6, 12, 14, 3, 6, 0.36],
  [6, 6, 12, 14, 4, 5, 0.36], [6, 6, 13, 15, 4, 6, 0.36], [6, 6, 14, 16, 4, 6, 0.36], [7, 6, 14, 16, 4, 6, 0.36],
  [7, 6, 15, 17, 4, 1, 0.36], [7, 6, 16, 18, 4, 6, 0.36], [7, 7, 16, 18, 5, 6, 0.36], [7, 7, 17, 19, 5, 6, 0.38],
  [7, 7, 18, 20, 5, 4, 0.38], [7, 7, 19, 21, 5, 6, 0.38], [7, 7, 20, 22, 5, 6, 0.38], [7, 8, 21, 23, 5, 6, 0.38],
  [7, 8, 22, 24, 6, 3, 0.38], [7, 8, 23, 25, 6, 6, 0.38], [7, 8, 24, 26, 6, 6, 0.4], [7, 8, 25, 27, 6, 6, 0.4],
  [7, 8, 26, 28, 6, 2, 0.4], [7, 8, 27, 30, 6, 6, 0.4], [7, 8, 29, 32, 6, 6, 0.4], [7, 8, 31, 36, 6, 6, 0.4],
]
const out: Made[] = []
PLAN.forEach(([w, h, lo, hi, extra, face, nums], i) => {
  const r = seededRandom(`rolling-die-level-${i}`)
  for (let k = 0; ; k++) {
    const m = makeBoard(r, w, h, lo, hi, { extra, face, nums, walls: i < 2 ? 0.08 : 0.14, tries: 20000 })
    if (m && m.par >= lo && m.par <= hi && !out.some((o) => o.rows === m.rows)) { out.push(m); console.log(i + 1, m.par, m.face, m.rows); break }
    if (k > 20) throw new Error(`no board for level ${i + 1}`)
  }
})
writeFileSync('src/games/rolling-die/levels.ts', `// Made by scripts/gen-rolling.ts: each board, its fewest rolls and the face wanted on top at the goal
// (checked again by die.test.ts). Do not edit by hand.
export const LEVELS: [string, number, number][] = ${JSON.stringify(out.map((m) => [m.rows, m.par, m.face]))}
`)
