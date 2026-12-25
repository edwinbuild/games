import { describe, expect, it } from 'vitest'
import { area, check, correctSlots, hintMove, oriented, outline, parseSol, pickDaily, samePoly, snapNudge, type PieceSet, type Place, type Pt } from './geom'
import { TANGRAM } from '../tangram/pieces'
import { FOUR, T_SHAPE } from '../four-pieces/pieces'
import { LEVELS } from '../tangram/levels'

const down = (sol: (Place | null)[], set: PieceSet) => sol.flatMap((q, i) => (q ? [outline(set, i, q)] : []))

describe('dissection engine', () => {
  it('turns a piece in eighths (tangram) or quarters, back to where it started', () => {
    const k = TANGRAM.kinds[0]
    expect(samePoly(oriented(k, 8, 0, 8), k.poly, 1e-9)).toBe(true)
    expect(samePoly(oriented(k, 4, 0, 8), k.poly.map(([x, y]) => [-x, -y] as Pt), 1e-9)).toBe(true)
    // An eighth of a turn clockwise (y runs down): (1, 0) goes to (√½, √½).
    const one = oriented({ name: '', poly: [[1, 0]], flip: false }, 1, 0, 8)[0]
    expect(one[0]).toBeCloseTo(Math.SQRT1_2); expect(one[1]).toBeCloseTo(Math.SQRT1_2)
    const q = oriented({ name: '', poly: [[2, 1]], flip: true }, 1, 0, 4)[0]
    expect(q).toEqual([-1, 2])
    for (const kind of FOUR.kinds) expect(samePoly(oriented(kind, 4, 0, 4), kind.poly, 1e-9)).toBe(true)
  })
  it('flips a piece left to right after turning it, and turning keeps whole-unit corners whole', () => {
    const k = FOUR.kinds[2]
    expect(samePoly(oriented(k, 0, 1, 4), k.poly.map(([x, y]) => [-x, y] as Pt), 1e-9)).toBe(true)
    expect(samePoly(oriented(k, 1, 1, 4), oriented(k, 1, 0, 4).map(([x, y]) => [-x, y] as Pt), 1e-9)).toBe(true)
    for (let r = 0; r < 4; r++) for (const [x, y] of oriented(k, r, 1, 4)) { expect(Number.isInteger(x)).toBe(true); expect(Number.isInteger(y)).toBe(true) }
    // The parallelogram's mirror image can't be had by turning it.
    const p = TANGRAM.kinds[4]
    for (let r = 0; r < 8; r++) expect(samePoly(oriented(p, r, 0, 8), oriented(p, 0, 1, 8), 1e-6)).toBe(false)
  })
  it('snaps a corner onto a nearby corner, or onto an edge, and leaves it alone when nothing is near', () => {
    const moving: Pt[] = [[0.1, 0.12], [2, 0], [1, 1]]
    expect(snapNudge(moving, [[0, 0], [5, 5]], [], 0.3).map((v) => +v.toFixed(6))).toEqual([-0.1, -0.12])
    expect(snapNudge(moving, [[3, 3]], [], 0.3)).toEqual([0, 0])
    const [dx, dy] = snapNudge([[1, 0.15]], [], [[[0, 0], [4, 0]]], 0.3)
    expect(dx).toBeCloseTo(0); expect(dy).toBeCloseTo(-0.15)
  })
  it('accepts the stored arrangement and any other that covers the shape, and rejects wrong ones', () => {
    const { sol } = parseSol(LEVELS[0][2])
    const sil = down(sol, TANGRAM)
    expect(check(sil, sil, true).solved).toBe(true)
    // The two large triangles swapped (same kind) still counts.
    const swapped = [sol[1], sol[0], ...sol.slice(2)]
    expect(check(sil, down(swapped, TANGRAM), true).solved).toBe(true)
    // A piece a little out of place, a piece missing, two pieces on top of each other: no.
    const nudged = sol.map((q, i) => (i === 5 ? { ...q!, x: q!.x + 0.3 } : q))
    expect(check(sil, down(nudged, TANGRAM), true).solved).toBe(false)
    expect(check(sil, down(sol.slice(0, 6), TANGRAM), false).solved).toBe(false)
    const stacked = sol.map((q, i) => (i === 4 ? { ...sol[3]! } : q))
    const c = check(sil, down(stacked, TANGRAM), true)
    expect(c.solved).toBe(false)
    expect(c.overlap).toBeGreaterThan(0.03)
    // The T's pieces where they are cut from: right.
    const t = T_SHAPE
    expect(check([[[0, 0], [6, 0], [6, 2], [4, 2], [4, 8], [2, 8], [2, 2], [0, 2]]], t, true).solved).toBe(true)
    expect(t.reduce((a, p) => a + area(p), 0)).toBe(24)
  })
  it('treats pieces of one kind as the same when saying which are right', () => {
    const { sol } = parseSol(LEVELS[0][2])
    const ps = [sol[1]!, sol[0]!, ...sol.slice(2).map((q) => ({ ...q!, on: false }))]
    expect(correctSlots(TANGRAM, sol, ps)).toEqual([1, 0, -1, -1, -1, -1, -1])
  })
  it('hints the next stored piece, clearing a wrong piece out of its way', () => {
    const { sol } = parseSol(LEVELS[0][2])
    const ps: Place[] = sol.map((q) => ({ ...q!, on: false }))
    // The square sits where the first large triangle goes.
    ps[5] = { ...sol[0]!, r: 0 }
    const m = hintMove(TANGRAM, sol, ps)!
    expect(m.i).toBe(0)
    expect(m.clear).toEqual([5])
    expect(samePoly(outline(TANGRAM, 0, m.to), outline(TANGRAM, 0, sol[0]!))).toBe(true)
    expect(hintMove(TANGRAM, sol, sol.map((q) => q!))).toBeNull()
  })
  it('picks the daily level from the weekday’s difficulty band', () => {
    const pool = [{ d: 1 }, { d: 2 }, { d: 3 }]
    expect(pickDaily(pool, 0, () => 0.5, [[1], [], [], [], [], [], [3]]).d).toBe(1)
    expect(pickDaily(pool, 6, () => 0.5, [[1], [], [], [], [], [], [3]]).d).toBe(3)
  })
})
