// Twelve Coins (the fake-coin puzzle that became famous in the 1940s): one coin is fake, heavier or
// lighter. A balance compares two pans. The game plays the fake adversarially: it keeps every answer
// that fits the weighings so far and tips each weighing whichever way keeps the most alive, so only
// a plan that always works can name the fake.
import { seededRandom } from '../../shell/daily'

export type Level = {
  /** Coins that might be fake, numbered 1..n. */
  n: number
  /** Extra coins known to be genuine (drawn apart), usually 0 or 1. */
  spare?: number
  /** What the level tells you about the fake: heavier, lighter, or (default) either. */
  fake?: 'heavy' | 'light'
  name?: string
  /** The fewest weighings that always find it (proved by the tests). */
  par?: number
}

/** Every answer still possible: coin i might be heavy (h[i]) and/or light (l[i]). */
export type Poss = { h: boolean[]; l: boolean[] }
/** Left pan heavier (1), balanced (0), right pan heavier (-1). */
export type Tip = 1 | 0 | -1
export type Weighing = { left: number[]; right: number[]; tip: Tip }

export const total = (lv: Level) => lv.n + (lv.spare ?? 0)
export function startPoss(lv: Level): Poss {
  const t = total(lv)
  return {
    h: Array.from({ length: t }, (_, i) => i < lv.n && lv.fake !== 'light'),
    l: Array.from({ length: t }, (_, i) => i < lv.n && lv.fake !== 'heavy'),
  }
}
export const countOf = (p: Poss) => p.h.filter(Boolean).length + p.l.filter(Boolean).length

/** Which answers fit when the pans hold `left` and `right` and the scale shows `tip`. */
export function after(p: Poss, left: number[], right: number[], tip: Tip): Poss {
  const side = (i: number) => (left.includes(i) ? 1 : right.includes(i) ? -1 : 0)
  return {
    h: p.h.map((v, i) => v && side(i) === tip),
    l: p.l.map((v, i) => v && -side(i) === tip),
  }
}
export function possAfter(lv: Level, ws: Weighing[]): Poss {
  return ws.reduce((p, w) => after(p, w.left, w.right, w.tip), startPoss(lv))
}

// ——— The class view: what matters is only how many coins are in each state of knowledge ———

/** u: could be heavy or light; h: only heavy; l: only light; g: known genuine. */
export type Counts = { u: number; h: number; l: number; g: number }
export function countsOf(p: Poss): Counts {
  let u = 0, h = 0, l = 0, g = 0
  p.h.forEach((ph, i) => { const pl = p.l[i]; if (ph && pl) u++; else if (ph) h++; else if (pl) l++; else g++ })
  return { u, h, l, g }
}
/** A weighing as numbers of each kind of coin on each pan (genuine coins pad the shorter pan). */
export type Plan = { u1: number; h1: number; l1: number; g1: number; u2: number; h2: number; l2: number; g2: number }

/** The three states a plan can lead to: left heavier, balanced, right heavier. */
export function outcomes(c: Counts, w: Plan): [Counts, Counts, Counts] {
  const t = c.u + c.h + c.l + c.g
  const mk = (u: number, h: number, l: number): Counts => ({ u, h, l, g: t - u - h - l })
  return [
    mk(0, w.u1 + w.h1, w.u2 + w.l2),
    mk(c.u - w.u1 - w.u2, c.h - w.h1 - w.h2, c.l - w.l1 - w.l2),
    mk(0, w.u2 + w.h2, w.u1 + w.l1),
  ]
}
const size = (c: Counts) => 2 * c.u + c.h + c.l
const pow3 = (k: number) => 3 ** k

/** Numbers 0..max, the ones nearest `aim` first (a good plan splits things in three). */
function near(max: number, aim: number): number[] {
  const out: number[] = []
  const a = Math.max(0, Math.min(max, Math.round(aim)))
  for (let d = 0; out.length <= max; d++) {
    if (a - d >= 0 && d > 0) out.push(a - d)
    if (a + d <= max) out.push(a + d)
  }
  return out
}

const memo = new Map<string, Plan | false>()
/**
 * A plan that finishes from `c` within `k` more weighings whatever the scale shows (true if it's
 * already finished), or false if there is none. A full search over plans, remembered.
 */
export function planWithin(c: Counts, k: number): Plan | true | false {
  const n = size(c)
  if (n <= 1) return true
  if (k <= 0 || n > pow3(k)) return false
  const key = `${c.u},${c.h},${c.l},${c.g},${k}`
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const cap = pow3(k - 1)
  let found: Plan | false = false
  search: for (const u1 of near(c.u, c.u / 3)) for (const u2 of near(c.u - u1, u1)) {
    if (u2 > u1) continue // swapping the pans changes nothing
    for (const h1 of near(c.h, c.h / 3)) for (const h2 of near(c.h - h1, h1)) for (const l1 of near(c.l, c.l / 3)) for (const l2 of near(c.l - l1, l1)) {
      const a = u1 + h1 + l1, b = u2 + h2 + l2
      if (a + b === 0 || Math.abs(a - b) > c.g) continue
      const w: Plan = { u1, h1, l1, g1: Math.max(0, b - a), u2, h2, l2, g2: Math.max(0, a - b) }
      const outs = outcomes(c, w)
      if (outs.some((o) => size(o) > cap)) continue
      if (outs.every((o) => planWithin(o, k - 1) !== false)) { found = w; break search }
    }
  }
  memo.set(key, found)
  return found
}

