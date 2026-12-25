// Builds Four Pieces' figures (run by hand: node --experimental-strip-types scripts/gen-four-pieces.ts
// [sheet.html]). Each figure is a shape drawn here; a search finds an arrangement of the four
// pieces that makes it exactly (every corner on whole units, edges straight or at 45°, so a shape
// is a set of quarter cells), which proves it solvable. Writes src/games/four-pieces/levels.ts.
import { writeFileSync } from 'node:fs'
import { Fig, mirrorsOf, row, sheet } from './dissect-lib.ts'
import { FOUR } from '../src/games/four-pieces/pieces.ts'
import { boxOf, inside, oriented, type Place, type Pt } from '../src/games/dissect/geom.ts'

/** The quarter cells (cell x, y; quarter 0 top, 1 right, 2 bottom, 3 left) inside a polygon. */
function quarters(poly: Pt[]): Set<string> {
  const b = boxOf([poly])
  const out = new Set<string>()
  const c: Pt[] = [[0.5, 0.2], [0.8, 0.5], [0.5, 0.8], [0.2, 0.5]]
  for (let y = Math.floor(b.y0); y < b.y1; y++) for (let x = Math.floor(b.x0); x < b.x1; x++) c.forEach(([dx, dy], q) => { if (inside([x + dx, y + dy], poly)) out.add(`${x},${y},${q}`) })
  return out
}
type Orient = { r: number; f: number; cells: [number, number, number][] }
const orients: Orient[][] = FOUR.kinds.map((k) => {
  const seen = new Set<string>()
  const list: Orient[] = []
  for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) {
    const cells = [...quarters(oriented(k, r, f, 4))].map((s) => s.split(',').map(Number) as [number, number, number])
    const sig = cells.map((c) => c.join(',')).sort().join(' ')
    if (seen.has(sig)) continue
    seen.add(sig)
    list.push({ r, f, cells })
  }
  return list
})

/** An arrangement of the four pieces that covers the polygon exactly, or null. */
function solve(target: Pt[]): Place[] | null {
  const want = quarters(target)
  const b = boxOf([target])
  const left = new Set(want)
  const out: Place[] = []
  const used = [false, false, false, false]
  const key = (s: string) => s.split(',').map(Number)
  function go(): boolean {
    if (!left.size) return used.every(Boolean)
    // The first quarter not yet covered, top to bottom, left to right.
    let first = ''
    let best = Infinity
    for (const s of left) { const [x, y, q] = key(s); const v = (y * 1000 + x) * 4 + q; if (v < best) { best = v; first = s } }
    const [fx, fy, fq] = key(first)
    for (let i = 0; i < 4; i++) {
      if (used[i]) continue
      for (const o of orients[i]) for (const [cx, cy, cq] of o.cells) {
        if (cq !== fq) continue
        const dx = fx - cx, dy = fy - cy
        if (dx < b.x0 - 12 || dx > b.x1 + 12) continue
        const mine = o.cells.map(([x, y, q]) => `${x + dx},${y + dy},${q}`)
        if (!mine.every((s) => left.has(s))) continue
        mine.forEach((s) => left.delete(s)); used[i] = true; out[i] = { r: o.r, f: o.f, x: dx, y: dy, on: true }
        if (go()) return true
        mine.forEach((s) => left.add(s)); used[i] = false
      }
    }
    return false
  }
  return go() ? out : null
}

/**
 * Shapes to make: name, difficulty (1-3), outline. Most were found by trying the pieces against
 * each other edge to edge and keeping the tidiest outlines (scripts/explore-four-pieces.ts).
 */
