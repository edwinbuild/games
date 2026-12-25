import { describe, expect, it } from 'vitest'
import { bestNext, bit, canJump, count, countMoves, dailyLevel, done, doJump, fewest, fromHoles, full, GEOS, has, hintFor, levelOf, movesFrom, Solver, wayJumps, type Level } from './pegs'
import { LEVELS } from './levels'

const levels = LEVELS.map(levelOf)
/** Fewest moves to finish, given the last jump landed in `last` (carrying on that run is free). */
function left(lv: Level, p: number, last: number, s: Solver): number {
  const g = GEOS[lv.b]
  let best = s.f(p)
  const walk = (q: number, at: number) => {
    for (const k of g.from[at]) {
      const j = g.jumps[k]
      if (!canJump(q, j)) continue
      const r = doJump(q, j)
      best = Math.min(best, s.f(r))
      walk(r, j[2])
    }
  }
  if (last >= 0) walk(p, last)
  return best
}

describe('Peg Solitaire', () => {
  it('has the three boards with the right holes and jumps', () => {
    expect(GEOS.E.n).toBe(33)
    expect(GEOS.F.n).toBe(37)
    expect(GEOS.T.n).toBe(15)
    expect(GEOS.E.jumps).toHaveLength(76)
    expect(GEOS.T.jumps).toHaveLength(36)
    expect(GEOS.E.holes[GEOS.E.centre]).toEqual([3, 3])
    for (const g of Object.values(GEOS)) for (const s of g.sym) expect(new Set(s).size).toBe(g.n)
  })
  it('jumps a peg over a neighbour into an empty hole and takes the jumped peg off', () => {
    const g = GEOS.E
    const start = full(g) - bit(g.centre)
    const legal = g.jumps.filter((j) => canJump(start, j))
    expect(legal).toHaveLength(4) // only into the centre, from four directions
    const after = doJump(start, legal[0])
    expect(count(after)).toBe(31)
    expect(has(after, g.centre)).toBe(true)
    expect(has(after, legal[0][1])).toBe(false)
    // No diagonal jumps on the square boards; the triangle has three directions.
    expect(g.jumps.every(([a, , c]) => g.holes[a][0] === g.holes[c][0] || g.holes[a][1] === g.holes[c][1])).toBe(true)
    expect(GEOS.T.jumps.filter((j) => j[0] === 0).map((j) => j[2]).sort()).toEqual([3, 5])
  })
  it('counts a run of jumps by the same peg as one move', () => {
    expect(countMoves([{ from: 1, to: 3 }, { from: 3, to: 5 }, { from: 9, to: 7 }, { from: 5, to: 4 }])).toBe(3)
    expect(countMoves([])).toBe(0)
    // movesFrom includes every stop along a run, each one move away.
    const g = GEOS.E
    const at = (x: number, y: number) => g.holes.findIndex(([a, b]) => a === x && b === y)
    const p = fromHoles([at(3, 0), at(3, 1), at(3, 3)])
    const m = movesFrom(p, g)
    expect([...m.values()].some((path) => path.length === 3)).toBe(true) // down twice in one move
    expect(fewest(p, g, at(3, 4))).toBe(1)
  })
  it('has 30+ levels getting harder, each with its true fewest moves', () => {
    expect(levels.length).toBeGreaterThanOrEqual(30)
    for (let i = 1; i < levels.length; i++) expect(levels[i].par).toBeGreaterThanOrEqual(levels[i - 1].par)
    for (const lv of levels) {
      if (lv.way) continue
      expect(fewest(lv.p, GEOS[lv.b], lv.end, 4_000_000), lv.name ?? lv.p.toString(36)).toBe(lv.par)
    }
  }, 120000)
  it('replays the stored 18-move way through the classic game (proved shortest by scripts/gen-pegs-central.ts)', () => {
    const lv = levels.find((l) => l.name === 'The classic game')!
    const g = GEOS.E
    expect(lv.p).toBe(full(g) - bit(g.centre))
    let p = lv.p
    const jumps = wayJumps(lv.way!)
    for (const { from, to } of jumps) {
      const j = g.jumps.find((x) => x[0] === from && x[2] === to)!
      expect(j && canJump(p, j)).toBe(true)
      p = doJump(p, j)
    }
    expect(jumps).toHaveLength(31)
    expect(countMoves(jumps)).toBe(18)
    expect(lv.par).toBe(18)
    expect(done(p, g.centre)).toBe(true)
  })
  it('gives a hint that is the first jump of a shortest way, also part-way through a run', () => {
    for (const lv of levels.filter((l) => !l.way).slice(0, 24)) {
      const g = GEOS[lv.b]
      const s = new Solver(g, lv.end)
      let p = lv.p, last = -1, moves = 0
      const made: { from: number; to: number }[] = []
      while (!done(p, lv.end)) {
        const h = hintFor(lv, p, made, s)!
        expect(h).toBeTruthy()
        const [a, , c] = h.jump
        if (a !== last) moves++
        p = doJump(p, h.jump)
        made.push({ from: a, to: c })
        last = c
        expect(moves + left(lv, p, last, s), lv.name ?? lv.p.toString(36)).toBe(lv.par)
      }
      expect(countMoves(made)).toBe(lv.par)
    }
  }, 60000)
  it('follows the stored way on the classic game, and searches from anywhere else', () => {
    const lv = levels.find((l) => l.name === 'The classic game')!
    const first = wayJumps(lv.way!)[0]
    expect(hintFor(lv, lv.p, [])!.path.slice(0, 2)).toEqual([first.from, first.to])
  })
  it('says when there is no way to one peg from here', () => {
    const g = GEOS.E
    const lv: Level = { b: 'E', p: fromHoles([0, 32]), end: -1, par: 0 }
    expect(hintFor(lv, lv.p, [])).toBeNull()
    expect(bestNext(fromHoles([0, 1, 32]), g, -1, -1)).toBeNull()
  })
  it('makes the same daily position for the same date, small on Monday and bigger at the weekend', () => {
    expect(dailyLevel('2027-02-01', 0)).toEqual(dailyLevel('2027-02-01', 0))
    let mon = 0, sun = 0
    for (let k = 1; k <= 10; k++) {
      const seed = `2027-05-${String(k).padStart(2, '0')}`
      const m = dailyLevel(seed, 0), s = dailyLevel(seed, 6)
      expect(fewest(m.p, GEOS.E, -1)).toBe(m.par)
      expect(fewest(s.p, GEOS.E, -1)).toBe(s.par)
      expect(count(s.p)).toBeGreaterThan(count(m.p))
      mon += m.par; sun += s.par
    }
    expect(mon).toBeLessThan(sun)
  }, 60000)
})
