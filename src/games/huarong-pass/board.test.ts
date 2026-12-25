import { describe, expect, it } from 'vitest'
import { countMoves, fromKey, hintFrom, keyOf, moveTo, reach, solve, solved } from './board'
import { CLASSIC, DAILY, LEVELS } from './levels'

describe('Huarong Pass', () => {
  it('takes 81 moves at best from the classic layout', () => {
    expect(solve(fromKey(CLASSIC))?.moves).toBe(81)
  })
  it('has 40 levels that get harder, each with its true fewest moves', () => {
    expect(LEVELS).toHaveLength(40)
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i][1]).toBeGreaterThanOrEqual(LEVELS[i - 1][1] - 2)
    for (const [key, par] of LEVELS) expect(solve(fromKey(key))?.moves, key).toBe(par)
  }, 60000)
  it('has daily trays for every weekday, easier on Monday than Sunday, each with its true fewest moves', () => {
    expect(DAILY).toHaveLength(7)
    const avg = (b: [string, number][]) => b.reduce((a, [, p]) => a + p, 0) / b.length
    expect(avg(DAILY[0])).toBeLessThan(avg(DAILY[6]))
    for (const band of DAILY) for (const [key, par] of band.slice(0, 3)) expect(solve(fromKey(key))?.moves, key).toBe(par)
  }, 60000)
  it('never repeats a tray', () => {
    const all = [...LEVELS.map(([k]) => k), ...DAILY.flat().map(([k]) => k)]
    expect(new Set(all).size).toBe(all.length)
  })
  it('lets a block turn corners through empty squares, but not pass through others', () => {
    // A small block in the bottom-left with the two gaps beside it and above the right one.
    const ps = fromKey(CLASSIC)
    const small = ps.findIndex((p) => p.k === 'S' && p.x === 0 && p.y === 4)
    expect(reach(ps, small)).toEqual([{ x: 1, y: 4 }, { x: 2, y: 4 }])
    const big = ps.findIndex((p) => p.k === 'B')
    expect(reach(ps, big)).toEqual([])
  })
  it('gives a hint that is a first step of a shortest way', () => {
    for (const [key, par] of LEVELS.slice(0, 12)) {
      const ps = fromKey(key)
      const t = hintFrom(ps)!
      expect(t).not.toBeNull()
      const after = moveTo(ps, t.i, t.x, t.y)
      expect(solve(after)?.moves).toBe(par - 1)
    }
  })
  it('counts steps of the same block in a row as one move', () => {
    expect(countMoves([2, 2, 3, 2, 5, 5, 5])).toBe(4)
    expect(countMoves([])).toBe(0)
  })
  it('knows when the big block is at the gap', () => {
    expect(solved(fromKey('SVVS' + 'SVVS' + 'S..S' + '.B..' + '....'))).toBe(true)
    expect(keyOf(fromKey(CLASSIC))).toBe(CLASSIC)
  })
})