const SHAPES: [string, number, Pt[]][] = [
  ['The T', 3, [[0, 0], [6, 0], [6, 2], [4, 2], [4, 8], [2, 8], [2, 2], [0, 2]]],
  ["Parallelogram", 1, [[4,4],[4,10],[0,6],[0,0]]],
  ["Barn", 1, [[6,2],[6,6],[2,6],[0,4],[4,0]]],
  ["Twin sails", 1, [[4,4],[4,2],[8,6],[0,6],[0,0]]],
  ["Gem", 1, [[6,2],[6,6],[4,6],[0,2],[2,0],[4,0]]],
  ["Slide", 1, [[6,6],[4,6],[4,8],[2,8],[0,6],[0,0]]],
  ['Fir tree', 1, [[4, 0], [8, 4], [6, 4], [6, 6], [2, 6], [2, 4], [0, 4]]],
  ["Number 7", 2, [[4,4],[4,8],[6,8],[6,0],[0,0]]],
  ["House", 2, [[6,6],[2,6],[2,4],[0,4],[4,0],[6,0]]],
  ["Boomerang", 2, [[8,4],[8,8],[6,8],[6,4],[0,4],[4,0]]],
  ["Sailing boat", 2, [[6,2],[6,6],[8,8],[0,8],[4,4],[4,0]]],
  ["Yacht", 2, [[9,5],[7,7],[1,7],[0,6],[4,6],[4,0]]],
  ["Church", 2, [[6,2],[6,4],[8,6],[2,6],[2,4],[0,4],[4,0]]],
  ["Funnel", 2, [[3,3],[3,7],[0,7],[0,2],[1,1],[1,0],[6,0]]],
  ["Set square", 2, [[0,0],[0,6],[2,6],[2,2],[4,4],[6,2],[6,0]]],
  ["Table", 2, [[2,2],[2,8],[4,8],[4,2],[8,2],[6,0],[0,0]]],
  ["Ski jump", 2, [[8,2],[8,6],[0,6],[4,2],[6,4],[6,0]]],
  ['Stairs', 2, [[0, 0], [2, 0], [2, 2], [4, 2], [4, 4], [6, 4], [6, 6], [0, 6]]],
  ["Hammer", 3, [[1,1],[1,7],[4,7],[4,2],[5,3],[5,0],[0,0]]],
  ["Letter Y", 3, [[3,4],[3,8],[5,8],[5,1],[6,0],[0,0],[0,1]]],
  ["Goblet", 3, [[2,2],[2,8],[4,8],[4,4],[6,2],[6,0],[0,0]]],
  ["Cat", 3, [[5,2],[6,1],[6,5],[8,7],[0,7],[3,4],[3,0]]],
  ["Fish", 3, [[2,2],[8,2],[4,6],[4,4],[2,6],[0,6],[0,0]]],
  ["Boot", 3, [[2,2],[2,4],[8,4],[4,8],[2,6],[0,6],[0,0]]],
  ["Whale", 3, [[2,2],[8,2],[4,6],[2,4],[2,6],[0,6],[0,0]]],
  ["Signpost", 3, [[0,2],[0,8],[2,8],[2,4],[8,4],[4,0],[4,2]]],
]

const figs: Fig[] = []
for (const [name, d, poly] of SHAPES) {
  const ps = solve(poly)
  console.log(ps ? 'ok  ' : 'NONE', name)
  if (!ps) continue
  const f = new Fig(FOUR, name, d)
  ps.forEach((p, i) => f.place(i, p))
  figs.push(f)
}
const mirrors = mirrorsOf(figs)
const out = process.argv[2]
if (out) sheet([...figs, ...mirrors], out)
if (figs.length !== SHAPES.length || [...figs, ...mirrors].some((f) => f.problems().length)) { console.error('a shape has no arrangement, or problems'); process.exit(1) }
writeFileSync(new URL('../src/games/four-pieces/levels.ts', import.meta.url), `// Made by scripts/gen-four-pieces.ts: each shape's name, difficulty (1-3) and an arrangement of the
// four pieces that makes it ("turns flip x y" per piece). Checked by four-pieces.test.ts. Do not edit by hand.
export const LEVELS: [string, number, string][] = [
${figs.map(row).join(',\n')},
]
/** Extra shapes for the daily puzzle: the levels' mirror images. */
export const MIRRORS: [string, number, string][] = [
${mirrors.map(row).join(',\n')},
]
`)
console.log(figs.length, 'levels,', mirrors.length, 'mirrors')
