// River crossing puzzles (a collection attributed to Alcuin of York, about 800 AD, already has the
// wolf, goat and cabbage): everyone starts on the near bank and must reach the far one in a small
// boat. Each level is a rule set written as data, and one checker applies every rule set.
// A position is a bit mask of who is on the far bank, the side the boat is on, and (for the
// torch-and-bridge levels) the minutes used so far.
import { seededRandom } from '../../shell/daily'

export type Char = {
  /** Unique within the level. */
  id: string
  name: string
  icon: string
  /** A group the rules talk about ("bear", "explorer"); defaults to the id. */
  kind?: string
  /** Can row (or, on the bridge, carry the torch)? Default yes. */
  row?: boolean
  /** Weight, for boats that carry a load rather than a number of seats. */
  w?: number
  /** Minutes to cross the bridge. */
  t?: number
  /** A colour band that pairs characters (0, 1, 2, ...). */
  team?: number
}

export type Rule =
  /** `a` must never be with `b` unless one of `unless` is there too (bank or boat). */
  | { k: 'eat'; a: string; b: string; unless: string[]; say: string }
  /** Wherever there is any `few`, the `many` may not outnumber them. */
  | { k: 'outnumber'; few: string; many: string; say: string }

export type Level = {
  name?: string
  /** One line saying what's going on. */
  story: string
  chars: Char[]
  /** How many fit in the boat (or on the bridge at once). */
  seats: number
  /** The most weight the boat carries, if it goes by weight. */
  load?: number
  rules: Rule[]
  /** A bridge with one torch that lasts this many minutes (instead of a boat). */
  torch?: number
  /** The fewest crossings. */
  par?: number
}

export type State = { m: number; b: 0 | 1; t: number }
export const startOf = (): State => ({ m: 0, b: 0, t: 0 })
export const full = (l: Level) => (1 << l.chars.length) - 1
export const isDone = (l: Level, s: State) => s.m === full(l)

const is = (c: Char, x: string) => c.id === x || (c.kind ?? c.id) === x
const members = (l: Level, mask: number) => l.chars.filter((_, i) => mask & (1 << i))
export const bitsOf = (mask: number) => { let n = 0; for (let x = mask; x; x &= x - 1) n++; return n }

/** Who is on the boat's side and could get in. */
export const boatSide = (l: Level, s: State) => (s.b ? s.m : full(l) & ~s.m)

/** Can this group get in the boat at all (seats and weight)? */
export function fits(l: Level, group: number): boolean {
  if (bitsOf(group) > l.seats) return false
  if (l.load != null && members(l, group).reduce((a, c) => a + (c.w ?? 1), 0) > l.load) return false
  return true
}
export const hasRower = (l: Level, group: number) => members(l, group).some((c) => c.row !== false)
/** Minutes the group takes on the bridge: the slowest one's pace. */
export const pace = (l: Level, group: number) => Math.max(0, ...members(l, group).map((c) => c.t ?? 0))

export type Broken = { rule: Rule | null; where: 'near' | 'far' | 'boat'; who: number; say: string }

/** The first rule a group of characters breaks, and who is involved (as a mask). */
export function breaks(l: Level, mask: number): { rule: Rule; who: number } | null {
  const cs = members(l, mask)
  const pick = (f: (c: Char) => boolean) => l.chars.reduce((a, c, i) => (mask & (1 << i) && f(c) ? a | (1 << i) : a), 0)
  for (const r of l.rules) {
    if (r.k === 'eat') {
      if (cs.some((c) => is(c, r.a)) && cs.some((c) => is(c, r.b)) && !cs.some((c) => r.unless.some((u) => is(c, u)))) {
        return { rule: r, who: pick((c) => is(c, r.a) || is(c, r.b)) }
      }
    } else {
      const few = cs.filter((c) => is(c, r.few)).length
      const many = cs.filter((c) => is(c, r.many)).length
      if (few > 0 && many > few) return { rule: r, who: pick((c) => is(c, r.few) || is(c, r.many)) }
    }
  }
  return null
}

