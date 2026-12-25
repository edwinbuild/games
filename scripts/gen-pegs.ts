// Builds Peg Solitaire's levels (run by hand: node --import ./scripts/ts-paths.mjs
// --experimental-strip-types scripts/gen-pegs.ts [central.json]). The classic named problems on
// the English board, the 15-hole triangle, and positions on the English and French boards made by
// playing backwards from one peg; each with its fewest moves from the solver (pegs.test.ts checks
// them all again). The full English game is too big to search here: its fewest moves (18) and a
// way that short come from scripts/gen-pegs-central.ts, which searches every position that can
// still finish; the test replays that way.
import { readFileSync, writeFileSync } from 'node:fs'
import { backwards, bit, count, fewest, fromHoles, full, GEOS, type BoardId } from '../src/games/peg-solitaire/pegs.ts'
import { seededRandom } from '../src/shell/daily.ts'

type Out = [BoardId, string, number, number, string?, string?]
const E = GEOS.E, T = GEOS.T
const at = (x: number, y: number) => E.holes.findIndex(([a, b]) => a === x && b === y)
const H = (xy: [number, number][]) => fromHoles(xy.map(([x, y]) => at(x, y)))
const row = (y: number, x0: number, x1: number) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y] as [number, number])
const tri = (r: number, c: number) => T.holes.findIndex(([a, b]) => a === r && b === c)

const named: { b: BoardId; p: number; end: number; name: string }[] = [
  { b: 'E', name: 'The cross', end: E.centre, p: H([[3, 1], [2, 2], [3, 2], [4, 2], [3, 3], [3, 4]]) },
  { b: 'E', name: 'The plus', end: E.centre, p: H([[3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [1, 3], [2, 3], [4, 3], [5, 3]]) },
  { b: 'E', name: 'The fireplace', end: E.centre, p: H([...row(0, 2, 4), ...row(1, 2, 4), ...row(2, 2, 4), [2, 3], [4, 3]]) },
  { b: 'E', name: 'The pyramid', end: E.centre, p: H([[3, 1], ...row(2, 2, 4), ...row(3, 1, 5), ...row(4, 0, 6)]) },
  { b: 'E', name: 'The arrow', end: E.centre, p: H([[3, 0], ...row(1, 2, 4), ...row(2, 1, 5), [3, 3], [3, 4], ...row(5, 2, 4), ...row(6, 2, 4)]) },
  { b: 'T', name: 'The triangle', end: -1, p: full(T) - bit(tri(2, 0)) },
  { b: 'T', name: 'Triangle, corner start', end: -1, p: full(T) - bit(tri(0, 0)) },
  { b: 'T', name: 'Triangle, back to the corner', end: tri(0, 0), p: full(T) - bit(tri(0, 0)) },
  { b: 'T', name: 'Triangle, the hard start', end: -1, p: full(T) - bit(tri(3, 1)) },
]
const out: (Out & { length: number })[] = []
const seen = new Set<string>()
function add(b: BoardId, p: number, end: number, name?: string) {
  const key = `${b}${p}:${end}`
  if (seen.has(key)) return null
  const par = fewest(p, GEOS[b], end, 4_000_000)
  if (!(par < Infinity)) { console.log('cannot finish:', name ?? key); return null }
  seen.add(key)
  const o: Out = [b, p.toString(36), end, par]
  if (name) o.push(name)
  out.push(o)
  return par
}
for (const n of named) console.log(n.name, add(n.b, n.p, n.end, n.name))
// Positions played backwards from one peg: a band of fewest moves for each size.
const plan: [BoardId, number, number][] = [
  ['E', 3, 1], ['E', 4, 2], ['E', 5, 3], ['E', 6, 3], ['E', 7, 4], ['E', 8, 5], ['F', 9, 5], ['F', 10, 6], ['E', 10, 6], ['E', 11, 6], ['F', 11, 6],
  ['E', 12, 7], ['F', 12, 6], ['F', 13, 7], ['E', 13, 7], ['F', 14, 7], ['E', 14, 8], ['F', 15, 8], ['E', 15, 8],
  ['F', 16, 8], ['E', 16, 9], ['F', 16, 9], ['F', 17, 8], ['E', 17, 9], ['F', 17, 9],
]
const r = seededRandom('peg-solitaire-levels')
for (const [b, n, want] of plan) {
  const g = GEOS[b]
  for (let t = 0; t < 400; t++) {
    const p = backwards(r, n, Math.floor(r() * g.n), g)
    if (count(p) !== n || seen.has(`${b}${p}:-1`)) continue
    if (fewest(p, g, -1, 4_000_000) !== want) continue
    add(b, p, -1)
    console.log(b, n, want)
    break
  }
}
// Easiest first: by fewest moves, then by pegs; the full English game last.
out.sort((a, b) => a[3] - b[3] || count(parseInt(a[1], 36)) - count(parseInt(b[1], 36)))
const central = JSON.parse(readFileSync(process.argv[2] ?? '/dev/stdin', 'utf8')) as { moves: number; runs: number[][] }
out.push(['E', (full(E) - bit(E.centre)).toString(36), E.centre, central.moves, 'The classic game', central.runs.map((run) => run.map((h) => h.toString(36)).join('')).join(' ')])
writeFileSync('src/games/peg-solitaire/levels.ts', `// Made by scripts/gen-pegs.ts: board (E English, F French, T triangle), the pegs (bit i = hole i, in
// base 36), the hole to finish in (-1: anywhere), the fewest moves, a name, and for the full board
// a way in that many moves (runs of jumps, holes in base 36). Checked again by pegs.test.ts.
export const LEVELS: [string, string, number, number, string?, string?][] = ${JSON.stringify(out)}
`)
console.log(out.length, 'levels', out.map((o) => o[3]).join(' '))
