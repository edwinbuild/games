import { describe, expect, it } from 'vitest'
import { bridge, camp, court, cross, dailyLevel, fastest, fits, groups, hasRower, hintFrom, isDone, LEVELS, market, solve, startOf, type Level, type State } from './river'

const bit = (l: Level, ...ids: string[]) => ids.reduce((m, id) => m | (1 << l.chars.findIndex((c) => c.id === id)), 0)
const at = (l: Level, far: string[], b: 0 | 1, t = 0): State => ({ m: bit(l, ...far), b, t })
const WGC = LEVELS.find((l) => l.name === 'Wolf, goat and cabbage')!

/** The fewest minutes for a bridge level, by searching every position cheapest first (Dijkstra). */
function fewestMinutes(l: Level): number {
  const open: State[] = [startOf()]
  const best = new Map<string, number>([['0,0', 0]])
  const free = { ...l, torch: 10_000 }
  while (open.length) {
    open.sort((a, b) => a.t - b.t)
    const s = open.shift()!
    if (isDone(l, s)) return s.t
    for (const g of groups(free, s)) {
      const r = cross(free, s, g)
      if (!r.ok) continue
      const k = `${r.s.m},${r.s.b}`
      if ((best.get(k) ?? Infinity) <= r.s.t) continue
      best.set(k, r.s.t)
      open.push(r.s)
    }
  }
  return -1
}

describe('River Crossing rules', () => {
  it('stops the wolf being left with the goat, unless the farmer stays', () => {
    const r = cross(WGC, startOf(), bit(WGC, 'farmer', 'cabbage'))
    expect(r.ok).toBe(false)
    if (!r.ok) { expect(r.broken.where).toBe('near'); expect(r.broken.who).toBe(bit(WGC, 'wolf', 'goat')); expect(r.broken.say).toMatch(/wolf would eat the goat/) }
    expect(cross(WGC, startOf(), bit(WGC, 'farmer', 'goat')).ok).toBe(true)
  })
  it('checks the far bank and the boat as well as the near one', () => {
    // Farmer brings the wolf over to where the goat waits, then goes back alone: wolf and goat on the far bank.
    const r = cross(WGC, at(WGC, ['farmer', 'wolf', 'goat'], 1), bit(WGC, 'farmer'))
    expect(!r.ok && r.broken.where).toBe('far')
    const k = court(2, 2)
    const boat = cross(k, startOf(), bit(k, 's0', 'k1'))
    expect(!boat.ok && boat.broken.where).toBe('boat')
  })
  it('lets the bears outnumber nobody where there are no explorers', () => {
    const l = camp(3, 3, 2)
    expect(cross(l, startOf(), bit(l, 'b0', 'b1')).ok).toBe(true) // two bears alone on the far bank
    const r = cross(l, startOf(), bit(l, 'e0', 'b0'))
    expect(r.ok).toBe(true)
    const bad = cross(l, startOf(), bit(l, 'e0', 'e1')) // one explorer left with three bears
    expect(!bad.ok && bad.broken.say).toMatch(/outnumber/)
  })
  it('needs someone who can row, and keeps to the seats and the load', () => {
    expect(hasRower(WGC, bit(WGC, 'goat'))).toBe(false)
    expect(fits(WGC, bit(WGC, 'farmer', 'goat', 'wolf'))).toBe(false)
    const ferry = LEVELS.find((l) => l.name === 'Two soldiers')!
    expect(fits(ferry, bit(ferry, 'c0', 'c1'))).toBe(true)
    expect(fits(ferry, bit(ferry, 'c0', 'x0'))).toBe(false)
    for (const g of groups(WGC, startOf())) expect(g & bit(WGC, 'farmer')).toBeTruthy()
  })
  it('burns the torch out if the walkers are too slow', () => {
    const l = bridge([1, 2, 5, 10], 17)
    const r = cross(l, { m: 0, b: 0, t: 10 }, bit(l, 'p2', 'p3'))
    expect(!r.ok && r.broken.say).toMatch(/torch would burn out/)
    expect(cross(l, startOf(), bit(l, 'p2', 'p3'))).toMatchObject({ ok: true, s: { t: 10 } })
  })
  it('lets the pickpocket be with the traders only while the guard is there', () => {
    const l = market(2, 2)
    expect(cross(l, startOf(), bit(l, 'guard', 't0')).ok).toBe(false) // pickpocket left with trader 2
    expect(cross(l, startOf(), bit(l, 'guard', 'thief')).ok).toBe(true)
  })
})