/**
 * Sends `group` across. Returns the new position, or what went wrong (a rule broken on a bank or
 * in the boat, or the torch burning out). It doesn't check seats, weight or rowers: the board stops
 * those before anyone sets off.
 */
export function cross(l: Level, s: State, group: number): { ok: true; s: State } | { ok: false; broken: Broken } {
  const t = s.t + (l.torch != null ? pace(l, group) : 0)
  if (l.torch != null && t > l.torch) return { ok: false, broken: { rule: null, where: 'boat', who: group, say: `The torch would burn out: that walk takes ${pace(l, group)} minutes and only ${l.torch - s.t} are left.` } }
  const m = s.m ^ group
  const near = full(l) & ~m
  for (const [where, mask] of [['boat', group], ['near', near], ['far', m]] as const) {
    const b = breaks(l, mask)
    if (b) return { ok: false, broken: { rule: b.rule, where, who: b.who, say: b.rule.say } }
  }
  return { ok: true, s: { m, b: s.b ? 0 : 1, t } }
}

/** Every group that may set off from here (fits, has a rower). */
export function groups(l: Level, s: State): number[] {
  const side = boatSide(l, s)
  const out: number[] = []
  for (let g = side; g; g = (g - 1) & side) if (fits(l, g) && hasRower(l, g)) out.push(g)
  return out
}

const keyOf = (s: State) => (s.t * 2 + s.b) * 65536 + s.m

/**
 * The fewest crossings from `s` to everyone across, and the groups to send on one shortest way
 * (searching every position, nearest first). Null if it can't be done from here.
 */
export function solve(l: Level, s: State = startOf()): { moves: number; path: number[] } | null {
  if (isDone(l, s)) return { moves: 0, path: [] }
  const prev = new Map<number, [number, number, State]>()
  const seen = new Set([keyOf(s)])
  let frontier = [s]
  while (frontier.length) {
    const next: State[] = []
    for (const cur of frontier) {
      for (const g of groups(l, cur)) {
        const r = cross(l, cur, g)
        if (!r.ok) continue
        const k = keyOf(r.s)
        if (seen.has(k)) continue
        seen.add(k)
        prev.set(k, [keyOf(cur), g, cur])
        if (isDone(l, r.s)) {
          const path = [g]
          let at = cur
          while (keyOf(at) !== keyOf(s)) { const p = prev.get(keyOf(at))!; path.unshift(p[1]); at = p[2] }
          return { moves: path.length, path }
        }
        next.push(r.s)
      }
    }
    frontier = next
  }
  return null
}

/** The group to send next on a shortest way from here (null when done or stuck). */
export function hintFrom(l: Level, s: State): number | null {
  return solve(l, s)?.path[0] ?? null
}

/** Names of a group, as "the farmer and the goat". */
export function namesOf(l: Level, group: number): string {
  const ns = members(l, group).map((c) => `the ${c.name}`)
  return ns.length < 2 ? ns.join('') : `${ns.slice(0, -1).join(', ')} and ${ns.at(-1)}`
}

// ——— The cast and the rule sets ———

const C = (id: string, name: string, icon: string, more: Partial<Char> = {}): Char => ({ id, name, icon, ...more })
const eat = (a: string, b: string, unless: string[], say: string): Rule => ({ k: 'eat', a, b, unless, say })

/** A farmer and things that eat each other: each pair [a, b, verb] needs the farmer by. */
export function farm(name: string | undefined, story: string, cast: Char[], pairs: [string, string, string][], seats = 2, keeper = ['farmer']): Level {
  const n = (id: string) => cast.find((c) => c.id === id)!.name
  return {
    name, story, seats, chars: cast,
    rules: pairs.map(([a, b, v]) => eat(a, b, keeper, `The ${n(a)} would ${v} the ${n(b)} with no ${keeper[0]} there!`)),
  }
}
const farmer = (i = 0) => C(i ? `farmer${i}` : 'farmer', i ? `farmer ${i}` : 'farmer', '🧑‍🌾', { kind: 'farmer', team: i ? i - 1 : undefined })
const animal = (id: string, name: string, icon: string) => C(id, name, icon, { row: false })

