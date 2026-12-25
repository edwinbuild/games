// Matchstick puzzles, the parlour kind: matches lie on the edges of a grid (make so many squares)
// or as seven-segment digits and signs (make the sum true). Every place a match can lie is a
// "slot"; a position is which slots hold a match, as a string of 0s and 1s.
// "Move k matches" counts matches away from where they started (moving one match twice is still
// one match moved; putting it back frees it again), the way the puzzle is played on a table.

export type Slot = { x: number; y: number; v: boolean; len: number; fixed?: boolean; name: string }
export type Kind = 'sq' | 'rm' | 'eq' // move to make squares, remove to leave squares, move to fix a sum
export type Level = { kind: Kind; w: number; h: number; start: string; k: number; n: number; eq?: string; name?: string }
export type Layout = { slots: Slot[]; width: number; height: number; squares?: number[][] }

// ---------- Squares ----------

/** Edge numbering on a w×h grid: across edges row by row (w per line, h+1 lines), then upright ones. */
export const across = (w: number, x: number, y: number) => y * w + x
export const upright = (w: number, h: number, x: number, y: number) => w * (h + 1) + y * (w + 1) + x
export const edgeCount = (w: number, h: number) => w * (h + 1) + (w + 1) * h

/** Every square of every size on the grid, as the edges round it. */
export function squaresOf(w: number, h: number): number[][] {
  const out: number[][] = []
  for (let s = 1; s <= Math.min(w, h); s++) for (let y = 0; y + s <= h; y++) for (let x = 0; x + s <= w; x++) {
    const e: number[] = []
    for (let i = 0; i < s; i++) e.push(across(w, x + i, y), across(w, x + i, y + s), upright(w, h, x, y + i), upright(w, h, x + s, y + i))
    out.push(e)
  }
  return out
}

function gridLayout(w: number, h: number): Layout {
  const slots: Slot[] = []
  for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) slots.push({ x, y, v: false, len: 1, name: `lying across, row ${y + 1}, column ${x + 1}` })
  for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) slots.push({ x, y, v: true, len: 1, name: `standing up, row ${y + 1}, column ${x + 1}` })
  return { slots, width: w, height: h, squares: squaresOf(w, h) }
}

const on = (s: string, i: number) => s.charCodeAt(i) === 49

/** The squares made (indexes into layout.squares) and whether every match is part of one. */
export function squaresIn(lay: Layout, s: string): { count: number; loose: number } {
  const covered = new Uint8Array(s.length)
  let count = 0
  for (const sq of lay.squares!) if (sq.every((e) => on(s, e))) { count++; for (const e of sq) covered[e] = 1 }
  let loose = 0
  for (let i = 0; i < s.length; i++) if (on(s, i) && !covered[i]) loose++
  return { count, loose }
}

// ---------- Equations ----------

// Seven segments: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle.
export const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f]
const DIGIT_OF = new Map(DIGITS.map((m, d) => [m, d]))
const SEG: [number, number, boolean, string][] = [[0, 0, false, 'top'], [1, 0, true, 'top right'], [1, 1, true, 'bottom right'], [0, 2, false, 'bottom'], [0, 1, true, 'bottom left'], [0, 0, true, 'top left'], [0, 1, false, 'middle']]
const STEP = 1.55 // from one character to the next

/** Slots for an equation such as "6+4=4": seven per digit, two per + or − (across and upright), and a fixed = sign. */
function eqLayout(eq: string): { lay: Layout; start: string } {
  const slots: Slot[] = []
  let bits = ''
  ;[...eq].forEach((ch, ci) => {
    const x0 = ci * STEP
    const where = `character ${ci + 1}`
    if (/\d/.test(ch)) {
      const m = DIGITS[+ch]
      SEG.forEach(([x, y, v, nm], i) => { slots.push({ x: x0 + x, y, v, len: 1, name: `${nm} of ${where}` }); bits += (m >> i) & 1 })
    } else if (ch === '+' || ch === '-') {
      slots.push({ x: x0, y: 1, v: false, len: 1, name: `across of ${where}` }); bits += '1'
      slots.push({ x: x0 + 0.5, y: 0.5, v: true, len: 1, name: `upright of ${where}` }); bits += ch === '+' ? '1' : '0'
    } else {
      slots.push({ x: x0, y: 0.72, v: false, len: 1, fixed: true, name: 'top of the equals sign' }, { x: x0, y: 1.28, v: false, len: 1, fixed: true, name: 'bottom of the equals sign' })
      bits += '11'
    }
  })
  return { lay: { slots, width: (eq.length - 1) * STEP + 1, height: 2 }, start: bits }
}

