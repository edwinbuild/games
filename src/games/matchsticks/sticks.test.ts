import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../shell/daily'
import { apply, codeOf, dailyLevel, goalText, hintFrom, isSolved, isTrue, layoutOf, parseLevel, readEq, solutions, solveSteps, squaresIn, used, type Level } from './sticks'
import { LEVELS, NAMES } from './levels'

const levels = LEVELS.map((c) => parseLevel(c, NAMES[c]))
const ons = (s: string) => [...s].filter((c) => c === '1').length

/** Every position k matches can reach from the start, tried one by one (to check the squares solver). */
function bruteForce(l: Level): string[] {
  const lay = layoutOf(l)
  const free = lay.slots.map((sl, i) => (sl.fixed ? -1 : i)).filter((i) => i >= 0)
  const out = new Set<string>()
  const go = (s: string, left: number) => {
    if (isSolved(l, s)) out.add(s)
    if (!left) return
    for (const a of free) if (s[a] === '1') {
      if (l.kind === 'rm') { go(apply(s, { from: a, to: -1 }), left - 1); continue }
      for (const b of free) if (s[b] === '0' && b !== a) go(apply(s, { from: a, to: b }), left - 1)
    }
  }
  go(l.start, l.k)
  return [...out].sort()
}

describe('Matchsticks rules', () => {
  it('counts squares of every size, and loose matches', () => {
    const window = parseLevel('q3:3x2:3:rdrg') // twelve matches: four small squares and the big one round them
    expect(ons(window.start)).toBe(12)
    expect(squaresIn(layoutOf(window), window.start)).toEqual({ count: 5, loose: 0 })
    const grid = parseLevel('r8:3x3:2:vvvvu') // twenty-four matches: 9 + 4 + 1 squares
    expect(ons(grid.start)).toBe(24)
    expect(squaresIn(layoutOf(grid), grid.start).count).toBe(14)
    const one = window.start.replace('1', '0') // take one match off the top: two squares broken, one loose end
    expect(squaresIn(layoutOf(window), one)).toEqual({ count: 3, loose: 1 })
  })
  it('reads seven-segment sums and checks them', () => {
    const l = parseLevel('e1:6+4=4')
    expect(readEq('6+4=4', l.start)).toBe('6+4=4')
    expect(isTrue('6+4=4')).toBe(false)
    expect(isTrue('0+4=4')).toBe(true)
    expect(isTrue('12-5=7')).toBe(true)
    expect(isTrue('05+2=7')).toBe(false) // no leading zeros
    expect(isTrue('6?4=4')).toBe(false)
    // Moving the middle match of the 6 to the top right makes it a 0 (one match moved): true.
    const six = 0, fixed = apply(l.start, { from: six + 6, to: six + 1 })
    expect(readEq('6+4=4', fixed)).toBe('0+4=4')
    expect(used(l, fixed)).toBe(1)
    expect(isSolved(l, fixed)).toBe(true)
  })
  it('counts a match moved twice as one match moved, and one put back as none', () => {
    const l = parseLevel('q3:3x2:3:rdrg')
    const a = l.start.indexOf('1'), b = l.start.indexOf('0'), c = l.start.indexOf('0', b + 1)
    const once = apply(l.start, { from: a, to: b })
    expect(used(l, once)).toBe(1)
    expect(used(l, apply(once, { from: b, to: c }))).toBe(1)
    expect(used(l, apply(once, { from: b, to: a }))).toBe(0)
  })
  it('never lets the equals sign move', () => {
    const lay = layoutOf(parseLevel('e1:6+4=4'))
    expect(lay.slots.filter((s) => s.fixed)).toHaveLength(2)
  })
  it('finds exactly the answers a search of every move finds', () => {
    for (const code of ['q1:3x2:6:vrvo', 'r2:3x2:2:r5pg', 'q2:3x2:2:mrvo', 'q3:3x2:3:rdrg', 'r3:3x2:2:vvvo']) {
      const l = parseLevel(code)
      expect(solutions(l).all.sort(), code).toEqual(bruteForce(l))
    }
  }, 60000)
  it('confirms the classics: twelve matches, move 3 to make 3 squares; twenty-four, take away 8 to leave 2', () => {
    expect(solutions(parseLevel('q3:3x2:3:rdrg'))).toMatchObject({ fewest: 3 })
    const g = solutions(parseLevel('r8:3x3:2:vvvvu'))
    expect(g.all).toHaveLength(5) // the frame and the middle square, or the frame and a corner 2×2
    expect(solutions(parseLevel('r5:3x2:3:vvvo')).all).toHaveLength(2)
  })
})

