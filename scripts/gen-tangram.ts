// Builds Tangram's figures (run by hand: node --experimental-strip-types scripts/gen-tangram.ts
// [sheet.html]). Every figure is an arrangement of the seven real pieces written out here, so each
// one is solvable; its silhouette is the union of the pieces. Writes src/games/tangram/levels.ts.
import { writeFileSync } from 'node:fs'
import { Fig, mirrorsOf, row, sheet } from './dissect-lib.ts'
import { TANGRAM } from '../src/games/tangram/pieces.ts'
import type { Pt } from '../src/games/dissect/geom.ts'

const u = Math.SQRT2
// Pieces: 0, 1 large triangles; 2 medium; 3, 4 small; 5 square; 6 parallelogram.
// Triangles turned k: 0 ▽ (long side on top), 2 ◁, 4 △, 6 ▷; 1 ◣, 3 ◤, 5 ◥, 7 ◢ (k odd: the right
// angle in that corner). Corners: 0 and 1 the long side's ends, 2 the right angle.
const fig = (name: string, d: number) => new Fig(TANGRAM, name, d)
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
const SMALL5 = [2, 3, 4, 5, 6]

/** The square the pieces come from, top-left at (x, y). */
function std(f: Fig, x = 0, y = 0) {
  return f.put(0, 0, 0, 0, [x, y]).put(1, 6, 0, 0, [x, y + 4]).put(3, 2, 0, 0, [x + 4, y]).put(5, 1, 0, 0, [x + 3, y + 1])
    .put(4, 4, 0, 0, [x + 3, y + 3]).put(6, 0, 1, 0, [x + 3, y + 3]).put(2, 7, 0, 0, [x + 2, y + 4])
}
/** The big triangle: long side 8 at the bottom from (0, 4), the right angle at (4, 0). */
function bigTri(f: Fig) {
  return f.put(0, 2, 0, 0, [4, 0]).put(1, 4, 0, 0, [4, 4]).put(3, 6, 0, 0, [4, 2]).put(5, 1, 0, 0, [5, 1])
    .put(4, 4, 0, 0, [7, 3]).put(6, 0, 0, 0, [5, 3]).put(2, 1, 0, 0, [4, 2])
}

const figs: Fig[] = []
const F = (f: Fig) => { figs.push(f); return f }

F(std(fig('Square', 1)))
F(bigTri(fig('Big triangle', 1)))
F(bigTri(fig('Parallelogram', 1)).move(SMALL5, 4, 1, [4, 2]))
{
  // A house: the five small pieces as the roof over a square of the two large ones.
  const f = bigTri(fig('House', 1))
  f.move(SMALL5, 3, 0, [4, 4], [2 * u - 4, -4])
  f.put(0, 1, 0, 0, [u, 2 * u]).put(1, 5, 0, 2, [3 * u, 2 * u])
  F(f)
}

/** Shorthand on the grid of cells of side √2 (the large triangles' legs are 2 cells). */
const U = (f: Fig, i: number, k: number, fl: number, v: number, a: number, b: number) => f.put(i, k, fl, v, [a * u, b * u])

type C = 'bl' | 'tl' | 'tr' | 'br'
const TRI: Record<C, number> = { bl: 1, tl: 3, tr: 5, br: 7 }
/** Large or small triangle i with its right angle in corner c at cell point (x, y) (legs along the grid). */
const tri = (f: Fig, i: number, c: C, x: number, y: number) => U(f, i, TRI[c], 0, 2, x, y)
/** The medium triangle with its right angle at (x, y) pointing d (long side along the grid). */
const med = (f: Fig, d: 'down' | 'up' | 'left' | 'right', x: number, y: number) => U(f, 2, { down: 0, left: 2, up: 4, right: 6 }[d], 0, 2, x, y)
/** The square, top-left at (x, y). */
const sq = (f: Fig, x: number, y: number) => U(f, 5, 0, 0, 0, x, y)
/**
 * The parallelogram: 'h/' and 'h\\' lie flat (top side from x-1 to x, or x to x+1, at y; leaning
 * that way), 'v\\' and 'v/' stand up (left side, or right side, from y to y+1 at x).
 */
const par = (f: Fig, t: 'h/' | 'h\\' | 'v\\' | 'v/', x: number, y: number) => U(f, 6, t[0] === 'h' ? 3 : 1, t === 'h\\' || t === 'v/' ? 1 : 0, 0, x, y)
/** On the cells grid, a point off it by whole real units (for pieces at 45° to the grid). */
const at = (f: Fig, i: number, k: number) => f.v(i, k)