/** Reads the matches back as text: digits, + and −, = ('?' where a character isn't one). */
export function readEq(eq: string, s: string): string {
  let i = 0, out = ''
  for (const ch of eq) {
    if (/\d/.test(ch)) {
      let m = 0
      for (let b = 0; b < 7; b++) if (on(s, i + b)) m |= 1 << b
      out += DIGIT_OF.get(m) ?? '?'
      i += 7
    } else if (ch === '+' || ch === '-') {
      out += on(s, i) ? (on(s, i + 1) ? '+' : '-') : '?'
      i += 2
    } else { out += '='; i += 2 }
  }
  return out
}

/** Whether a read equation is well formed (no '?', no leading zeros) and true. */
export function isTrue(text: string): boolean {
  if (text.includes('?')) return false
  const sides = text.split('=')
  if (sides.length !== 2) return false
  const val = (side: string) => {
    const parts = side.split(/([+-])/)
    let v = 0, sign = 1
    for (const p of parts) {
      if (p === '+') sign = 1
      else if (p === '-') sign = -1
      else { if (!p || (p.length > 1 && p[0] === '0')) return NaN; v += sign * Number(p) }
    }
    return v
  }
  const a = val(sides[0]), b = val(sides[1])
  return !Number.isNaN(a) && a === b
}

// ---------- Levels ----------

const B32 = '0123456789abcdefghijklmnopqrstuv'
export const packBits = (s: string) => { let o = ''; for (let i = 0; i < s.length; i += 5) o += B32[parseInt(s.slice(i, i + 5).padEnd(5, '0'), 2)]; return o }
export const unpackBits = (p: string, n: number) => [...p].map((c) => B32.indexOf(c).toString(2).padStart(5, '0')).join('').slice(0, n)

/**
 * A level from its short code: "e1:6+4=4" (move 1 to make the sum true), "q3:3x2:5:<bits>"
 * (move 3 to make 5 squares on a 3×2 grid), "r8:3x3:2:<bits>" (remove 8 to leave 2 squares).
 */
export function parseLevel(code: string, name?: string): Level {
  const [head, a, b, c] = code.split(':')
  const k = Number(head.slice(1))
  if (head[0] === 'e') return { kind: 'eq', w: 0, h: 0, start: eqLayout(a).start, k, n: 0, eq: a, name }
  const [w, h] = a.split('x').map(Number)
  return { kind: head[0] === 'r' ? 'rm' : 'sq', w, h, start: unpackBits(c, edgeCount(w, h)), k, n: Number(b), name }
}
export function codeOf(l: Level): string {
  if (l.kind === 'eq') return `e${l.k}:${l.eq}`
  return `${l.kind === 'rm' ? 'r' : 'q'}${l.k}:${l.w}x${l.h}:${l.n}:${packBits(l.start)}`
}

const layouts = new Map<string, Layout>()
export function layoutOf(l: Level): Layout {
  const key = l.kind === 'eq' ? l.eq! : `${l.w}x${l.h}`
  let lay = layouts.get(key)
  if (!lay) { lay = l.kind === 'eq' ? eqLayout(l.eq!).lay : gridLayout(l.w, l.h); layouts.set(key, lay) }
  return lay
}

/** How many matches are away from where they started (moved, or removed). */
export function used(l: Level, s: string): number {
  let n = 0
  for (let i = 0; i < s.length; i++) if (on(l.start, i) && !on(s, i)) n++
  return n
}

/** Whether the position solves the level. */
export function isSolved(l: Level, s: string): boolean {
  if (used(l, s) > l.k) return false
  if (l.kind === 'eq') return isTrue(readEq(l.eq!, s))
  if (l.kind === 'rm' && used(l, s) !== l.k) return false
  const { count, loose } = squaresIn(layoutOf(l), s)
  return count === l.n && loose === 0
}

/** The goal in words. */
export function goalText(l: Level): string {
  const m = l.k === 1 ? '1 match' : `${l.k} matches`
  if (l.kind === 'eq') return `Move ${m} to make the sum true`
  const sq = l.n === 1 ? '1 square' : `${l.n} squares`
  return l.kind === 'rm' ? `Take away ${m} to leave ${sq}` : `Move ${m} to make ${sq}`
}

