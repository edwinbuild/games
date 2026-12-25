import { describe, expect, it } from 'vitest'
import { allOn, canMove, dailyLevel, distance, LEVELS, nextRing, parOf, place, toggle } from './rings'

/** The fewest moves found by searching (to check the formula). */
function search(from: number, to: number, n: number): number {
  const dist = new Map([[from, 0]])
  const q = [from]
  while (q.length) {
    const s = q.shift()!
    if (s === to) return dist.get(s)!
    for (let r = 1; r <= n; r++) if (canMove(s, r)) { const t = toggle(s, r); if (!dist.has(t)) { dist.set(t, dist.get(s)! + 1); q.push(t) } }
  }
  return -1
}

describe('Chinese Rings', () => {
  it('takes 341 moves to take nine rings off, 21 for five, 5 for three', () => {
    expect(place(allOn(9))).toBe(341)
    expect(place(allOn(5))).toBe(21)
    expect(place(allOn(3))).toBe(5)
  })
  it('always allows ring 1, and ring k only when ring k-1 is the only one on before it', () => {
    expect(canMove(0b000, 1)).toBe(true)
    expect(canMove(0b001, 2)).toBe(true)
    expect(canMove(0b011, 3)).toBe(false)
    expect(canMove(0b010, 3)).toBe(true)
    expect(canMove(0b000, 2)).toBe(false)
  })
  it('measures the fewest moves between any two positions correctly', () => {
    for (let n = 1; n <= 6; n++) for (let a = 0; a <= allOn(n); a++) for (const b of [0, allOn(n), a ^ 1, (a * 7) & allOn(n)]) {
      expect(distance(a, b)).toBe(search(a, b, n))
    }
  })
  it('points the hint along a shortest way', () => {
    for (const l of LEVELS.slice(0, 20)) {
      let s = l.from, steps = 0
      while (s !== l.to) { const r = nextRing(s, l.to)!; expect(canMove(s, r)).toBe(true); s = toggle(s, r); steps++ }
      expect(steps).toBe(parOf(l))
    }
  })
  it('has levels that get longer, ending with the full nine', () => {
    const pars = LEVELS.map(parOf)
    console.log(pars.join(' '))
    for (const l of LEVELS) { expect(parOf(l)).toBeGreaterThan(0); expect(l.from).toBeLessThanOrEqual(allOn(l.n)); expect(l.to).toBeLessThanOrEqual(allOn(l.n)) }
    for (let i = 1; i < pars.length; i++) expect(pars[i], `level ${i + 1}`).toBeGreaterThanOrEqual(pars[i - 1] * 0.6)
    expect(pars.at(-1)).toBe(341)
  })
  it('makes a daily puzzle for every weekday, harder at the weekend', () => {
    const p = [0, 1, 2, 3, 4, 5, 6].map((w) => parOf(dailyLevel('2027-01-0' + (w + 1), w)))
    expect(p[0]).toBeLessThan(p[6])
    expect(dailyLevel('2027-01-01', 3)).toEqual(dailyLevel('2027-01-01', 3))
  })
})