{
  // Sitting cat seen from behind: body, neck, head with ears, tail.
  const f = fig('Cat', 2)
  tri(f, 0, 'br', 2, 4); tri(f, 1, 'bl', 2, 4)
  med(f, 'down', 2, 2)
  f.put(5, 1, 0, 2, [2 * u, u])
  f.put(3, 6, 0, 2, at(f, 5, 0)); f.put(4, 2, 0, 2, at(f, 5, 0))
  par(f, 'h/', 6, 3)
  F(f)
}
{
  const f = fig('Sailing boat', 2)
  tri(f, 0, 'br', 2, 4); tri(f, 1, 'bl', 2, 4)
  par(f, 'h\\', 0, 4); med(f, 'down', 2, 5); tri(f, 4, 'br', 3, 5); tri(f, 3, 'tl', 3, 4)
  sq(f, 2, 1)
  F(f)
}
// The same on whole real units, with the large and small triangles' long sides along the grid.
const triR = (f: Fig, i: number, d: 'down' | 'up' | 'left' | 'right', x: number, y: number) => f.put(i, { down: 0, left: 2, up: 4, right: 6 }[d], 0, 2, [x, y])
const medR = (f: Fig, c: C, x: number, y: number) => f.put(2, TRI[c], 0, 2, [x, y])
/** The square as a diamond, top corner at (x, y). */
const sqR = (f: Fig, x: number, y: number) => f.put(5, 1, 0, 0, [x, y])
/** The parallelogram with its long sides along the grid; corner as for `par`. */
const parR = (f: Fig, t: 'h/' | 'h\\' | 'v\\' | 'v/', x: number, y: number) => f.put(6, t[0] === 'h' ? 0 : 2, t === 'h/' || t === 'v\\' ? 1 : 0, 0, [x, y])
/** The five small pieces as a triangle: right angle at cell point (x, y) pointing up, long side 4 cells below. */
const small5 = (f: Fig, x: number, y: number) => { const g = bigTri(new Fig(TANGRAM, '', 0)); g.move(SMALL5, 3, 0, [4, 4], [x * u - 4, y * u - 4]); for (const i of SMALL5) f.place(i, g.ps[i]!); return f }

{
  const f = fig('Trapezoid', 1)
  tri(f, 0, 'br', 2, 2); tri(f, 1, 'tl', 2, 0); small5(f, 4, 0)
  F(f)
}
{
  const f = fig('Hourglass', 1)
  tri(f, 0, 'tr', 2, 0); tri(f, 1, 'tl', 2, 0); small5(f, 2, 2)
  F(f)
}
const ALL = [0, 1, 2, 3, 4, 5, 6]
{
  const f = fig('Fish', 2)
  triR(f, 0, 'up', 2, 0); triR(f, 1, 'down', 2, 4)
  medR(f, 'bl', 4, 2); triR(f, 3, 'right', 5, 3); triR(f, 4, 'down', 5, 3)
  parR(f, 'h/', 2, 0); sqR(f, 0, 2)
  F(f.move(ALL, 0, 1, [3, 2]))
}
{
  const f = fig('Teapot', 2)
  triR(f, 0, 'up', 4, 4); triR(f, 1, 'left', 4, 4)
  parR(f, 'v/', 3, 3); triR(f, 3, 'right', 3, 3); triR(f, 4, 'left', 1, 2)
  medR(f, 'tl', 3, 3); sqR(f, 5, 1)
  F(f)
}
{
  const f = fig('Arrow', 1)
  tri(f, 0, 'br', 2, 2); tri(f, 1, 'bl', 2, 2)
  med(f, 'down', 2, 3); tri(f, 3, 'bl', 1, 3); tri(f, 4, 'br', 3, 3)
  sq(f, 1, 3); par(f, 'v\\', 2, 3)
  F(f)
}
{
  const f = fig('Fir tree', 1)
  med(f, 'up', 2, 0); tri(f, 0, 'br', 2, 3); tri(f, 1, 'bl', 2, 3)
  sq(f, 1.5, 3); par(f, 'h\\', 1, 4); tri(f, 3, 'bl', 1, 5); tri(f, 4, 'tr', 3, 4)
  F(f)
}
{
  const f = fig('Candlestick', 1)
  med(f, 'down', 1, 2); tri(f, 3, 'bl', 0, 2); tri(f, 4, 'br', 2, 2)
  tri(f, 0, 'bl', 0, 4); tri(f, 1, 'tr', 2, 2)
  f.put(5, 1, 0, 2, [u, u]); par(f, 'v\\', 2, 3)
  F(f)
}
{
  const f = fig('Rocket', 1)
  med(f, 'up', 1, 0); par(f, 'h\\', 0, 1); tri(f, 3, 'bl', 0, 2); tri(f, 4, 'tr', 2, 1)
  tri(f, 0, 'bl', 0, 4); tri(f, 1, 'tr', 2, 2)
  f.put(5, 1, 0, 0, [u, 4 * u])
  F(f)
}

