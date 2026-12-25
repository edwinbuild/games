// "The same puzzle for everyone" must hold in every browser. Browsers sort with different
// algorithms, so a shuffle done by sorting with a random comparison gives each its own puzzle.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dateKey, shuffled, seededRandom } from '../shell/daily'
import { puzzleFor as beam } from './balance-beam/beam'
import { puzzleFor as garden } from './garden-path/path'
import { dayFor as paint, recipeFor } from './paint-mix/mix'
import { boardFor as pipes } from './pipe-turn/pipes'
import { rulesFor } from './rule-stack/rules'
import { dailyBox } from './secret-box/box'
import { graphFor } from './untangle-lights/graph'

const DAILY: Record<string, (seed: string) => unknown> = {
  'balance-beam': beam,
  'garden-path': garden,
  'paint-mix': (s) => [paint(s), paint(s, 1), recipeFor(s)],
  'pipe-turn': pipes,
  'rule-stack': (s) => { const x = rulesFor(s); return [x.rules.map((r) => r.id), x.hidden] },
  'secret-box': (s) => dailyBox(seededRandom(`secret-box:${s}`), 4),
  'untangle-lights': graphFor,
}
const DAYS = Array.from({ length: 40 }, (_, i) => dateKey(new Date(2026, 11, 27 + i)))

/** Another correct, stable sort that compares in a different order from this engine's own. */
function otherSort(this: unknown[], cmp: (a: unknown, b: unknown) => number = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)) {
  for (let end = this.length - 1; end > 0; end--) {
    for (let i = 0; i < end; i++) if (cmp(this[i], this[i + 1]) > 0) [this[i], this[i + 1]] = [this[i + 1], this[i]]
  }
  return this
}

afterEach(() => { vi.restoreAllMocks(); vi.resetModules() })

describe('the same puzzle in every browser', () => {
  for (const [game, make] of Object.entries(DAILY)) {
    it(`${game} doesn't depend on how the browser sorts`, () => {
      const here = DAYS.map((d) => JSON.stringify(make(d)))
      vi.spyOn(Array.prototype, 'sort').mockImplementation(otherSort as never)
      const there = DAYS.map((d) => JSON.stringify(make(d)))
      vi.restoreAllMocks()
      expect(there).toEqual(here)
    }, 60_000)
  }
  it("odd-pick's questions don't depend on how the browser sorts", async () => {
    const here = JSON.stringify((await import('./odd-pick/questions')).YEAR)
    vi.resetModules()
    vi.spyOn(Array.prototype, 'sort').mockImplementation(otherSort as never)
    const there = JSON.stringify((await import('./odd-pick/questions')).YEAR)
    vi.restoreAllMocks()
    expect(there).toBe(here)
  })
  it('no game shuffles by sorting with a random comparison', () => {
    const files = import.meta.glob(['./**/*.ts', './**/*.tsx', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    expect(Object.keys(files).length).toBeGreaterThan(50)
    const bad = Object.entries(files).filter(([, s]) => /\.sort\(\s*(\(\s*\)|\w+|\([\w\s,]*\))\s*=>[^\n]*?(\br\(\)|\brnd\(\)|random\(\))\s*-/.test(s)).map(([f]) => f)
    expect(bad).toEqual([])
  })
  it('shuffles fairly, without touching the original', () => {
    const r = seededRandom('fair'), first = [0, 0, 0, 0], xs = [0, 1, 2, 3]
    for (let i = 0; i < 8000; i++) { const s = shuffled(xs, r); expect([...s].sort()).toEqual(xs); first[s[0]]++ }
    expect(xs).toEqual([0, 1, 2, 3])
    for (const n of first) expect(Math.abs(n - 2000)).toBeLessThan(200)
  })
})
