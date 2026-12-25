import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../shell/daily'
import { apply, DAILY, dailyLevel, geometry, goalOf, hintFrom, inverse, MOVES, parOf, ring, scramble, size, solve, target, type Frame, type Level, type Move } from './rings'
import { LEVELS } from './levels'

const levels: Level[] = LEVELS.map(([m, j, p, s]) => ({ m, j, p, s }))

/** The fewest steps by a plain search outward from the start (to check the two-ended search). */
function search(f: Frame, from: string, to: string, max = 9): number {
  const seen = new Set([from])
  let layer = [from]
  for (let d = 0; d <= max; d++) {
    if (layer.includes(to)) return d
    const next: string[] = []
    for (const s of layer) for (const mv of MOVES) { const t = apply(f, s, mv); if (!seen.has(t)) { seen.add(t); next.push(t) } }
    layer = next
  }
  return Infinity
}
const run = (f: Frame, s: string, way: Move[]) => way.reduce((x, mv) => apply(f, x, mv), s)

describe('Twin Rings: the frame', () => {
  it('has two rings that share exactly two marbles, at the crossings', () => {
    for (const f of [{ m: 6, j: 2 }, { m: 8, j: 2 }, { m: 10, j: 3 }, { m: 12, j: 4 }]) {
      const a = ring(f, 0), b = ring(f, 1)
      expect(a.filter((k) => b.includes(k)).sort((x, y) => x - y)).toEqual([0, f.j])
      expect(new Set([...a, ...b]).size).toBe(size(f))
      // Both rings put the shared marbles on the same spots, and every slot is on its ring's circle.
      const { pts, d } = geometry(f)
      for (const k of a) expect(Math.hypot(pts[k].x + d / 2, pts[k].y)).toBeCloseTo(1)
      for (const k of b) expect(Math.hypot(pts[k].x - d / 2, pts[k].y)).toBeCloseTo(1)
      // No two marbles overlap.
      for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) expect(Math.hypot(pts[i].x - pts[k].x, pts[i].y - pts[k].y)).toBeGreaterThan(0.45)
    }
  })
  it('turns a ring one step: every marble on it moves on one slot, the others stay', () => {
    const f = { m: 8, j: 2 }
    // A letter per marble, so each can be followed.
    const marks = Array.from({ length: size(f) }, (_, k) => String.fromCharCode(97 + k)).join('')
    const t = apply(f, marks, 0) // left ring clockwise
    const a = ring(f, 0)
    for (let i = 0; i < f.m; i++) expect(t[a[(i + 1) % f.m]]).toBe(marks[a[i]])
    for (let k = f.m; k < size(f); k++) expect(t[k]).toBe(marks[k])
  })
  it('undoes a step with the opposite one and goes round in m steps', () => {
    const f = { m: 10, j: 3 }
    const s = scramble(f, 'four', 9, seededRandom('x'))
    for (const mv of MOVES) {
      expect(apply(f, apply(f, s, mv), inverse(mv))).toBe(s)
      let x = s
      for (let i = 0; i < f.m; i++) x = apply(f, x, mv)
      expect(x).toBe(s)
    }
  })
  it('has patterns with the colours on the right rings', () => {
    // Left ring red except the bottom crossing (slot 2); the right ring's own four blue.
    expect(target({ m: 6, j: 2 }, 'two')).toBe('001000' + '1111')
    for (const f of [{ m: 10, j: 3 }, { m: 12, j: 4 }]) {
      const t = target(f, 'four')
      expect(new Set(t).size).toBe(4)
      expect(t[0]).toBe('0')
      expect(t[f.j]).toBe('3')
    }
  })
})

describe('Twin Rings: the search', () => {
  it('finds the true fewest steps (the same as a plain search) and a way that works', () => {
    const r = seededRandom('solver')
    for (const [f, p] of [[{ m: 6, j: 2 }, 'two'], [{ m: 8, j: 2 }, 'three'], [{ m: 10, j: 3 }, 'four']] as const) {
      for (let i = 0; i < 25; i++) {
        const s = scramble(f, p, 1 + Math.floor(r() * 9), r)
        const way = solve(f, s, target(f, p))!
        expect(run(f, s, way)).toBe(target(f, p))
        expect(way.length).toBe(search(f, s, target(f, p)))
      }
    }
  })
  it('has 27 levels, harder as they go, each with its true fewest steps', () => {
    expect(levels).toHaveLength(27)
    LEVELS.forEach(([m, j, p, s, par], i) => {
      const l = { m, j, p, s }
      const way = solve(l, s, goalOf(l))!
      expect(way.length, `level ${i + 1}`).toBe(par)
      expect(run(l, s, way)).toBe(goalOf(l))
      if (par <= 8) expect(search(l, s, goalOf(l), 8)).toBe(par)
      if (i) expect(m).toBeGreaterThanOrEqual(LEVELS[i - 1][0])
      expect(par).toBeLessThanOrEqual(14)
      expect(s.length).toBe(2 * m - 2)
    })
    expect(new Set(LEVELS.map((l) => l[3])).size).toBe(LEVELS.length)
    expect(LEVELS[0][4]).toBeLessThan(LEVELS.at(-1)![4])
  })
  it('hints a step on a shortest way, from the start and after wrong turns', () => {
    const r = seededRandom('hints')
    for (const l of levels) {
      let s = l.s
      for (let k = 0; k < 3; k++) {
        const before = solve(l, s, goalOf(l))!.length
        if (!before) break
        const h = hintFrom(l, s)!
        expect(solve(l, apply(l, s, h), goalOf(l))!.length).toBe(before - 1)
        s = apply(l, s, MOVES[Math.floor(r() * 4)])
      }
    }
    expect(hintFrom(levels[0], goalOf(levels[0]))).toBeNull()
  })
})

describe('Twin Rings: today’s rings', () => {
  const day = (w: number, week: number) => `2027-0${1 + week}-1${w}`
  it('is the same all day, with the fewest steps in the weekday’s band', () => {
    for (let week = 0; week < 3; week++) for (let w = 0; w < 7; w++) {
      const a = dailyLevel(seededRandom(`twin-rings:${day(w, week)}`), w)
      expect(dailyLevel(seededRandom(`twin-rings:${day(w, week)}`), w)).toEqual(a)
      const [f, p, lo, hi] = DAILY[w]
      expect([a.m, a.j, a.p]).toEqual([f.m, f.j, p])
      expect(parOf(a)).toBeGreaterThanOrEqual(lo)
      expect(parOf(a)).toBeLessThanOrEqual(hi)
    }
  })
  it('is harder at the weekend than on Monday', () => {
    for (let week = 0; week < 3; week++) {
      const mon = dailyLevel(seededRandom(`twin-rings:${day(0, week)}`), 0)
      const sun = dailyLevel(seededRandom(`twin-rings:${day(6, week)}`), 6)
      expect(parOf(sun)).toBeGreaterThan(parOf(mon))
      expect(sun.m).toBeGreaterThan(mon.m)
    }
  })
})
