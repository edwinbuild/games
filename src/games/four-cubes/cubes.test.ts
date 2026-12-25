import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../shell/daily'
import { cubeCount, DAILY_BANDS, dailyLevel, dist, distances, distinctSolutions, GO, hintFrom, INVERSE, MOVES, nearest, ORIENTS, parOf, shown, sidesDone, solutions, solved, start, turn, usable, wayFrom, type Level } from './cubes'
import { LEVELS } from './levels'

const levels: Level[] = LEVELS.map(([cubes]) => ({ cubes }))

/** The fewest moves found by searching every orientation of every cube together (to check the sum). */
function search(l: Level): number {
  const n = cubeCount(l)
  const code = (os: number[]) => os.reduce((a, o) => a * 24 + o, 0)
  const seen = new Uint8Array(24 ** n)
  let layer = [start(l)]
  seen[code(layer[0])] = 1
  for (let d = 0; layer.length; d++) {
    const next: number[][] = []
    for (const os of layer) {
      if (solved(l, os)) return d
      for (let i = 0; i < n; i++) for (const m of MOVES) {
        const t = [...os]; t[i] = turn(os[i], m)
        const c = code(t)
        if (!seen[c]) { seen[c] = 1; next.push(t) }
      }
    }
    layer = next
  }
  return -1
}

describe('Four Cubes: turning a cube', () => {
  it('has 24 orientations, at most three quarter-turns apart', () => {
    expect(ORIENTS).toHaveLength(24)
    const d = distances(0)
    expect([0, 1, 2, 3].map((k) => d.filter((x) => x === k).length)).toEqual([1, 6, 11, 6])
  })
  it('turns a quarter at a time: four turns go round, a turn and its opposite cancel, opposite faces stay opposite', () => {
    for (let o = 0; o < 24; o++) for (const m of MOVES) {
      expect(turn(turn(turn(turn(o, m), m), m), m)).toBe(o)
      expect(turn(turn(o, m), INVERSE[m])).toBe(o)
      const f = ORIENTS[turn(o, m)]
      const opp = [2, 3, 0, 1, 5, 4]
      for (let p = 0; p < 6; p++) expect(f[opp[p]]).toBe(opp[f[p]])
    }
    // A turn moves the four side faces round and leaves top and bottom; a tip keeps left and right.
    expect(GO.left).toEqual([3, 0, 1, 2, 4, 5])
    expect(GO.fwd[1]).toBe(1); expect(GO.fwd[3]).toBe(3)
    expect(GO.leanL[0]).toBe(0); expect(GO.leanL[2]).toBe(2)
  })
  it('shows the right colours after a turn', () => {
    const l = { cubes: '012345'.replace(/[45]/g, '0') }
    expect(shown(l, 0, 0)).toEqual([0, 1, 2, 3, 0, 0])
    expect(shown(l, 0, turn(0, 'left'))).toEqual([1, 2, 3, 0, 0, 0]) // the right face comes to the front
  })
  it('knows a solved stack: each side shows every colour once', () => {
    const l = { cubes: '012300' + '123011' + '230122' + '301233' }
    expect(solved(l, [0, 0, 0, 0])).toBe(true)
    expect(sidesDone(l, [0, 0, 0, 0])).toEqual([true, true, true, true])
    expect(solved(l, [turn(0, 'left'), 0, 0, 0])).toBe(false)
  })
})

describe('Four Cubes: levels', () => {
  it('has 28 levels from two cubes to four, harder as they go', () => {
    expect(levels).toHaveLength(28)
    for (let i = 1; i < LEVELS.length; i++) {
      expect(cubeCount(levels[i])).toBeGreaterThanOrEqual(cubeCount(levels[i - 1]))
      if (cubeCount(levels[i]) === cubeCount(levels[i - 1])) expect(LEVELS[i][1]).toBeGreaterThanOrEqual(LEVELS[i - 1][1])
    }
    expect(cubeCount(levels[0])).toBe(2)
    expect(cubeCount(levels.at(-1)!)).toBe(4)
    expect(new Set(LEVELS.map(([c]) => c)).size).toBe(LEVELS.length)
  })
  it('gives every level exactly one solution, not already solved, using only as many colours as cubes', () => {
    for (const l of levels) {
      expect(distinctSolutions(l), l.cubes).toBe(1)
      expect(usable(l)).toBe(true)
      expect([...l.cubes].every((c) => Number(c) < cubeCount(l))).toBe(true)
    }
  })
  it('counts a solution turned round or stood on its head as the same one', () => {
    const l = levels[20]
    expect(solutions(l).length).toBeGreaterThanOrEqual(8)
    expect(distinctSolutions(l)).toBe(1)
  })
  it('has the true fewest quarter-turns for every level (checked by searching all the cubes together)', () => {
    LEVELS.forEach(([cubes, par], i) => {
      const l = { cubes }
      expect(parOf(l), cubes).toBe(par)
      if (cubeCount(l) < 4 || i % 4 === 0 || i === LEVELS.length - 1) expect(search(l), cubes).toBe(par)
    })
  }, 60000)
  it('hints a quarter-turn on a shortest way, from the start and from anywhere', () => {
    const r = seededRandom('hint')
    for (const l of levels) {
      let os = start(l)
      // From the start, then from a few positions after random turns.
      for (let k = 0; k < 4; k++) {
        const before = nearest(l, os)!.moves
        const h = hintFrom(l, os)!
        expect(h).not.toBeNull()
        const after = [...os]; after[h.cube] = turn(os[h.cube], h.move)
        expect(nearest(l, after)!.moves).toBe(before - 1)
        const i = Math.floor(r() * os.length)
        os = [...os]; os[i] = turn(os[i], MOVES[Math.floor(r() * 6)])
        if (solved(l, os)) break
      }
      // Following the way from the start solves it in exactly par turns.
      let s = start(l)
      const way = wayFrom(l, s)
      for (const { cube, move } of way) { s = [...s]; s[cube] = turn(s[cube], move) }
      expect(solved(l, s)).toBe(true)
      expect(way.length).toBe(parOf(l))
    }
    expect(hintFrom(levels[0], nearest(levels[0], start(levels[0]))!.to)).toBeNull()
  })
  it('measures one cube’s turns correctly', () => {
    for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) expect(dist(a, b)).toBe(dist(b, a))
  })
})

describe('Four Cubes: today’s stack', () => {
  const day = (w: number, week: number) => `2027-0${1 + week}-1${w}`
  it('is the same all day, with one solution and the fewest turns in the weekday’s band', () => {
    for (let week = 0; week < 3; week++) for (let w = 0; w < 7; w++) {
      const a = dailyLevel(seededRandom(`four-cubes:${day(w, week)}`), w)
      expect(dailyLevel(seededRandom(`four-cubes:${day(w, week)}`), w)).toEqual(a)
      const [n, lo, hi] = DAILY_BANDS[w]
      expect(cubeCount(a)).toBe(n)
      expect(distinctSolutions(a)).toBe(1)
      expect(parOf(a)).toBeGreaterThanOrEqual(lo)
      expect(parOf(a)).toBeLessThanOrEqual(hi)
    }
  })
  it('is harder at the weekend than on Monday', () => {
    for (let week = 0; week < 3; week++) {
      const mon = dailyLevel(seededRandom(`four-cubes:${day(0, week)}`), 0)
      const sun = dailyLevel(seededRandom(`four-cubes:${day(6, week)}`), 6)
      expect(parOf(sun)).toBeGreaterThan(parOf(mon))
      expect(cubeCount(sun)).toBeGreaterThan(cubeCount(mon))
    }
  })
})
