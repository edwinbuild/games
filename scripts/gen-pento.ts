// Builds Pentomino Box's levels (run by hand: node --import ./scripts/ts-paths.mjs
// --experimental-strip-types scripts/gen-pento.ts). Small boxes first, each with pieces the solver
// can pack into it, then the classic boxes that take all twelve. pento.test.ts packs every one again.
import { writeFileSync } from 'node:fs'
import { LETTERS, nibbledBox, parseBox, solve } from '../src/games/pentomino-box/pento.ts'
import { seededRandom } from '../src/shell/daily.ts'

const r = seededRandom('pentomino-box-levels')
// A box ('WxH', rows, or a number of pieces for a box with nibbled edges), and a name for the classics.
const PLAN: [string | number, string?][] = [
  ['5x3', 'First fit'], ['5x3'], ['5x4'], ['5x4'], ['4x5'], ['5x5'], [5], ['5x6'], ['3x10'], [6],
  ['5x7'], [7], ['4x10'], ['5x8'], [8], [8], ['5x9'], ['3x15'], [9], ['5x10'], [10], [10], ['5x11'], [11], [12], [12],
  ['6x10', 'The 6×10 box'], ['5x12', 'The 5×12 box'], ['4x15', 'The 4×15 box'],
  ['#......#/' + '......../'.repeat(6) + '#......#', '8×8 without its corners'], ['......../'.repeat(3) + '...##.../...##.../' + '......../'.repeat(2) + '........', '8×8 with a hole in the middle'],
  ['3x20', 'The 3×20 box'],
]
const out: [string, string, string?][] = []
for (const [spec, name] of PLAN) {
  let box = typeof spec === 'number' ? nibbledBox(r, spec * 5) : spec
  while (typeof spec === 'number' && !box.includes('#')) box = nibbledBox(r, spec * 5)
  let b = parseBox(box)
  const k = b.open.filter(Boolean).length / 5
  for (let t = 0; ; t++) {
    if (typeof spec === 'number' && t && t % 20 === 0) { do box = nibbledBox(r, spec * 5); while (!box.includes('#')); b = parseBox(box) }
    // All twelve for the big boxes; otherwise pieces the solver picks at random.
    const s = k === 12 ? solve(b, LETTERS) : solve(b, '', [], { optional: LETTERS, shuffle: r })
    if (s && s.length === k) {
      const pieces = s.map((p) => p.l).sort((a, c) => LETTERS.indexOf(a) - LETTERS.indexOf(c)).join('')
      if (out.some(([bx, ps]) => bx === box && ps === pieces) && t < 50) continue
      out.push(name ? [box, pieces, name] : [box, pieces])
      console.log(box, pieces, name ?? '')
      break
    }
    if (t > 200) throw new Error(`cannot pack ${box}`)
  }
}
writeFileSync('src/games/pentomino-box/levels.ts', `// Made by scripts/gen-pento.ts: each box ('WxH', or rows with '#' for blocked squares), its pieces and
// a name for the classics (pento.test.ts packs every one again). Do not edit by hand.
export const LEVELS: [string, string, string?][] = ${JSON.stringify(out)}
`)
console.log(out.length, 'levels')
