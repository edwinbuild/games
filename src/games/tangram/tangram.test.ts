import { describe, expect, it } from 'vitest'
import { area, check, outline } from '../dissect/geom'
import { checkDaily, checkLevel, hintsSolve } from '../dissect/levels.testkit'
import { TANGRAM } from './pieces'
import { dailyLevel, levels, pool } from './daily'

describe('Tangram', () => {
  it('has seven pieces of total area 16 that make the 4×4 square they are cut from (level 1)', () => {
    const l = levels[0]
    expect(l.name).toBe('Square')
    const polys = l.sol.map((q, i) => outline(TANGRAM, i, q!))
    expect(polys.reduce((a, p) => a + area(p), 0)).toBeCloseTo(16, 6)
    expect(check([[[0, 0], [4, 0], [4, 4], [0, 4]]], polys, true).solved).toBe(true)
    expect(TANGRAM.kinds.map((k) => +area(k.poly).toFixed(6))).toEqual([4, 2, 1, 2, 2])
  })
  it('has 30 or more levels, easy shapes first, each made of all seven pieces with nothing overlapping', () => {
    expect(levels.length).toBeGreaterThanOrEqual(30)
    expect(new Set(levels.map((l) => l.name)).size).toBe(levels.length)
    for (let i = 1; i < levels.length; i++) expect(levels[i].d).toBeGreaterThanOrEqual(levels[i - 1].d)
    for (const l of [...levels, ...pool]) {
      expect(l.sol.every(Boolean), l.name).toBe(true)
      expect(checkLevel(TANGRAM, l, 7)).toBeCloseTo(16, 2)
    }
  })
  it('has the monks paradox: two figures from the same seven pieces, one with a foot', () => {
    const names = levels.map((l) => l.name)
    expect(names.indexOf('Monk with a foot')).toBe(names.indexOf('Monk') + 1)
  })
  it('solves every level by taking hint after hint', () => {
    for (const l of levels) hintsSolve(TANGRAM, l)
  })
  it('draws the daily figure from a larger pool, the same all day, harder at the weekend', () => {
    expect(pool.length).toBeGreaterThan(levels.length)
    checkDaily(dailyLevel)
  })
})
