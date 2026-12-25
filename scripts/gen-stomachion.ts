// Builds the Stomachion's levels (run by hand: node --experimental-strip-types scripts/gen-stomachion.ts
// [sheet.html]). The fourteen pieces fall into four groups that are each a right triangle with legs
// 6 and 12 (two make each half of the square); the figures move those groups (and smaller groups
// within them) about, so each is an arrangement of the real pieces written out here and solvable.
// The early levels use some of the pieces, or have most of them fixed in place. Writes
// src/games/stomachion/levels.ts.
import { writeFileSync } from 'node:fs'
import { Fig, mirrorsOf, row, sheet } from './dissect-lib.ts'
import { ORIGIN, STOMACHION } from '../src/games/stomachion/pieces.ts'
import type { Pt } from '../src/games/dissect/geom.ts'

// Pieces 0-13 as in pieces.ts. The four big triangles: where the right angle is in the square, and
// which way the long leg (12) and the short leg (6) run from it.
type Dir = 'u' | 'd' | 'l' | 'r'
const V: Record<Dir, Pt> = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }
type Group = { idx: number[]; ra: Pt; long: Dir; short: Dir }
const T1: Group = { idx: [1, 2, 3], ra: [0, 0], long: 'd', short: 'r' }
const T2: Group = { idx: [0, 4, 5, 6], ra: [6, 12], long: 'u', short: 'l' }
const T3: Group = { idx: [8, 9], ra: [12, 12], long: 'u', short: 'l' }
const T4: Group = { idx: [7, 10, 11, 12, 13], ra: [6, 0], long: 'd', short: 'r' }
const GROUPS = [T1, T2, T3, T4]

/** All fourteen pieces where they sit in the square. */
function square(name: string, d: number, use = [...Array(14).keys()]) {
  const f = new Fig(STOMACHION, name, d)
  for (const i of use) f.place(i, { r: 0, f: 0, x: ORIGIN[i][0], y: ORIGIN[i][1], on: true })
  return f
}
/** The turn and mirror taking direction pair (a, b) to (c, d). */
function turnFor(a: Dir, b: Dir, c: Dir, d: Dir): [number, number] {
  for (let fl = 0; fl < 2; fl++) for (let k = 0; k < 4; k++) {
    const t = ([x, y]: Pt): Pt => { let p: Pt = [x, y]; for (let n = 0; n < k; n++) p = [-p[1], p[0]]; return fl ? [-p[0], p[1]] : p }
    const [p, q] = [t(V[a]), t(V[b])]
    if (p[0] === V[c][0] && p[1] === V[c][1] && q[0] === V[d][0] && q[1] === V[d][1]) return [k, fl]
  }
  throw new Error(`no turn for ${a}${b} to ${c}${d}`)
}
/** Puts big triangle g with its right angle at `at`, long leg running `long`, short leg `short`. */
function put(f: Fig, g: Group, at: Pt, long: Dir, short: Dir) {
  const [k, fl] = turnFor(g.long, g.short, long, short)
  f.move(g.idx, k, fl, g.ra, [at[0] - g.ra[0], at[1] - g.ra[1]])
  return f
}
/** A figure of the four big triangles, each given as [right angle, long leg, short leg]. */
function fig(name: string, d: number, ...ts: [Pt, Dir, Dir][]) {
  const f = square(name, d)
  ts.forEach(([at, l, s], n) => put(f, GROUPS[n], at, l, s))
  return f
}