/** The fewest weighings that always finish from here. */
export function need(c: Counts): number {
  for (let k = 0; k < 12; k++) if (planWithin(c, k) !== false) return k
  return Infinity
}
export const parOf = (lv: Level) => need(countsOf(startPoss(lv)))

/**
 * How the scale answers: the way that keeps the most answers alive (then the one that needs the
 * most weighings to finish; then balanced, left, right). So luck never helps.
 */
export function answer(p: Poss, left: number[], right: number[]): Tip {
  let best: Tip = 0, bestKey = [-1, -1]
  for (const tip of [0, 1, -1] as Tip[]) {
    const q = after(p, left, right, tip)
    const k = [countOf(q), need(countsOf(q))]
    if (k[0] > bestKey[0] || (k[0] === bestKey[0] && k[1] > bestKey[1])) { best = tip; bestKey = k }
  }
  return best
}

/** The coin and direction, when only one answer is left. */
export function known(p: Poss): { coin: number; heavy: boolean } | null {
  if (countOf(p) !== 1) return null
  const coin = p.h.findIndex(Boolean)
  return coin >= 0 ? { coin, heavy: true } : { coin: p.l.findIndex(Boolean), heavy: false }
}

/** An answer that fits everything so far but isn't the one named (for when a guess is too early). */
export function another(p: Poss, coin: number, heavy: boolean): { coin: number; heavy: boolean } | null {
  for (let i = 0; i < p.h.length; i++) {
    if (p.h[i] && !(i === coin && heavy)) return { coin: i, heavy: true }
    if (p.l[i] && !(i === coin && !heavy)) return { coin: i, heavy: false }
  }
  return null
}

/**
 * A weighing for the hint: real coins for the best plan from here (it finishes in the fewest
 * weighings that are still possible). Prefers the spare and other cleared coins as padding.
 */
export function hintFrom(lv: Level, p: Poss): { left: number[]; right: number[] } | null {
  const c = countsOf(p)
  const k = need(c)
  const plan = planWithin(c, k)
  if (plan === true || plan === false) return null
  const pools = { u: [] as number[], h: [] as number[], l: [] as number[], g: [] as number[] }
  p.h.forEach((ph, i) => { const pl = p.l[i]; (ph && pl ? pools.u : ph ? pools.h : pl ? pools.l : pools.g).push(i) })
  pools.g.sort((a, b) => (b >= lv.n ? 1 : 0) - (a >= lv.n ? 1 : 0) || a - b) // the spare first
  const take = (pool: number[], k2: number) => pool.splice(0, k2)
  const left = [...take(pools.u, plan.u1), ...take(pools.h, plan.h1), ...take(pools.l, plan.l1), ...take(pools.g, plan.g1)]
  const right = [...take(pools.u, plan.u2), ...take(pools.h, plan.h2), ...take(pools.l, plan.l2), ...take(pools.g, plan.g2)]
  return { left: left.sort((a, b) => a - b), right: right.sort((a, b) => a - b) }
}

const lv = (n: number, more: Partial<Level> = {}): Level => ({ n, ...more })
/** Each level's fewest weighings (proved by the tests with a full search). */
const PARS = [1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4]
/** The levels, easiest first. */
export const LEVELS: Level[] = ([
  lv(3, { fake: 'heavy', name: 'Three coins' }),
  lv(3, { fake: 'light' }),
  lv(4, { fake: 'heavy' }),
  lv(5, { fake: 'heavy' }),
  lv(3, { name: 'Heavier or lighter?' }),
  lv(6, { fake: 'light' }),
  lv(8, { fake: 'heavy' }),
  lv(9, { fake: 'heavy', name: 'Nine coins' }),
  lv(4, { spare: 1, name: 'Four and a spare' }),
  lv(5),
  lv(12, { fake: 'heavy' }),
  lv(6),
  lv(18, { fake: 'light' }),
  lv(8),
  lv(26, { fake: 'heavy' }),
  lv(10),
  lv(27, { fake: 'light' }),
  lv(12, { name: 'The twelve coins' }),
  lv(13, { spare: 1, name: 'Thirteen and a spare' }),
  lv(13),
  lv(20),
  lv(30, { fake: 'heavy' }),
  lv(39, { name: 'Thirty-nine' }),
  lv(40, { spare: 1, name: 'Forty and a spare' }),
] as Level[]).map((l, i) => ({ ...l, par: PARS[i] }))

// ——— Today's puzzle ———

/** Monday to Sunday: [coins from, to, spare, fake], one picked by the seed. */
const DAILY: [number, number, number, Level['fake']][][] = [
  [[4, 9, 0, 'heavy'], [4, 9, 0, 'light']],
  [[3, 3, 0, undefined], [4, 4, 1, undefined], [10, 16, 0, 'heavy']],
  [[10, 27, 0, 'heavy'], [10, 27, 0, 'light'], [5, 7, 0, undefined]],
  [[5, 9, 0, undefined], [10, 27, 0, 'light']],
  [[9, 12, 0, undefined], [10, 13, 1, undefined]],
  [[13, 20, 0, undefined], [28, 40, 0, 'heavy'], [28, 40, 0, 'light']],
  [[14, 30, 0, undefined], [31, 39, 0, undefined], [28, 40, 1, undefined]],
]
export function dailyLevel(seed: string, weekday: number): Level {
  const r = seededRandom(`twelve-coins:${seed}`)
  const opts = DAILY[weekday]
  const [a, b, spare, fake] = opts[Math.floor(r() * opts.length)]
  const l: Level = { n: a + Math.floor(r() * (b - a + 1)), ...(spare ? { spare } : {}), ...(fake ? { fake } : {}) }
  return { ...l, par: parOf(l) }
}
