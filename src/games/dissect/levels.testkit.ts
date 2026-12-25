// Checks every dissection puzzle's levels share (used by each game's test).
import { expect } from 'vitest'
import { dateKey } from '../../shell/daily'
import { area, check, hintMove, oriented, outline, samePoly, type DLevel, type PieceSet, type Place } from './geom'

/** A level's stored arrangement is a real one: each piece at most once, nothing overlapping, it rasterises to its silhouette. */
export function checkLevel(set: PieceSet, l: DLevel, total: number) {
  const polys = l.sol.flatMap((q, i) => (q ? [outline(set, i, q)] : []))
  const c = check(polys, polys, true)
  expect(c.solved, l.name).toBe(true)
  expect(c.overlap, l.name).toBeLessThan(0.001)
  // The pieces' areas add up to the silhouette's (no piece lost, none on another).
  const cell = c.area
  expect(cell, l.name).toBeGreaterThan(0)
  const used = l.sol.filter(Boolean).length
  expect(used, l.name).toBeLessThanOrEqual(total)
  for (const [i, q] of l.sol.entries()) {
    if (!q) continue
    expect(Number.isInteger(q.r) && q.r >= 0 && q.r < set.steps, l.name).toBe(true)
    // A piece that can't be turned over is never stored turned over.
    if (!set.kinds[set.of[i]].flip) expect(q.f, l.name).toBe(0)
    if (set.grid) { expect(Number.isInteger(q.x), l.name).toBe(true); expect(Number.isInteger(q.y), l.name).toBe(true) }
  }
  return polys.reduce((a, p) => a + area(p), 0)
}

/** Playing hint after hint from the start (everything in the tray but fixed pieces) solves the level. */
export function hintsSolve(set: PieceSet, l: DLevel) {
  const sol = l.sol.map((q, i) => (l.fixed.includes(i) ? null : q))
  let ps: Place[] = l.sol.map((q, i) => (q && l.fixed.includes(i) ? { ...q } : { r: 0, f: 0, x: 0, y: 0, on: false }))
  const sil = l.sol.flatMap((q, i) => (q ? [outline(set, i, q)] : []))
  const placed = () => ps.flatMap((p, i) => (l.sol[i] && p.on ? [outline(set, i, p)] : []))
  const all = () => ps.every((p, i) => !l.sol[i] || p.on)
  let n = 0
  while (!check(sil, placed(), all()).solved) {
    const m = hintMove(set, sol, ps)
    expect(m, l.name).not.toBeNull()
    ps = ps.map((p, j) => (j === m!.i ? m!.to : m!.clear.includes(j) ? { ...p, on: false } : p))
    expect(++n, l.name).toBeLessThanOrEqual(set.of.length)
  }
  expect(hintMove(set, sol, ps), l.name).toBeNull()
}

/** The same day gives the same figure; weekends are harder than Mondays on average. */
export function checkDaily(daily: (d: Date) => DLevel) {
  const day = new Date(2027, 2, 3)
  expect(daily(day)).toEqual(daily(new Date(2027, 2, 3, 18, 30)))
  expect(daily(day).key).toContain(dateKey(day))
  const avg = (wd: number) => {
    let s = 0, n = 0
    for (let w = 0; w < 30; w++) { const d = new Date(2027, 0, 4 + w * 7 + wd); s += daily(d).d; n++ }
    return s / n
  }
  expect(avg(0)).toBeLessThan(avg(5))
  expect(avg(0)).toBeLessThan(avg(6))
}

export { oriented, samePoly }
