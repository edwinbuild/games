import { describe, expect, it } from 'vitest'
import { apply, dailyLevel, hintFrom, isDone, LEVELS, movesFrom, solve, startOf, type Level } from './jugs'

const two: Level = { c: [3, 5], goal: 4 }

describe('Water Jugs rules', () => {
  it('fills from the tap, empties down the drain, and pours until empty or full', () => {
    expect(apply(two, [0, 0], [-1, 1])).toEqual([0, 5])
    expect(apply(two, [0, 5], [1, 0])).toEqual([3, 2]) // the 3 fills up, 2 stay behind
    expect(apply(two, [3, 2], [0, -1])).toEqual([0, 2])
    expect(apply(two, [0, 2], [1, 0])).toEqual([2, 0]) // the 5 empties into the 3
  })
  it('refuses moves that would do nothing', () => {
    expect(apply(two, [3, 0], [-1, 0])).toBeNull() // already full
    expect(apply(two, [0, 0], [0, -1])).toBeNull() // already empty
    expect(apply(two, [0, 4], [0, 1])).toBeNull() // pouring from an empty jug
    expect(apply(two, [3, 5], [0, 1])).toBeNull() // into a full one
  })
  it('has no tap or drain in a share', () => {
    const l = LEVELS.find((x) => x.name === 'Tartaglia’s share')!
    expect(apply(l, [8, 0, 0], [-1, 1])).toBeNull()
    expect(apply(l, [8, 0, 0], [0, -1])).toBeNull()
    expect(movesFrom(l, [8, 0, 0]).every(([a, b]) => a >= 0 && b >= 0)).toBe(true)
  })
  it('knows the goal: any jug, a named jug, or every jug', () => {
    expect(isDone(two, [0, 4])).toBe(true)
    expect(isDone({ c: [3, 5], goal: 1, jug: 1 }, [1, 0])).toBe(false)
    expect(isDone({ c: [8, 5, 3], to: [4, 4, 0] }, [4, 4, 0])).toBe(true)
  })
  it('keeps the water: a pour never changes the total', () => {
    const l = LEVELS.at(-1)!
    let a = startOf(l)
    for (const m of solve(l)!.path) { const b = apply(l, a, m)!; expect(b.reduce((x, y) => x + y)).toBe(15); a = b }
  })
})

describe('Water Jugs levels and solver', () => {
  it('knows the classics: 3 and 5 make 4 in six moves, Tartaglia’s share takes seven', () => {
    expect(solve(two)?.moves).toBe(6)
    expect(solve({ c: [8, 5, 3], s: [8, 0, 0], to: [4, 4, 0] })?.moves).toBe(7)
  })
  it('has 25+ levels, from two jugs to four, each with its true fewest moves, getting longer', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(25)
    for (const [i, l] of LEVELS.entries()) expect(solve(l)?.moves, `level ${i + 1}`).toBe(l.par)
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].par!, `level ${i + 1}`).toBeGreaterThanOrEqual(LEVELS[i - 1].par! - 1)
    expect(LEVELS.some((l) => l.c.length === 3)).toBe(true)
    expect(LEVELS.filter((l) => l.c.length === 4).length).toBeGreaterThanOrEqual(3)
    const keys = LEVELS.map((l) => JSON.stringify([l.c, l.goal, l.jug, l.to]))
    expect(new Set(keys).size).toBe(keys.length)
  })
  it('gives a hint that is a move on a shortest way, from the start and from midway', () => {
    for (const l of LEVELS) {
      let a = startOf(l)
      for (let n = l.par!; n > 0; n--) {
        const b = apply(l, a, hintFrom(l, a)!)!
        expect(solve(l, b)?.moves).toBe(n - 1)
        a = b
      }
      expect(isDone(l, a)).toBe(true)
      expect(hintFrom(l, a)).toBeNull()
    }
    // After a wasted move (fill the 3 first), the hint still finds the shortest way from there.
    const a = apply(two, [0, 0], [-1, 0])!
    const d = solve(two, a)!.moves
    expect(solve(two, apply(two, a, hintFrom(two, a)!)!)?.moves).toBe(d - 1)
  })
})

describe('Water Jugs daily', () => {
  it('is the same all day, never trivial, and longer at the weekend', () => {
    expect(dailyLevel('2027-01-04', 0)).toEqual(dailyLevel('2027-01-04', 0))
    const avg = (w: number) => {
      let sum = 0
      for (let d = 1; d <= 28; d++) {
        const l = dailyLevel(`2027-02-${String(d).padStart(2, '0')}`, w)
        expect(solve(l)?.moves).toBe(l.par)
        expect(l.par!).toBeGreaterThanOrEqual(4)
        sum += l.par!
      }
      return sum / 28
    }
    const a = [0, 1, 2, 3, 4, 5, 6].map(avg)
    for (let w = 1; w < 7; w++) expect(a[w], `weekday ${w}`).toBeGreaterThan(a[w - 1])
  })
})