describe('River Crossing levels and solver', () => {
  it('knows the classic answers', () => {
    expect(solve(WGC)?.moves).toBe(7)
    expect(solve(camp(3, 3, 2))?.moves).toBe(11)
    expect(solve(court(3, 2))?.moves).toBe(11)
    expect(solve(LEVELS.find((l) => l.name === 'Alcuin’s family')!)?.moves).toBe(9)
    // The torch and the bridge: 17 minutes at best, so a 16-minute torch can't be done.
    expect(fewestMinutes(bridge([1, 2, 5, 10], 99))).toBe(17)
    expect(solve(bridge([1, 2, 5, 10], 16))).toBeNull()
  })
  it('has 20+ levels, each with its true fewest crossings, getting longer', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(20)
    for (const [i, l] of LEVELS.entries()) expect(solve(l)?.moves, `level ${i + 1}`).toBe(l.par)
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].par!, `level ${i + 1}`).toBeGreaterThanOrEqual(LEVELS[i - 1].par! - 2)
    expect(new Set(LEVELS.map((l) => l.name)).size).toBe(LEVELS.length)
  })
  it('gives each bridge level a torch that lasts at least the quickest possible', () => {
    for (const l of LEVELS.filter((x) => x.torch != null)) expect(fewestMinutes(l)).toBeLessThanOrEqual(l.torch!)
  })
  it('works out the quickest bridge time with the formula the dailies use', () => {
    for (const ts of [[1, 2, 5, 10], [1, 3, 6, 8, 12], [1, 2, 5, 7, 10, 12], [1, 4, 5, 9], [1, 8, 9, 10], [1, 2, 3, 15, 12]]) {
      expect(fastest(ts), ts.join(' ')).toBe(fewestMinutes(bridge(ts, 99)))
    }
  })
  it('gives a hint that is a crossing on a shortest way, from the start and from midway', () => {
    for (const l of LEVELS) {
      let s = startOf()
      for (let n = l.par!; n > 0; n--) {
        const g = hintFrom(l, s)!
        const r = cross(l, s, g)
        expect(r.ok).toBe(true)
        if (!r.ok) break
        s = r.s
        expect(solve(l, s)?.moves).toBe(n - 1)
      }
      expect(isDone(l, s)).toBe(true)
    }
    // Midway, after a crossing off the shortest way: the hint still heads home by the shortest way.
    const l = camp(3, 3, 2)
    const s = (cross(l, startOf(), 1 << 3) as { s: State }).s // one bear across alone
    const d = solve(l, s)!.moves
    const r = cross(l, s, hintFrom(l, s)!)
    expect(r.ok && solve(l, r.s)?.moves).toBe(d - 1)
  })
})

describe('River Crossing daily', () => {
  it('is the same all day, solvable, and longer at the weekend', () => {
    expect(dailyLevel('2027-01-04', 0)).toEqual(dailyLevel('2027-01-04', 0))
    const avg = (w: number) => {
      let sum = 0
      for (let d = 1; d <= 28; d++) { const l = dailyLevel(`2027-02-${String(d).padStart(2, '0')}`, w); expect(l.par, `${w}/${d}`).toBeGreaterThan(0); sum += l.par! }
      return sum / 28
    }
    const a = [0, 1, 2, 3, 4, 5, 6].map(avg)
    expect(a[0]).toBeLessThan(a[3])
    expect(a[3]).toBeLessThan(a[6])
    expect(a[0]).toBeLessThan(a[5])
  })
})