/** Explorers and bears: the bears may never outnumber the explorers where there are explorers. */
export function camp(n: number, bears: number, seats: number, rowingBears = bears): Level {
  const chars = [
    ...Array.from({ length: n }, (_, i) => C(`e${i}`, `explorer ${i + 1}`, '🧭', { kind: 'explorer' })),
    ...Array.from({ length: bears }, (_, i) => C(`b${i}`, i < rowingBears ? `bear ${i + 1}` : `bear ${i + 1} (can’t row)`, '🐻', { kind: 'bear', row: i < rowingBears })),
  ]
  return {
    story: `${n} explorers and ${bears} bears, and a boat for ${seats}.${rowingBears < bears ? ` Only ${rowingBears === 1 ? 'one bear knows' : `${rowingBears} bears know`} how to row.` : ''}`,
    chars, seats,
    rules: [{ k: 'outnumber', few: 'explorer', many: 'bear', say: 'The bears would outnumber the explorers!' }],
  }
}

const TEAM = ['red', 'blue', 'green', 'gold', 'purple', 'white']
/** Knights and their squires: a squire may not be with another knight unless their own knight is there. */
export function court(n: number, seats: number): Level {
  const chars: Char[] = []
  for (let i = 0; i < n; i++) chars.push(C(`k${i}`, `${TEAM[i]} knight`, '🛡️', { kind: 'knight', team: i }), C(`s${i}`, `${TEAM[i]} squire`, '🎒', { kind: 'squire', team: i }))
  const rules: Rule[] = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
    rules.push(eat(`s${i}`, `k${j}`, [`k${i}`], `The ${TEAM[i]} squire can’t be with the ${TEAM[j]} knight unless the ${TEAM[i]} knight is there!`))
  }
  return { story: `${n} knights and their squires, and a boat for ${seats}. A squire may never be with another knight unless their own knight is there too (bank or boat).`, chars, seats, rules }
}

/** A family crossing a narrow bridge at night with one torch. */
export function bridge(times: number[], limit: number, name?: string): Level {
  const icons = ['🧒', '🧑', '🧔', '🧓', '👵', '👴']
  const sorted = [...times].sort((a, b) => a - b)
  return {
    name,
    story: `A narrow bridge at night, one torch, and ${limit} minutes before it burns out. At most two can cross at once, at the slower one’s pace, and someone must bring the torch back.`,
    chars: sorted.map((t, i) => C(`p${i}`, `walker who takes ${t} ${t === 1 ? 'minute' : 'minutes'}`, icons[i % icons.length], { t })),
    seats: 2, torch: limit, rules: [],
  }
}

/** Soldiers and two children: the boat holds the two children or one soldier. */
export function ferry(soldiers: number): Level {
  return {
    story: `${soldiers === 1 ? 'A soldier' : `${soldiers} soldiers`} and two children, and a small boat that holds the two children or one soldier.`,
    chars: [
      C('c0', 'child 1', '🧒', { kind: 'child', w: 1 }), C('c1', 'child 2', '🧒', { kind: 'child', w: 1 }),
      ...Array.from({ length: soldiers }, (_, i) => C(`x${i}`, `soldier ${i + 1}`, '💂', { kind: 'soldier', w: 2 })),
    ],
    seats: 2, load: 2, rules: [],
  }
}

/** Two grown-ups and children: the boat holds one grown-up's weight. */
export function family(kids: number, name?: string): Level {
  return {
    name,
    story: `Two grown-ups and ${kids} children. The boat carries one grown-up or two children, no more.`,
    chars: [
      C('a0', 'grown-up 1', '🧑', { kind: 'adult', w: 2 }), C('a1', 'grown-up 2', '🧑‍🦱', { kind: 'adult', w: 2 }),
      ...Array.from({ length: kids }, (_, i) => C(`c${i}`, `child ${i + 1}`, '🧒', { kind: 'child', w: 1 })),
    ],
    seats: 2, load: 2, rules: [],
  }
}

