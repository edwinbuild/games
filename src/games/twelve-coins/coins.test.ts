import { describe, expect, it } from 'vitest'
import { after, another, answer, countOf, countsOf, dailyLevel, hintFrom, known, LEVELS, need, parOf, possAfter, startPoss, total, type Level, type Poss, type Tip } from './coins'

/**
 * The fewest weighings by brute force over real coins (every pair of equal-sized pan loads), for
 * small sets: checks that counting coins by what's known about them loses nothing.
 */
function brute(lv: Level, p: Poss, k: number): boolean {
  if (countOf(p) <= 1) return true
  if (k === 0) return false
  const t = total(lv)
  for (let mask = 1; mask < 3 ** t; mask++) {
    const left: number[] = [], right: number[] = []
    for (let i = 0, m = mask; i < t; i++, m = Math.floor(m / 3)) { if (m % 3 === 1) left.push(i); if (m % 3 === 2) right.push(i) }
    if (left.length !== right.length || left.length === 0) continue
    if (([1, 0, -1] as Tip[]).every((tip) => { const q = after(p, left, right, tip); return countOf(q) === 0 || brute(lv, q, k - 1) })) return true
  }
  return false
}
const fewestBrute = (lv: Level) => { for (let k = 0; ; k++) if (brute(lv, startPoss(lv), k)) return k }

/** Plays a level along the hints against the adversarial scale; returns the weighings used. */
function playHints(lv: Level): number {
  let p = startPoss(lv), used = 0
  while (!known(p)) {
    const w = hintFrom(lv, p)!
    expect(w.left.length).toBe(w.right.length)
    p = after(p, w.left, w.right, answer(p, w.left, w.right))
    used++
    expect(used).toBeLessThanOrEqual(10)
  }
  return used
}

describe('Twelve Coins rules', () => {
  it('reads a weighing: heavy coins sink their pan, light ones lift it', () => {
    const lv: Level = { n: 4 }
    const p = startPoss(lv)
    const down = after(p, [0], [1], 1) // left pan heavier: coin 1 heavy or coin 2 light
    expect(down.h).toEqual([true, false, false, false])
    expect(down.l).toEqual([false, true, false, false])
    const level = after(p, [0], [1], 0)
    expect(countsOf(level)).toEqual({ u: 2, h: 0, l: 0, g: 2 })
  })
  it('answers each weighing to keep the most answers alive, so luck never helps', () => {
    const lv: Level = { n: 12 }
    const p = startPoss(lv)
    // Six against six: it can't balance, and either way twelve answers stay.
    const six = answer(p, [0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11])
    expect(six).not.toBe(0)
    expect(countOf(after(p, [0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], six))).toBe(12)
    // One against one: it balances, leaving twenty answers.
    expect(answer(p, [0], [1])).toBe(0)
    for (const [l, r] of [[[0, 1, 2, 3], [4, 5, 6, 7]], [[0, 1], [2, 3]], [[0, 1, 2], [3, 4, 5]]]) {
      const kept = countOf(after(p, l, r, answer(p, l, r)))
      for (const tip of [1, 0, -1] as Tip[]) expect(kept).toBeGreaterThanOrEqual(countOf(after(p, l, r, tip)))
    }
  })
  it('rules a guess wrong while more than one answer fits, and shows another that fits', () => {
    const lv: Level = { n: 12 }
    const p = possAfter(lv, [{ left: [0, 1, 2, 3], right: [4, 5, 6, 7], tip: 0 }])
    expect(known(p)).toBeNull()
    const alt = another(p, 8, true)!
    expect(alt.coin === 8 && alt.heavy).toBe(false)
    expect(alt.heavy ? p.h[alt.coin] : p.l[alt.coin]).toBe(true)
    const one = after(after(startPoss({ n: 3, fake: 'heavy' }), [0], [1], 1), [], [], 0)
    expect(known(one)).toEqual({ coin: 0, heavy: true })
  })
  it('never counts the spare as a suspect', () => {
    const p = startPoss({ n: 13, spare: 1 })
    expect(p.h[13] || p.l[13]).toBe(false)
    expect(countsOf(p)).toEqual({ u: 13, h: 0, l: 0, g: 1 })
  })
})

describe('Twelve Coins levels and proofs', () => {
  it('knows the famous numbers', () => {
    expect(parOf({ n: 12 })).toBe(3)
    expect(parOf({ n: 13 })).toBe(4)
    expect(parOf({ n: 13, spare: 1 })).toBe(3)
    expect(parOf({ n: 39 })).toBe(4)
    expect(parOf({ n: 40 })).toBe(5)
    expect(parOf({ n: 9, fake: 'heavy' })).toBe(2)
    expect(parOf({ n: 10, fake: 'heavy' })).toBe(3)
    expect(parOf({ n: 27, fake: 'light' })).toBe(3)
  })
  it('matches a brute-force search over real coins for small sets', () => {
    for (const lv of [{ n: 3 }, { n: 4 }, { n: 3, spare: 1 }, { n: 4, spare: 1 }, { n: 5, fake: 'heavy' as const }, { n: 4, fake: 'light' as const }]) {
      expect(parOf(lv), JSON.stringify(lv)).toBe(fewestBrute(lv))
    }
  })
  it('matches the known formulas: (3^k - 3) / 2 coins either way, 3^k one way, one more with a spare', () => {
    for (let n = 3; n <= 40; n++) {
      const k = (x: number) => { let w = 0; while (x > 3 ** w) w++; return w }
      expect(parOf({ n }), `${n}`).toBe(k(2 * n + 3))
      expect(parOf({ n, spare: 1 }), `${n}+1`).toBe(k(2 * n + 1))
      expect(parOf({ n, fake: 'heavy' }), `${n}h`).toBe(k(n))
    }
  })
  it('has 20+ levels, each with its true fewest weighings, the classic included', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(20)
    for (const [i, l] of LEVELS.entries()) expect(parOf(l), `level ${i + 1}`).toBe(l.par)
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].par!).toBeGreaterThanOrEqual(LEVELS[i - 1].par!)
    expect(LEVELS.find((l) => l.name === 'The twelve coins')).toMatchObject({ n: 12, par: 3 })
  })
  it('hints a weighing that keeps the worst case within the fewest, all the way to the answer', () => {
    for (const l of LEVELS) expect(playHints(l), `${l.n}`).toBe(l.par)
    // From a poor start (one against one on twelve), the hint still does the best possible from there.
    const lv: Level = { n: 12 }
    const p = after(startPoss(lv), [0], [1], 0)
    const k = need(countsOf(p))
    const w = hintFrom(lv, p)!
    for (const tip of [1, 0, -1] as Tip[]) expect(need(countsOf(after(p, w.left, w.right, tip)))).toBeLessThanOrEqual(k - 1)
  })
})

describe('Twelve Coins daily', () => {
  it('is the same all day, with more coins and weighings at the weekend', () => {
    expect(dailyLevel('2027-01-04', 0)).toEqual(dailyLevel('2027-01-04', 0))
    const avg = (w: number) => {
      let sum = 0
      for (let d = 1; d <= 28; d++) { const l = dailyLevel(`2027-02-${String(d).padStart(2, '0')}`, w); expect(l.par).toBe(parOf(l)); sum += l.par! }
      return sum / 28
    }
    const a = [0, 1, 2, 3, 4, 5, 6].map(avg)
    expect(a[0]).toBeLessThan(a[2])
    expect(a[2]).toBeLessThanOrEqual(a[4])
    expect(a[4]).toBeLessThan(a[6])
    expect(a[0]).toBeLessThan(a[5])
  })
})