// ---------- The solver ----------

const setBit = (s: string, i: number, v: string) => s.slice(0, i) + v + s.slice(i + 1)

/**
 * Every position that solves the level from its start (as 0/1 strings), and the fewest matches
 * any of them needs moved. Squares: every solution is the outline of exactly n squares, so it
 * tries every set of n squares on the grid. Sums: every way of moving up to k matches.
 */
export function solutions(l: Level): { all: string[]; fewest: number } {
  const lay = layoutOf(l)
  const all: string[] = []
  let fewest = Infinity
  if (l.kind === 'eq') {
    const ons: number[] = [], offs: number[] = []
    lay.slots.forEach((sl, i) => { if (!sl.fixed) (on(l.start, i) ? ons : offs).push(i) })
    const pick = (from: number[], j: number, at = 0, acc: number[] = [], out: number[][] = []): number[][] => {
      if (acc.length === j) { out.push(acc.slice()); return out }
      for (let i = at; i < from.length; i++) { acc.push(from[i]); pick(from, j, i + 1, acc, out); acc.pop() }
      return out
    }
    for (let j = 1; j <= l.k; j++) {
      const adds = pick(offs, j)
      for (const rem of pick(ons, j)) {
        let s0 = l.start
        for (const r of rem) s0 = setBit(s0, r, '0')
        for (const add of adds) {
          let s = s0
          for (const a of add) s = setBit(s, a, '1')
          if (isTrue(readEq(l.eq!, s))) { all.push(s); fewest = Math.min(fewest, j) }
        }
      }
    }
    return { all, fewest }
  }
  const sqs = lay.squares!
  const n = l.start.length
  const startOn = [...l.start].map((c) => c === '1')
  const m = startOn.filter(Boolean).length
  const size = l.kind === 'rm' ? m - l.k : m
  const union = new Uint8Array(n)
  let count = 0, off = 0 // matches in the union, and how many of them are where no match started
  const rec = (at: number, left: number) => {
    if (left === 0) {
      if (count !== size) return
      const s = Array.from(union, (u) => (u ? '1' : '0')).join('')
      if (squaresIn(lay, s).count !== l.n) return
      all.push(s)
      fewest = Math.min(fewest, l.kind === 'rm' ? l.k : off)
      return
    }
    for (let i = at; i <= sqs.length - left; i++) {
      const added: number[] = []
      for (const e of sqs[i]) if (!union[e]) { union[e] = 1; added.push(e); count++; if (!startOn[e]) off++ }
      if (count <= size && (l.kind === 'rm' ? off === 0 : off <= l.k)) rec(i + 1, left - 1)
      for (const e of added) { union[e] = 0; count--; if (!startOn[e]) off-- }
    }
  }
  rec(0, l.n)
  return { all, fewest }
}

export type Step = { from: number; to: number } // to = -1: take it away; from = -1: put a taken match back

/** Hamming distance between two positions. */
const diff = (a: string, b: string) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d }

/** Applies a step. */
export function apply(s: string, st: Step): string {
  if (st.from >= 0) s = setBit(s, st.from, '0')
  if (st.to >= 0) s = setBit(s, st.to, '1')
  return s
}

/**
 * A hint from the current position: one match to move (or take away, or put back) and where,
 * on the way to the nearest solution, never going over the matches allowed. Null when solved or
 * nothing fits (then undo is the hint: see undoHint).
 */
export function hintFrom(l: Level, s: string, sols: string[]): Step | null {
  if (isSolved(l, s)) return null
  let best: string | null = null
  for (const g of sols) if (best == null || diff(s, g) < diff(s, best)) best = g
  if (best == null) return null
  const wrong: number[] = [], missing: number[] = []
  for (let i = 0; i < s.length; i++) {
    if (on(s, i) && !on(best, i)) wrong.push(i)
    else if (!on(s, i) && on(best, i)) missing.push(i)
  }
  if (l.kind === 'rm') return missing.length ? { from: -1, to: missing[0] } : { from: wrong[0], to: -1 }
  // Move a match that's already been moved before one that hasn't, and back home where it can.
  wrong.sort((a, b) => Number(on(l.start, a)) - Number(on(l.start, b)))
  missing.sort((a, b) => Number(on(l.start, b)) - Number(on(l.start, a)))
  for (const a of wrong) for (const b of missing) if (used(l, apply(s, { from: a, to: b })) <= l.k) return { from: a, to: b }
  return null
}