const levels: Fig[] = [
  square('Left half', 1, [0, 1, 2, 3, 4, 5, 6]),
  square('Four to place', 1).fix(0, 2, 3, 4, 5, 7, 8, 10, 11, 13),
  square('Right half', 1, [7, 8, 9, 10, 11, 12, 13]),
  put(square('A tall triangle', 1, [0, 1, 2, 3, 4, 5, 6]), T2, [0, 0], 'd', 'l'),
  square('Seven to place', 2).fix(1, 3, 5, 8, 10, 12, 13),
  square('Archimedes’ square', 3),
  fig('Bench', 2, [[0, 0], 'r', 'd'], [[12, 6], 'l', 'u'], [[24, 6], 'l', 'u'], [[12, 0], 'r', 'd']),
  fig('Tower', 2, [[0, 0], 'd', 'r'], [[6, 12], 'u', 'l'], [[6, 24], 'u', 'l'], [[0, 12], 'd', 'r']),
  fig('Big triangle', 2, [[0, 0], 'd', 'r'], [[6, 12], 'u', 'l'], [[6, 0], 'd', 'r'], [[0, 12], 'd', 'r']),
  fig('Parallelogram', 2, [[6, 0], 'd', 'r'], [[6, 0], 'd', 'l'], [[12, 12], 'u', 'l'], [[12, 12], 'u', 'r']),
  fig('Trapezoid', 2, [[6, 0], 'd', 'r'], [[6, 12], 'u', 'l'], [[12, 12], 'u', 'l'], [[12, 12], 'u', 'r']),
  fig('Letter T', 2, [[0, 0], 'r', 'd'], [[12, 6], 'l', 'u'], [[3, 6], 'd', 'r'], [[9, 18], 'u', 'l']),
  fig('Letter L', 2, [[0, 0], 'd', 'r'], [[6, 12], 'u', 'l'], [[12, 18], 'l', 'u'], [[0, 12], 'r', 'd']),
  fig('Arrow', 2, [[6, 12], 'u', 'l'], [[6, 12], 'u', 'r'], [[3, 12], 'd', 'r'], [[9, 24], 'u', 'l']),
  fig('House', 2, [[6, 12], 'u', 'l'], [[6, 12], 'u', 'r'], [[0, 12], 'r', 'd'], [[12, 18], 'l', 'u']),
  fig('Steps', 2, [[0, 6], 'r', 'd'], [[12, 12], 'l', 'u'], [[6, 0], 'r', 'd'], [[18, 6], 'l', 'u']),
  fig('Twin peaks', 2, [[6, 12], 'u', 'l'], [[6, 12], 'u', 'r'], [[18, 12], 'u', 'l'], [[18, 12], 'u', 'r']),
  fig('Fir tree', 2, [[6, 12], 'u', 'l'], [[6, 12], 'u', 'r'], [[6, 24], 'u', 'l'], [[6, 24], 'u', 'r']),
  fig('Diamond', 2, [[6, 12], 'u', 'l'], [[6, 12], 'u', 'r'], [[6, 12], 'd', 'l'], [[6, 12], 'd', 'r']),
  fig('Hourglass', 3, [[6, 0], 'd', 'l'], [[6, 0], 'd', 'r'], [[6, 24], 'u', 'l'], [[6, 24], 'u', 'r']),
  fig('Bow tie', 3, [[0, 6], 'r', 'u'], [[0, 6], 'r', 'd'], [[24, 6], 'l', 'u'], [[24, 6], 'l', 'd']),
  fig('Lozenge', 3, [[12, 6], 'l', 'u'], [[12, 6], 'r', 'u'], [[12, 6], 'l', 'd'], [[12, 6], 'r', 'd']),
  fig('Ship', 3, [[12, 12], 'l', 'd'], [[12, 12], 'r', 'd'], [[12, 12], 'u', 'l'], [[12, 12], 'u', 'r']),
  fig('Pagoda', 3, [[12, 6], 'l', 'u'], [[12, 6], 'r', 'u'], [[12, 12], 'l', 'u'], [[12, 12], 'r', 'u']),
  fig('Fish', 3, [[12, 6], 'l', 'u'], [[12, 6], 'l', 'd'], [[12, 6], 'u', 'r'], [[12, 6], 'd', 'r']),
  fig('Bird', 3, [[12, 6], 'l', 'u'], [[12, 6], 'r', 'u'], [[12, 6], 'd', 'l'], [[12, 6], 'd', 'r']),
  fig('Pinwheel', 3, [[12, 12], 'r', 'u'], [[12, 12], 'd', 'r'], [[12, 12], 'l', 'd'], [[12, 12], 'u', 'l']),
]

const mirrors = mirrorsOf(levels.filter((f) => f.ps.every(Boolean) && !f.fixed.length))
const out = process.argv[2]
if (out) sheet([...levels, ...mirrors], out)
let bad = 0
for (const f of [...levels, ...mirrors]) { const p = f.problems(); if (p.length) { bad++; console.log(f.name, p.join(', ')) } }
if (bad) process.exit(1)
writeFileSync(new URL('../src/games/stomachion/levels.ts', import.meta.url), `// Made by scripts/gen-stomachion.ts: each figure's name, difficulty (1-3) and the arrangement of the
// pieces that makes it ("turns flip x y" per piece; "-" a piece not used, "*" one fixed in place).
// Checked by stomachion.test.ts. Do not edit by hand.
export const LEVELS: [string, number, string][] = [
${levels.map(row).join(',\n')},
]
/** Extra figures for the daily puzzle: the full figures' mirror images. */
export const MIRRORS: [string, number, string][] = [
${mirrors.map(row).join(',\n')},
]
`)
console.log(levels.length, 'levels,', mirrors.length, 'mirrors')
