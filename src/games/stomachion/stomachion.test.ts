import { describe, expect, it } from 'vitest'
import { area, check } from '../dissect/geom'
import { checkDaily, checkLevel, hintsSolve } from '../dissect/levels.testkit'
import { SQUARE, STOMACHION } from './pieces'
import { dailyLevel, levels, pool } from './daily'

describe('Stomachion', () => {
  it('has fourteen pieces on whole-number points that exactly tile the 12×12 square (area 144)', () => {
    expect(SQUARE).toHaveLength(14)
    for (const p of SQUARE) for (const [x, y] of p) { expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true); expect(x >= 0 && x <= 12 && y >= 0 && y <= 12).toBe(true) }
    expect(SQUARE.reduce((a, p) => a + area(p), 0)).toBe(144)
    expect(SQUARE.map(area).sort((a, b) => a - b)).toEqual([3, 3, 6, 6, 6, 6, 9, 12, 12, 12, 12, 12, 21, 24])
    const c = check([[[0, 0], [12, 0], [12, 12], [0, 12]]], SQUARE, true, 480)
    expect(c.solved).toBe(true)
    expect(c.xor).toBeLessThan(0.002)
    expect(c.overlap).toBeLessThan(0.002)
  })
  it('stores the pieces so that turning keeps every corner on a whole-number point', () => {
    for (const k of STOMACHION.kinds) for (const [x, y] of k.poly) expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true)
  })
  it('has the square from a scattered start, 20 or more figures of all fourteen pieces, and easier ones first', () => {
    const full = levels.filter((l) => l.sol.every(Boolean) && !l.fixed.length)
    expect(full.length).toBeGreaterThanOrEqual(21)
    expect(levels.some((l) => l.name === 'Archimedes’ square' && l.sol.every(Boolean) && !l.fixed.length)).toBe(true)
    expect(levels[0].d).toBe(1)
    expect(levels.slice(0, 4).some((l) => l.fixed.length)).toBe(true)
    expect(levels.slice(0, 4).some((l) => l.sol.some((q) => !q))).toBe(true)
    for (let i = 1; i < levels.length; i++) expect(levels[i].d).toBeGreaterThanOrEqual(levels[i - 1].d - 1)
    for (const l of [...levels, ...pool]) {
      const a = checkLevel(STOMACHION, l, 14)
      if (l.sol.every(Boolean)) expect(a, l.name).toBe(144)
    }
  })
  it('solves every level by taking hint after hint', () => {
    for (const l of levels) hintsSolve(STOMACHION, l)
  })
  it('gives the same daily figure all day, harder at the weekend', () => {
    checkDaily(dailyLevel)
  })
})
