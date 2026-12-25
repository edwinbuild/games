// Chinese Rings (the Baguenaudier, known for about a thousand years): rings on a wire loop. Ring 1,
// at the loop's open end, can always go on or off. Any other ring can go on or off only when the
// ring just before it (nearer the open end) is on and every ring before that is off.
// A position is a number: bit 0 is ring 1, bit 1 ring 2, and so on (1 = on the loop).
import { seededRandom } from '../../shell/daily'

export const isOn = (s: number, ring: number) => ((s >> (ring - 1)) & 1) === 1
/** Can this ring (1-based) move now? */
export function canMove(s: number, ring: number): boolean {
  if (ring === 1) return true
  const below = s & ((1 << (ring - 1)) - 1) // rings 1 .. ring-1
  return below === 1 << (ring - 2) // only ring-1 is on
}
export const toggle = (s: number, ring: number) => s ^ (1 << (ring - 1))

// Every position lies on one long line of moves, in the order of the reflected Gray code: the
// position k steps from "all off" is k ^ (k >> 1). So the fewest moves between two positions is
// how far apart they are on that line.
export const gray = (k: number) => k ^ (k >> 1)
export function place(s: number): number {
  let k = 0
  for (let g = s; g; g >>= 1) k ^= g
  return k
}
export const distance = (a: number, b: number) => Math.abs(place(a) - place(b))
export const allOn = (n: number) => (1 << n) - 1

/** The ring to move next on a shortest way from `s` to `target` (null if already there). */
export function nextRing(s: number, target: number): number | null {
  const k = place(s), t = place(target)
  if (k === t) return null
  const diff = s ^ gray(k + (t > k ? 1 : -1))
  return Math.log2(diff) + 1
}

export type Level = { n: number; from: number; to: number; name?: string }
export const parOf = (l: Level) => distance(l.from, l.to)

/** Why a ring can't move, in plain words. */
export function whyNot(s: number, ring: number): string {
  if (!isOn(s, ring - 1)) return `Ring ${ring} can only move when ring ${ring - 1} is on the loop.`
  return `Ring ${ring} can only move when ring ${ring - 1} is the only ring on before it: take ${ring === 3 ? 'ring 1' : `rings 1 to ${ring - 2}`} off first.`
}

const B = (bits: string) => parseInt(bits, 2) // written ring n .. ring 1, left to right
/** The levels: first the rule, then longer and longer runs, ending with all nine rings off (341 moves). */
const RAW: Level[] = [
  { n: 2, from: B('11'), to: 0, name: 'First steps' },
  { n: 3, from: B('111'), to: 0 },
  { n: 3, from: 0, to: B('111'), name: 'Putting them on' },
  { n: 4, from: B('0101'), to: B('1010'), name: 'Swap' },
  { n: 4, from: B('1111'), to: 0 },
  { n: 4, from: B('1000'), to: 0 },
  { n: 5, from: B('00111'), to: B('11100'), name: 'Slide along' },
  { n: 5, from: B('11111'), to: 0 },
  { n: 5, from: 0, to: B('11111') },
  { n: 6, from: B('110011'), to: B('001100') },
  { n: 5, from: B('10110'), to: 0 },
  { n: 6, from: B('111111'), to: 0 },
  { n: 6, from: B('101010'), to: 0, name: 'Every other one' },
  { n: 6, from: B('100000'), to: 0 },
  { n: 7, from: B('0110110'), to: B('1001001') },
  { n: 7, from: B('1111111'), to: 0 },
  { n: 7, from: 0, to: B('1111111') },
  { n: 9, from: B('001111111'), to: 0 },
  { n: 7, from: B('1010101'), to: 0 },
  { n: 8, from: B('10101010'), to: B('01010101') },
  { n: 7, from: B('1000000'), to: 0 },
  { n: 9, from: B('011000000'), to: 0 },
  { n: 9, from: B('110110110'), to: B('011011011') },
  { n: 8, from: B('11110000'), to: 0 },
  { n: 8, from: B('11111111'), to: 0 },
  { n: 9, from: B('011111111'), to: 0 },
  { n: 9, from: B('010101010'), to: 0 },
  { n: 8, from: 0, to: B('10000000'), name: 'Just the last one' },
  { n: 9, from: B('110000000'), to: 0 },
  { n: 9, from: B('111100000'), to: 0 },
  { n: 9, from: 0, to: B('111111111'), name: 'All nine on' },
  { n: 9, from: B('111111111'), to: 0, name: 'The full nine' },
]
export const LEVELS: Level[] = RAW

/** Today's puzzle: 5 rings on Monday up to 9 at the weekend, from a mixed-up start, all to come off. */
export function dailyLevel(seed: string, weekday: number): Level {
  const n = [5, 6, 6, 7, 7, 8, 9][weekday]
  const lo = [12, 22, 30, 50, 60, 100, 160][weekday], hi = [21, 42, 42, 85, 85, 170, 300][weekday]
  const r = seededRandom(`chinese-rings:${seed}`)
  for (let i = 0; i < 200; i++) {
    const from = Math.floor(r() * allOn(n)) + 1
    const d = place(from)
    if (d >= lo && d <= hi) return { n, from, to: 0 }
  }
  return { n, from: allOn(n), to: 0 }
}