/** A guard, a pickpocket and traders: the pickpocket may not be with a trader unless the guard is there. */
export function market(traders: number, seats: number, thiefRows = false, story?: string): Level {
  const icons = ['🧑‍🍳', '🧑‍🔧', '🧑‍🎨', '🧑‍🏫', '🧑‍💼']
  const jobs = ['baker', 'smith', 'painter', 'teacher', 'clerk']
  return {
    story: story ?? `A guard, a pickpocket and ${traders} traders, and a boat for ${seats}. The pickpocket may never be with a trader unless the guard is there.${thiefRows ? '' : ' The pickpocket can’t row.'}`,
    chars: [
      C('guard', 'guard', '💂'), C('thief', 'pickpocket', '🦹', { row: thiefRows }),
      ...Array.from({ length: traders }, (_, i) => C(`t${i}`, jobs[i], icons[i], { kind: 'trader' })),
    ],
    seats,
    rules: [eat('thief', 'trader', ['guard'], 'The pickpocket would rob the trader with no guard there!')],
  }
}

const W = animal('wolf', 'wolf', '🐺'), G = animal('goat', 'goat', '🐐'), K = animal('cabbage', 'cabbage', '🥬')
const D = animal('dog', 'dog', '🐕'), Ca = animal('cat', 'cat', '🐈'), Mo = animal('mouse', 'mouse', '🐁'), Ch = animal('cheese', 'cheese', '🧀'), Ha = animal('hay', 'bale of hay', '🌾')
const F = animal('fox', 'fox', '🦊'), Go = animal('goose', 'goose', '🪿'), Co = animal('corn', 'sack of corn', '🌽')

const named = (name: string, l: Level): Level => ({ ...l, name })

/** Each level's fewest crossings (checked against the solver by the tests). */
const PARS = [1, 3, 5, 5, 5, 5, 5, 7, 7, 7, 7, 7, 9, 9, 9, 9, 9, 11, 11, 11, 9, 11, 13, 11, 13, 13]

/** The levels, easiest first. */
export const LEVELS: Level[] = ([
  farm('First crossing', 'A farmer and a goat, and a boat for two. Only the farmer can row.', [farmer(), G], []),
  farm('Goat and cabbage', 'A farmer, a goat and a cabbage. Only the farmer rows, and the boat takes the farmer and one more.', [farmer(), G, K], [['goat', 'cabbage', 'eat']]),
  named('The soldier’s ferry', ferry(1)),
  named('Two by two', camp(2, 2, 2)),
  bridge([1, 2, 5, 10], 17, 'The torch and the bridge'),
  named('Market day', market(2, 2)),
  named('Two knights', court(2, 2)),
  farm('Wolf, goat and cabbage', 'Alcuin’s puzzle: a farmer, a wolf, a goat and a cabbage. Only the farmer rows, with room for one more.', [farmer(), W, G, K], [['wolf', 'goat', 'eat'], ['goat', 'cabbage', 'eat']]),
  farm('Two farmers', 'Two farmers, a fox, a goose and a sack of corn, and a boat for two. Only the farmers row.', [farmer(1), farmer(2), F, Go, Co], [['fox', 'goose', 'eat'], ['goose', 'corn', 'eat']]),
  named('Three and two', camp(3, 2, 2)),
  named('Busy market', market(3, 2)),
  bridge([1, 3, 6, 8, 12], 30, 'Five on the bridge'),
  family(2, 'Alcuin’s family'),
  named('Two soldiers', ferry(2)),
  named('A bigger boat', camp(4, 4, 3)),
  named('Four knights', court(4, 3)),
  named('Market crowd', market(4, 2)),
  named('Explorers and bears', camp(3, 3, 2)),
  named('Three knights', court(3, 2)),
  family(3, 'Family of five'),
  bridge([1, 2, 5, 7, 10, 12], 31, 'Six on the bridge'),
  named('Five traders', market(5, 2)),
  named('Three soldiers', ferry(3)),
  named('Five knights', court(5, 3)),
  named('One oar among ten', camp(5, 5, 3, 1)),
  named('The rowing bear', camp(3, 3, 2, 1)),
] as Level[]).map((l, i) => ({ ...l, par: PARS[i] }))