describe('Matchsticks levels', () => {
  it('has 30+ levels mixing squares and sums, each needing exactly its matches, with few answers', () => {
    expect(levels.length).toBeGreaterThanOrEqual(30)
    expect(levels.filter((l) => l.kind === 'eq').length).toBeGreaterThanOrEqual(12)
    expect(levels.filter((l) => l.kind !== 'eq').length).toBeGreaterThanOrEqual(12)
    expect(new Set(LEVELS).size).toBe(LEVELS.length)
    for (const l of levels) {
      const { all, fewest } = solutions(l)
      expect(fewest, codeOf(l)).toBe(l.k)
      expect(all.length, codeOf(l)).toBeGreaterThanOrEqual(1)
      expect(all.length, codeOf(l)).toBeLessThanOrEqual(l.kind === 'rm' && l.k === 8 ? 5 : 3)
      expect(isSolved(l, l.start)).toBe(false)
      expect(codeOf(l)).toBe(LEVELS[levels.indexOf(l)])
    }
  }, 60000)
  it('starts easy: one-match puzzles first, three and more at the end', () => {
    expect(levels.slice(0, 3).every((l) => l.k === 1)).toBe(true)
    const avg = (ls: Level[]) => ls.reduce((a, l) => a + Math.min(l.k, 4), 0) / ls.length
    expect(avg(levels.slice(0, 10))).toBeLessThan(avg(levels.slice(-10)))
  })
  it('names the classics', () => {
    expect(levels.filter((l) => l.name).map((l) => l.name)).toEqual(['Twelve matches', 'Seventeen matches', 'Twenty-four matches'])
    expect(goalText(parseLevel('r8:3x3:2:vvvvu'))).toBe('Take away 8 matches to leave 2 squares')
    expect(goalText(parseLevel('e1:6+4=4'))).toBe('Move 1 match to make the sum true')
  })
})

describe('Matchsticks hints', () => {
  it('leads from the start to an answer in exactly the matches allowed', () => {
    for (const l of levels) {
      const steps = solveSteps(l)
      let s = l.start
      for (const st of steps) { s = apply(s, st); expect(used(l, s)).toBeLessThanOrEqual(l.k) }
      expect(isSolved(l, s), codeOf(l)).toBe(true)
      expect(steps.length).toBe(l.k)
    }
  }, 60000)
  it('still finds the way after wrong moves, never going over the matches allowed', () => {
    const r = seededRandom('hint-test')
    for (const l of levels.slice(0, 20)) {
      const sols = solutions(l).all
      const lay = layoutOf(l)
      let s = l.start
      // Some wrong moves first: matches moved (or taken) at random, up to the limit.
      for (let i = 0; i < l.k; i++) {
        const fromAll = lay.slots.map((sl, j) => (!sl.fixed && s[j] === '1' ? j : -1)).filter((j) => j >= 0)
        const toAll = lay.slots.map((sl, j) => (!sl.fixed && s[j] === '0' ? j : -1)).filter((j) => j >= 0)
        const st = { from: fromAll[Math.floor(r() * fromAll.length)], to: l.kind === 'rm' ? -1 : toAll[Math.floor(r() * toAll.length)] }
        if (used(l, apply(s, st)) <= l.k) s = apply(s, st)
      }
      let n = 0
      while (!isSolved(l, s) && n++ < 3 * l.k + 2) {
        const st = hintFrom(l, s, sols)!
        expect(st, codeOf(l)).not.toBeNull()
        s = apply(s, st)
        expect(used(l, s)).toBeLessThanOrEqual(l.k)
      }
      expect(isSolved(l, s), codeOf(l)).toBe(true)
    }
  }, 60000)
})

describe('Matchsticks daily', () => {
  const day = (d: number) => dailyLevel(seededRandom(`matchsticks:2027-01-${String(d).padStart(2, '0')}`), (new Date(2027, 0, d).getDay() + 6) % 7)
  it('is the same puzzle for everyone on a day', () => {
    expect(codeOf(day(5))).toBe(codeOf(day(5)))
    expect(codeOf(day(5))).not.toBe(codeOf(day(12)))
  })
  it('is a one-match sum on Monday and moves more matches at the weekend, always with an answer', () => {
    for (let d = 4; d <= 17; d++) { // 2027-01-04 is a Monday
      const l = day(d)
      const w = (new Date(2027, 0, d).getDay() + 6) % 7
      if (w === 0) expect(l).toMatchObject({ kind: 'eq', k: 1 })
      if (w >= 5) { expect(l.kind).not.toBe('eq'); expect(l.k).toBeGreaterThanOrEqual(2) }
      const { all, fewest } = solutions(l)
      expect(fewest, codeOf(l)).toBe(l.k)
      expect(all.length).toBeGreaterThanOrEqual(1)
      expect(all.length).toBeLessThanOrEqual(3)
    }
    expect(day(10).k).toBeGreaterThan(day(4).k) // Sunday over Monday
  }, 60000)
})