/** The steps from the start to a solution (for test mode and to check the hint). */
export function solveSteps(l: Level, sols = solutions(l).all): Step[] {
  const out: Step[] = []
  let s = l.start
  for (let i = 0; i < 20 && !isSolved(l, s); i++) {
    const st = hintFrom(l, s, sols)
    if (!st) break
    out.push(st)
    s = apply(s, st)
  }
  return out
}

// ---------- Making puzzles ----------

/** A random true sum with single digits (or two-digit answers when `big`). */
function trueSum(r: () => number, big: boolean): string {
  for (;;) {
    const a = Math.floor(r() * (big ? 20 : 10)), b = Math.floor(r() * 10)
    if (r() < 0.5) { if (a + b <= (big ? 30 : 9)) return `${a}+${b}=${a + b}` }
    else if (a >= b) return `${a}-${b}=${a - b}`
  }
}

/**
 * A false sum that k matches put right in only a few ways (at most `most`), by moving k matches
 * at random in a true one and checking every way back with the solver.
 */
export function makeSum(r: () => number, k: number, big: boolean, most = 2): Level {
  for (let tries = 0; ; tries++) {
    const base = trueSum(r, big || tries > 400)
    const lv = parseLevel(`e${k}:${base}`)
    const lay = layoutOf(lv)
    let s = lv.start
    for (let j = 0; j < k; j++) {
      const ons = lay.slots.map((sl, i) => (!sl.fixed && on(s, i) && on(lv.start, i) ? i : -1)).filter((i) => i >= 0)
      const offs = lay.slots.map((sl, i) => (!sl.fixed && !on(s, i) && !on(lv.start, i) ? i : -1)).filter((i) => i >= 0)
      s = apply(s, { from: ons[Math.floor(r() * ons.length)], to: offs[Math.floor(r() * offs.length)] })
    }
    const text = readEq(base, s)
    if (text.includes('?') || isTrue(text)) continue
    const l = parseLevel(`e${k}:${text}`)
    const { all, fewest } = solutions(l)
    if (fewest === k && all.length <= most) return l
  }
}

/** A random set of unit squares on a w×h grid (joined edge to edge), as edges. */
function randomFigure(r: () => number, w: number, h: number, cells: number): string {
  const lay = gridLayout(w, h)
  const unit = lay.squares!.slice(0, w * h)
  const picked = new Set([Math.floor(r() * w * h)])
  while (picked.size < cells) {
    const c = [...picked][Math.floor(r() * picked.size)]
    const x = c % w, y = Math.floor(c / w)
    const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h)
    const [a, b] = nb[Math.floor(r() * nb.length)]
    picked.add(b * w + a)
  }
  const bits = new Uint8Array(edgeCount(w, h))
  for (const c of picked) for (const e of unit[c]) bits[e] = 1
  return bits.join('')
}

/** A squares puzzle: move (or take away) k matches to make n squares, with only a few answers. */
export function makeSquares(r: () => number, k: number, remove: boolean, w: number, h: number, most = 3): Level {
  for (let tries = 0; tries < 3000; tries++) {
    const cells = 2 + Math.floor(r() * (w * h - 1))
    const start = randomFigure(r, w, h, cells)
    const base: Level = { kind: remove ? 'rm' : 'sq', w, h, start, k, n: 0 }
    const now = squaresIn(layoutOf(base), start).count
    const n = 1 + Math.floor(r() * (now + 1))
    if (n === now && !remove) continue
    const l = { ...base, n }
    const { all, fewest } = solutions(l)
    if (fewest === k && all.length >= 1 && all.length <= most) return l
  }
  return parseLevel('q3:3x2:3:rdrg')
}

/** Today's puzzle (r: the day's seeded random): a 1-match sum on Monday, up to 3 matches on squares at the weekend. */
export function dailyLevel(r: () => number, weekday: number): Level {
  switch (weekday) {
    case 0: return makeSum(r, 1, false)
    case 1: return makeSum(r, 1, true)
    case 2: return makeSquares(r, 1, false, 3, 3)
    case 3: return makeSum(r, 2, false)
    case 4: return makeSquares(r, 3 + Math.floor(r() * 2), true, 3, 3, 2)
    case 5: return makeSquares(r, 2, false, 3, 3)
    default: return makeSquares(r, 3, false, 3, 3, 2)
  }
}