/** The square as a diamond with its bottom corner at cell point (x, y). */
const diamondOn = (f: Fig, x: number, y: number) => f.put(5, 1, 0, 2, [x * u, y * u])
{
  const f = std(fig('Diamond', 1))
  F(f.move(ALL, 1, 0, [2, 2]))
}
{
  const f = fig('Twin peaks', 1)
  tri(f, 0, 'br', 2, 2); tri(f, 1, 'bl', 2, 2); small5(f, 6, 0)
  F(f)
}
{
  // Pieces meeting at single points: harder.
  const f = fig('Waving', 2)
  diamondOn(f, 2, 1)
  tri(f, 0, 'tr', 2, 1); tri(f, 1, 'tl', 2, 1)
  med(f, 'up', 2, 3); tri(f, 3, 'tl', 1, 4); tri(f, 4, 'tr', 3, 4)
  par(f, 'v/', 5, -1)
  F(f)
}
{
  const f = fig('Runner', 3)
  tri(f, 0, 'tl', 1, 1); diamondOn(f, 2, 1)
  par(f, 'h\\', 3, 1); tri(f, 3, 'tr', 1, 1)
  tri(f, 1, 'tr', 3, 3); med(f, 'left', 0, 4); tri(f, 4, 'br', 0, 5)
  F(f)
}
{
  const f = fig('Bird', 2)
  tri(f, 0, 'tr', 2, 0); tri(f, 1, 'tl', 2, 0)
  med(f, 'up', 2, -1)
  f.put(5, 1, 0, 0, [2 * u, 2 * u])
  const b = f.v(5, 2)
  f.put(3, 5, 0, 2, b); f.put(4, 3, 0, 2, b)
  par(f, 'v\\', 4, 0)
  F(f)
}
{
  // The famous kind of tangram paradox: two monks from the same seven pieces, one with a foot.
  const f = fig('Monk', 2)
  diamondOn(f, 2, 1); tri(f, 0, 'br', 2, 3); tri(f, 1, 'bl', 2, 3)
  par(f, 'h\\', 0, 3); med(f, 'down', 2, 4); tri(f, 3, 'br', 3, 4); tri(f, 4, 'tl', 3, 3)
  F(f)
}
{
  const f = fig('Monk with a foot', 2)
  diamondOn(f, 2, 1); tri(f, 0, 'br', 2, 3); tri(f, 1, 'bl', 2, 3)
  par(f, 'h\\', 0, 3); med(f, 'down', 2, 4); tri(f, 4, 'tl', 3, 3); tri(f, 3, 'bl', 1, 5)
  F(f)
}