/** A level's name: its own, or a short summary of its cast. */
export function nameOf(l: Level): string {
  if (l.name) return l.name
  const by = (k: string) => l.chars.filter((c) => (c.kind ?? c.id) === k).length
  if (l.torch != null) return `${l.chars.length} on the bridge`
  if (by('bear')) return `${by('explorer')} explorers, ${by('bear')} bears`
  if (by('knight')) return `${by('knight')} knights`
  if (by('soldier')) return `${by('soldier')} soldier${by('soldier') > 1 ? 's' : ''}`
  if (by('adult')) return `Family of ${l.chars.length}`
  if (by('trader')) return `Market, ${by('trader')} traders`
  return `The farmer’s crossing`
}

// ——— Today's puzzle ———

/** Rule sets for each weekday, Monday first: gentle at the start of the week, long at the weekend. */
const DAILY: ((r: () => number) => Level)[][] = [
  [(r) => farmDaily(r), () => camp(2, 2, 2), (r) => bridgeDaily(r, 4), () => ferry(1), () => market(2, 2), () => court(2, 2)],
  [(r) => farmDaily(r), () => market(3, 2), () => camp(3, 2, 2), (r) => bridgeDaily(r, 4), () => farm(undefined, LEVELS[8].story, LEVELS[8].chars, [['fox', 'goose', 'eat'], ['goose', 'corn', 'eat']])],
  [() => family(2), () => ferry(2), () => market(4, 2), () => camp(4, 4, 3), (r) => bridgeDaily(r, 5)],
  [() => camp(3, 3, 2), () => court(3, 2), () => court(4, 3), (r) => bridgeDaily(r, 5), () => market(4, 2)],
  [() => family(3), () => camp(5, 5, 3), () => market(5, 2), () => court(3, 2), (r) => bridgeDaily(r, 6)],
  [() => camp(3, 3, 2, 1), () => ferry(3), () => court(5, 3), () => camp(5, 5, 3, 2), () => family(3)],
  [() => camp(3, 3, 2, 1), () => camp(5, 5, 3, 1), () => family(4), () => ferry(3), () => court(5, 3)],
]

/** A farmer and a food chain of animals picked from the seed. */
function farmDaily(r: () => number): Level {
  const chains = [[W, G, K], [D, Ca, Mo], [Ca, Mo, Ch], [F, Go, Co], [W, G, Ha]]
  const verbs: Record<string, string> = { wolf: 'eat', goat: 'eat', dog: 'chase', cat: 'chase', mouse: 'nibble', fox: 'eat', goose: 'eat' }
  const chain = chains[Math.floor(r() * chains.length)]
  const pairs = chain.slice(0, -1).map((a, i) => [a.id, chain[i + 1].id, verbs[a.id]] as [string, string, string])
  return farm(undefined, `A farmer, ${chain.map((c) => `a ${c.name}`).join(', ')}, and a boat for the farmer and one more. Only the farmer rows.`, [farmer(), ...chain], pairs)
}

/** A bridge family with walking times from the seed; the torch lasts exactly the quickest possible. */
function bridgeDaily(r: () => number, n: number): Level {
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15]
  const times = new Set<number>([1])
  while (times.size < n) times.add(pool[1 + Math.floor(r() * (pool.length - 1))])
  const ts = [...times]
  return bridge(ts, fastest(ts))
}

/**
 * The fewest minutes for a bridge family (the classic two ways: the quickest walker brings the torch
 * back each time, or the two quickest go first so the two slowest can cross together).
 * Checked against a full search in the tests.
 */
export function fastest(times: number[]): number {
  const t = [...times].sort((a, b) => a - b)
  let total = 0, n = t.length
  while (n > 3) {
    total += Math.min(t[0] + 2 * t[1] + t[n - 1], 2 * t[0] + t[n - 2] + t[n - 1])
    n -= 2
  }
  if (n === 3) total += t[0] + t[1] + t[2]
  else if (n === 2) total += t[1]
  else total += t[0]
  return total
}

export function dailyLevel(seed: string, weekday: number): Level {
  const r = seededRandom(`river-crossing:${seed}`)
  const pool = DAILY[weekday]
  const l = pool[Math.floor(r() * pool.length)](r)
  return { ...l, par: solve(l)?.moves }
}
