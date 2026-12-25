import { describe, expect, it } from 'vitest'
import { area, check } from '../dissect/geom'
import { checkDaily, checkLevel, hintsSolve } from '../dissect/levels.testkit'
import { FOUR, T_SHAPE } from './pieces'
import { dailyLevel, levels, pool } from './daily'

describe('Four Pieces', () => {
  it('cuts a T (bar 6×2 on a 2×6 stem) into a triangle, two trapezoids and a notched pentagon', () => {
    expect(T_SHAPE.map((p) => p.length)).toEqual([3, 4, 5, 4])
    expect(T_SHAPE.reduce((a, p) => a + area(p), 0)).toBe(24)
    const T: [number, number][] = [[0, 0], [6, 0], [6, 2], [4, 2], [4, 8], [2, 8], [2, 2], [0, 2]]
    expect(check([T], T_SHAPE, true).solved).toBe(true)
    // The pentagon has a reflex corner (the notch).
    const p = T_SHAPE[2]
    const turns = p.map((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) })
    expect(new Set(turns).size).toBe(2)
  })
  it('starts with the T, then 20 or more other shapes, each made of all four pieces', () => {
    expect(levels[0].name).toBe('The T')
    expect(levels.length).toBeGreaterThanOrEqual(21)
    expect(new Set(levels.map((l) => l.name)).size).toBe(levels.length)
    for (const l of [...levels, ...pool]) {
      expect(l.sol.every(Boolean), l.name).toBe(true)
      expect(checkLevel(FOUR, l, 4)).toBe(24)
    }
  })
  it('solves every level by taking hint after hint', () => {
    for (const l of levels) hintsSolve(FOUR, l)
  })
  it('gives the same daily shape all day, harder at the weekend', () => {
    checkDaily(dailyLevel)
  })
})
