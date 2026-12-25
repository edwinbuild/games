import { describe, expect, it } from 'vitest'
import { anchor, area, cellsAt, coverage, dailyLevel, fits, flip, hintFor, LETTERS, orientations, parseBox, shape, solve, turn, type Box, type Placement } from './pento'
import { LEVELS } from './levels'

const key = (cs: [number, number][]) => cs.map((c) => c.join(',')).sort().join(' ')
/** A packing is right when every open square is covered exactly once, by each piece once. */
function check(b: Box, letters: string, s: Placement[]) {
  expect(s.map((p) => p.l).sort().join('')).toBe([...letters].sort().join(''))
  const seen = new Map<number, number>()
  for (const p of s) {
    expect(fits(b, p)).toBe(true)
    for (const [x, y] of cellsAt(p)) seen.set(y * b.w + x, (seen.get(y * b.w + x) ?? 0) + 1)
  }
  expect(seen.size).toBe(area(b))
  expect([...seen.values()].every((n) => n === 1)).toBe(true)
}

describe('Pentomino Box', () => {
  it('has the twelve pentominoes, all different, with 63 ways to lie between them', () => {
    expect(LETTERS).toHaveLength(12)
    const all = new Set<string>()
    for (const l of LETTERS) {
      expect(shape(l, 0)).toHaveLength(5)
      for (const o of orientations(l)) all.add(key(shape(l, o)))
    }
    expect(all.size).toBe(63)
    expect(orientations('X')).toHaveLength(1)
    expect(orientations('I')).toHaveLength(2)
  })
  it('turns a quarter clockwise and flips left to right as seen', () => {
    for (const l of LETTERS) for (let o = 0; o < 8; o++) {
      const cs = shape(l, o)
      const w = Math.max(...cs.map((c) => c[0])), h = Math.max(...cs.map((c) => c[1]))
      expect(key(shape(l, turn(o)))).toBe(key(cs.map(([x, y]) => [h - y, x])))
      expect(key(shape(l, flip(o)))).toBe(key(cs.map(([x, y]) => [w - x, y])))
      expect(cs).toContainEqual(anchor(cs))
    }
    expect(turn(turn(turn(turn(5))))).toBe(5)
    expect(flip(flip(6))).toBe(6)
  })
  it('only fits a piece on open squares inside the box', () => {
    const b = parseBox('##.../...../.....')
    expect(fits(b, { l: 'I', o: 0, x: 0, y: 1 })).toBe(true)
    expect(fits(b, { l: 'I', o: 0, x: 0, y: 0 })).toBe(false)
    expect(fits(b, { l: 'I', o: 1, x: 0, y: 0 })).toBe(false)
    const taken = coverage(b, [{ l: 'I', o: 0, x: 0, y: 1 }])
    expect(fits(b, { l: 'I', o: 0, x: 0, y: 1 }, taken)).toBe(false)
  })
  it('can pack every level, from a few pieces to the classic boxes with all twelve', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(30)
    for (const [box, pieces] of LEVELS) {
      const b = parseBox(box)
      expect(area(b), box).toBe(pieces.length * 5)
      const s = solve(b, pieces)
      expect(s, box).toBeTruthy()
      check(b, pieces, s!)
    }
    for (const name of ['The 6×10 box', 'The 5×12 box', 'The 4×15 box', 'The 3×20 box', '8×8 with a hole in the middle']) expect(LEVELS.some((l) => l[2] === name)).toBe(true)
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i][1].length).toBeGreaterThanOrEqual(LEVELS[i - 1][1].length)
  }, 60000)
  it('finds both ways to fill the 3×20 box (eight counting turned and mirrored copies)', () => {
    const counted = { n: 0 }
    solve(parseBox('3x20'), LETTERS, [], { counted })
    expect(counted.n).toBe(8)
  })
  it('hints a piece that keeps the box finishable, and says which piece to take out when it isn\u2019t', () => {
    for (const [box, pieces] of LEVELS.slice(0, 26)) {
      const b = parseBox(box)
      let placed: Placement[] = []
      for (let k = 0; k < pieces.length; k++) {
        const h = hintFor(b, pieces, placed)!
        expect('place' in h).toBe(true)
        if (!('place' in h)) break
        expect(placed.some((p) => p.l === h.place.l)).toBe(false)
        expect(fits(b, h.place, coverage(b, placed).map(Boolean))).toBe(true)
        placed = [...placed, h.place]
        expect(solve(b, pieces, placed), box).toBeTruthy()
      }
      check(b, pieces, placed)
    }
    // An X in the corner of the 6×10 can never be finished: the hint names it.
    const b = parseBox('6x10')
    const bad: Placement[] = [{ l: 'I', o: 0, x: 0, y: 0 }, { l: 'X', o: 0, x: 0, y: 1 }]
    expect(solve(b, LETTERS, bad)).toBeNull()
    expect(hintFor(b, LETTERS, bad)).toEqual({ remove: 'X' })
  }, 60000)
  it('makes the same daily box for the same date, with more pieces at the weekend, always packable', () => {
    expect(dailyLevel('2027-01-04', 0)).toEqual(dailyLevel('2027-01-04', 0))
    expect(dailyLevel('2027-01-04', 0)).not.toEqual(dailyLevel('2027-01-11', 0))
    for (let k = 1; k <= 10; k++) {
      const seed = `2027-06-${String(k).padStart(2, '0')}`
      const days = [0, 3, 6].map((wd) => dailyLevel(seed, wd))
      for (const d of days) {
        const b = parseBox(d.box)
        expect(area(b)).toBe(d.pieces.length * 5)
        check(b, d.pieces, solve(b, d.pieces)!)
      }
      expect(days[0].pieces.length).toBe(5)
      expect(days[2].pieces.length).toBe(10)
      expect(days[1].pieces.length).toBeGreaterThan(days[0].pieces.length)
    }
  }, 60000)
})
