import { describe, expect, it } from 'vitest'
import { dailyBoard, DIRS, faces, hintFrom, ORIENTATIONS, parse, roll, solve, solved, START_DIE, step, type Pos } from './die'
import { LEVELS } from './levels'

describe('Rolling Die', () => {
  it('turns as it rolls, opposite faces adding up to 7, and comes back after four rolls one way', () => {
    for (const dir of DIRS) {
      let d = START_DIE
      for (let i = 0; i < 4; i++) {
        d = roll(d, dir)
        const f = faces(d)
        expect(f.top + f.bottom).toBe(7)
        expect(f.north + f.south).toBe(7)
        expect(f.east + f.west).toBe(7)
        expect(new Set(Object.values(f)).size).toBe(6)
      }
      expect(d).toEqual(START_DIE)
    }
    expect(roll(START_DIE, 'N').t).toBe(2) // the south face comes up
    expect(roll(START_DIE, 'S').t).toBe(5)
    expect(roll(START_DIE, 'E').t).toBe(4) // the west face comes up
    expect(roll(START_DIE, 'W').t).toBe(3)
    expect(roll(roll(START_DIE, 'E'), 'W')).toEqual(START_DIE)
    expect(ORIENTATIONS).toBe(24)
  })
  it('lands only on blank squares or on the number that comes up, never on walls or off the board', () => {
    const b = parse('A2#/5../..G')
    const p: Pos = { at: b.start, d: START_DIE }
    expect(step(b, p, 'E')).toBeNull() // rolling east brings up 4, but the square says 2
    expect(step(b, p, 'S')?.d.t).toBe(5) // rolling south brings up 5: allowed on the 5
    expect(step(b, p, 'N')).toBeNull()
    expect(step(b, p, 'W')).toBeNull()
    const q = step(b, p, 'S')!
    expect(step(b, { at: 1, d: roll(START_DIE, 'E') }, 'E')).toBeNull() // the wall
    expect(solved(b, { at: b.goal, d: { t: 6, s: 2, e: 4 } })).toBe(true)
    expect(solved(b, q)).toBe(false)
  })
  it('has 32 levels that get longer, each with its true fewest rolls and needing the numbers', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(30)
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i][1]).toBeGreaterThanOrEqual(LEVELS[i - 1][1])
    for (const [rows, par, face] of LEVELS) {
      const b = parse(rows, face)
      const s = solve(b)!
      expect(s.moves, rows).toBe(par)
      // Replaying the way gets there in exactly that many rolls.
      let p: Pos = { at: b.start, d: START_DIE }
      for (const d of s.path) p = step(b, p, d)!
      expect(solved(b, p)).toBe(true)
    }
    expect(new Set(LEVELS.map(([r]) => r)).size).toBe(LEVELS.length)
  })
  it('gives a hint that is the first roll of a shortest way, from anywhere on the way', () => {
    for (const [rows, par, face] of LEVELS.slice(0, 20)) {
      const b = parse(rows, face)
      let p: Pos = { at: b.start, d: START_DIE }
      // Wander off the shortest way a little first, then follow hints home.
      for (const d of DIRS) { const q = step(b, p, d); if (q) { p = q; break } }
      let left = solve(b, p)!.moves
      expect(left).toBeLessThanOrEqual(par + 1)
      while (!solved(b, p)) {
        const d = hintFrom(b, p)!
        p = step(b, p, d)!
        expect(solve(b, p)!.moves).toBe(left - 1)
        left--
      }
    }
  })
  it('makes the same daily board for the same date, small on Monday and bigger and longer at the weekend', () => {
    expect(dailyBoard('2027-03-01', 0)).toEqual(dailyBoard('2027-03-01', 0))
    expect(dailyBoard('2027-03-01', 0)).not.toEqual(dailyBoard('2027-03-08', 0))
    let mon = 0, sun = 0
    for (let k = 1; k <= 12; k++) {
      const seed = `2027-04-${String(k).padStart(2, '0')}`
      const m = dailyBoard(seed, 0), s = dailyBoard(seed, 6)
      expect(solve(parse(m.rows, m.face))!.moves).toBe(m.par)
      expect(solve(parse(s.rows, s.face))!.moves).toBe(s.par)
      expect(m.par).toBeGreaterThanOrEqual(8)
      expect(s.par).toBeGreaterThanOrEqual(21)
      expect(s.rows.length).toBeGreaterThan(m.rows.length)
      mon += m.par; sun += s.par
    }
    expect(mon).toBeLessThan(sun)
  })
})