/** The boat-shaped band: top side 4 cells from (x, y), bottom side 2 cells, one cell deep. */
const band = (f: Fig, x: number, y: number) => { par(f, 'h\\', x, y); med(f, 'down', x + 2, y + 1); tri(f, 3, 'br', x + 3, y + 1); tri(f, 4, 'tl', x + 3, y); return f }
{
  const f = fig('Bow tie', 1)
  tri(f, 0, 'bl', 0, 2); tri(f, 1, 'tl', 0, 2)
  small5(f, 6, 0); f.move(SMALL5, 6, 0, [6 * u, 0], [-4 * u, 2 * u])
  F(f)
}
{
  const f = fig('Lamp', 1)
  tri(f, 0, 'br', 2, 3); tri(f, 1, 'bl', 2, 3); diamondOn(f, 2, 1)
  par(f, 'v\\', 2, 3); med(f, 'down', 2, 6); tri(f, 3, 'bl', 1, 6); tri(f, 4, 'br', 3, 6)
  F(f)
}
{
  const f = fig('Kite', 2)
  triR(f, 0, 'up', 2, 0); triR(f, 1, 'down', 2, 4)
  sqR(f, 2, 4); parR(f, 'v\\', 2, 6); triR(f, 3, 'right', 3, 9); triR(f, 4, 'left', 3, 9)
  medR(f, 'bl', 4, 2)
  F(f)
}
{
  const f = fig('Dancer', 2)
  diamondOn(f, 2, 1); tri(f, 0, 'tr', 2, 1); tri(f, 1, 'tl', 2, 1)
  med(f, 'up', 2, 3); tri(f, 3, 'tl', 1, 4); par(f, 'h\\', 3, 4); tri(f, 4, 'bl', 4, 1)
  F(f)
}
{
  const f = fig('Mug', 1)
  tri(f, 0, 'bl', 0, 3); tri(f, 1, 'tr', 2, 1)
  med(f, 'down', 1, 4); tri(f, 3, 'bl', 0, 4); tri(f, 4, 'br', 2, 4)
  sq(f, 2, 2); par(f, 'v/', 2, -1)
  F(f)
}
{
  const f = fig('Longship', 2)
  band(f, 0, 3); tri(f, 1, 'br', 4, 3); tri(f, 0, 'bl', 0, 3); sq(f, 0, 0)
  F(f)
}

{
  const f = fig('Lighthouse', 1)
  band(f, 0, 4); f.move(SMALL5.filter((i) => i !== 5), 4, 1, [2 * u, 4.5 * u])
  tri(f, 0, 'bl', 1, 4); tri(f, 1, 'tr', 3, 2); diamondOn(f, 2, 2)
  F(f)
}
{
  const f = fig('Camel', 2)
  tri(f, 0, 'br', 2, 2); tri(f, 1, 'bl', 2, 2)
  par(f, 'v\\', -1, 0); tri(f, 3, 'br', -1, 1)
  sq(f, 0, 2); med(f, 'down', 3, 3); tri(f, 4, 'tl', 4, 2)
  F(f)
}
{
  const f = fig('Tortoise', 2)
  tri(f, 0, 'br', 2, 2); tri(f, 1, 'bl', 2, 2)
  tri(f, 3, 'tr', 1, 2); tri(f, 4, 'tl', 3, 2)
  f.put(6, 3, 0, 1, [0, 2 * u]); sq(f, -1, 0)
  med(f, 'right', 5, 2)
  F(f)
}

// Difficulty: 1 shapes with plain edges, 2 figures, 3 figures whose pieces meet only at corners.
const HARD: Record<string, number> = { Cat: 3, Waving: 3, Dancer: 3, Runner: 3, Candlestick: 2, Lamp: 2 }
for (const f of figs) f.d = HARD[f.name] ?? f.d
const ORDER = ['Square', 'Big triangle', 'Diamond', 'Parallelogram', 'Trapezoid', 'House', 'Twin peaks', 'Hourglass', 'Bow tie', 'Arrow', 'Fir tree', 'Rocket', 'Mug', 'Lighthouse',
  'Fish', 'Sailing boat', 'Longship', 'Teapot', 'Candlestick', 'Lamp', 'Camel', 'Tortoise', 'Kite', 'Bird', 'Monk', 'Monk with a foot', 'Waving', 'Dancer', 'Cat', 'Runner']
const levels = ORDER.map((n) => figs.find((f) => f.name === n)!)
if (levels.length !== figs.length || levels.some((f) => !f)) throw new Error('order does not list every figure')

const mirrors = mirrorsOf(levels)

const out = process.argv[2]
if (out) sheet([...levels, ...mirrors], out)
let bad = 0
for (const f of [...levels, ...mirrors]) { const p = f.problems(); if (p.length) { bad++; console.log(f.name, p.join(', ')) } }
if (bad) process.exit(1)
writeFileSync(new URL('../src/games/tangram/levels.ts', import.meta.url), `// Made by scripts/gen-tangram.ts: each figure's name, difficulty (1-3) and the arrangement of the
// seven pieces that makes it ("turns flip x y" per piece). Checked by tangram.test.ts. Do not edit by hand.
export const LEVELS: [string, number, string][] = [
${levels.map(row).join(',\n')},
]
/** Extra figures for the daily puzzle: the levels' mirror images. */
export const MIRRORS: [string, number, string][] = [
${mirrors.map(row).join(',\n')},
]
`)
console.log(levels.length, 'levels,', mirrors.length, 'mirrors')
