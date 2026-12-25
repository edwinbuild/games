import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../shell/daily'
import { blocked, codeOf, DAILY_BANDS, dailyBox, explore, fewest, hintFrom, isOpen, LID, movesAt, parseBox, slide, solveBox, type Box } from './box'
import { LEVELS } from './levels'

const boxes = LEVELS.map((c) => parseBox(c))
const key = (pos: number[]) => pos.join('')

/** Fewest moves by a plain breadth-first search over positions (to check the solver). */
function bfs(b: Box): number {
  const seen = new Map([[key(b.start), 0]])
  const queue = [b.start]
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i], d = seen.get(key(s))!
    if (isOpen(b, s)) return d
    for (let p = 0; p < 7; p++) for (const dir of [1, -1]) {
      if (blocked(b, s, p, dir)) continue
      const t = slide(s, p, dir)
      if (!seen.has(key(t))) { seen.set(key(t), d + 1); queue.push(t) }
    }
  }
  return -1
}

describe('Secret Box rules', () => {
  // A 2-step box: the right end slides up one step, and then the lid can slide off.
  const two: Box = { max: [1, 0, 0, 0, 0, 0, 1], start: [0, 0, 0, 0, 0, 0, 0], locks: [{ p: LID, a: 0, q: 6, mask: 0b10 }] }
  it('lets a panel slide only within its travel, and only while its locks are met', () => {
    expect(blocked(two, two.start, LID, 1)).toBe('locked')
    expect(blocked(two, two.start, 6, -1)).toBe('end')
    expect(blocked(two, two.start, 1, 1)).toBe('end') // a fixed panel
    expect(blocked(two, two.start, 6, 1)).toBeNull()
    const up = slide(two.start, 6, 1)
    expect(blocked(two, up, LID, 1)).toBeNull()
    expect(isOpen(two, slide(up, LID, 1))).toBe(true)
    expect(fewest(two)).toBe(2)
  })
  it('makes a lock work both ways: a step back needs the same panels in place', () => {
    const b: Box = { max: [1, 2, 0, 0, 0, 0, 1], start: [0, 0, 0, 0, 0, 0, 0], locks: [{ p: 1, a: 0, q: 6, mask: 0b10 }, { p: LID, a: 0, q: 1, mask: 0b100 }] }
    let s = slide(b.start, 6, 1)
    s = slide(s, 1, 1)
    expect(blocked(b, slide(s, 6, -1), 1, -1)).toBe('locked')
    expect(blocked(b, s, 1, -1)).toBeNull()
  })
  it('reads and writes box codes', () => {
    for (const c of LEVELS) expect(codeOf(parseBox(c))).toBe(c)
    expect(codeOf(two)).toBe('100000000000100062')
  })
})

describe('Secret Box levels', () => {
  it('has 25+ boxes with rising fewest moves, each the true fewest by a plain search', () => {
    expect(boxes.length).toBeGreaterThanOrEqual(25)
    const pars = boxes.map((b) => fewest(b))
    for (let i = 1; i < pars.length; i++) expect(pars[i]).toBeGreaterThan(pars[i - 1])
    expect(pars.slice(0, 1)).toEqual([2])
    for (const n of [4, 7, 10, 12, 14, 18, 21, 27]) expect(pars).toContain(n)
    for (const b of boxes) expect(fewest(b), codeOf(b)).toBe(bfs(b))
  }, 60000)
  it('has false trails past the first boxes: more than one first move, and positions off the way', () => {
    for (const b of boxes.slice(3)) {
      expect(movesAt(b, b.start).length, codeOf(b)).toBeGreaterThanOrEqual(2)
      expect(explore(b).reached).toBeGreaterThanOrEqual(fewest(b) + 4)
    }
  })
  it('keeps the lid shut until its locks are met', () => {
    for (const b of boxes) expect(b.locks.some((l) => l.p === LID)).toBe(true)
  })
})

describe('Secret Box hints', () => {
  it('gives a move on a shortest way from any position it can reach', () => {
    for (const b of boxes.slice(0, 18)) {
      const { toOpen } = explore(b)
      // From the start, and from a few positions off the way (after wandering at random).
      const r = seededRandom(codeOf(b))
      let s = b.start
      for (let trial = 0; trial < 4; trial++) {
        const d = toOpen(s)
        if (d > 0) {
          const m = hintFrom(b, s)!
          expect(blocked(b, s, m.p, m.dir)).toBeNull()
          expect(toOpen(slide(s, m.p, m.dir))).toBe(d - 1)
        }
        for (let w = 0; w < 5; w++) { const ms = movesAt(b, s).filter((m) => !(m.p === LID && s[LID] + m.dir === b.max[LID])); if (ms.length) { const m = ms[Math.floor(r() * ms.length)]; s = slide(s, m.p, m.dir) } }
      }
    }
  })
  it('follows the hints from the start to an open box in exactly the fewest moves', () => {
    for (const b of boxes) {
      const way = solveBox(b)
      let s = b.start
      for (const m of way) { expect(blocked(b, s, m.p, m.dir)).toBeNull(); s = slide(s, m.p, m.dir) }
      expect(isOpen(b, s)).toBe(true)
      expect(way.length).toBe(fewest(b))
    }
  })
})

describe('Secret Box daily', () => {
  const day = (d: number) => dailyBox(seededRandom(`secret-box:2027-01-${String(d).padStart(2, '0')}`), (new Date(2027, 0, d).getDay() + 6) % 7)
  it('is the same box for everyone on a day', () => {
    expect(codeOf(day(6))).toBe(codeOf(day(6)))
    expect(codeOf(day(6))).not.toBe(codeOf(day(13)))
  })
  it('has its fewest moves in the day’s band, longer at the weekend, and is quick to make', () => {
    for (let d = 4; d <= 17; d++) { // 2027-01-04 is a Monday
      const t0 = Date.now()
      const b = day(d)
      expect(Date.now() - t0).toBeLessThan(3000)
      const w = (new Date(2027, 0, d).getDay() + 6) % 7
      const f = fewest(b)
      expect(f).toBe(bfs(b))
      expect(f).toBeGreaterThanOrEqual(DAILY_BANDS[w][0])
      expect(f).toBeLessThanOrEqual(DAILY_BANDS[w][1])
    }
    expect(fewest(day(10))).toBeGreaterThan(fewest(day(4))) // Sunday over Monday
    expect(DAILY_BANDS[6][0]).toBeGreaterThan(DAILY_BANDS[0][1])
  }, 60000)
})
