// Level progress for the puzzle games: the best stars on each level, kept on the device and (when
// signed in) in the account, merged so a level's best is never lost.
import { load, save } from '../storage'
import { signedIn } from '../auth'

/** Stars on each level played, by level number (1-based). */
export type Progress = Record<string, number>
const key = (game: string) => `levels:${game}`

export const loadProgress = (game: string): Progress => load<Progress>(key(game), {})

/** Records stars on a level (keeps the best) and returns the progress. */
export function recordLevel(game: string, level: number, stars: number): Progress {
  const p = loadProgress(game)
  if ((p[level] ?? 0) >= stars) return p
  const next = { ...p, [level]: stars }
  save(key(game), next)
  if (signedIn()) void import('../sync').then((m) => m.pushSoon(key(game))).catch(() => {})
  return next
}

/** Two copies of one game's progress as one: the best stars on every level. */
export function mergeProgress(a: Progress | null, b: Progress | null): Progress | null {
  if (!a || !b) return a ?? b
  const out: Progress = { ...b }
  for (const [l, s] of Object.entries(a)) out[l] = Math.max(s, out[l] ?? 0)
  return out
}

/** How many levels ahead of the last finished one you may play (so one stuck level doesn't stop you). */
export const AHEAD = 3
/** The highest level you may open: three past the first one you haven't finished. */
export function unlockedUpTo(p: Progress, count: number): number {
  let first = 1
  while (first <= count && p[first]) first++
  return Math.min(count, first - 1 + AHEAD)
}
/** The level "Continue" opens: the first one not yet finished (or the last). */
export function nextLevel(p: Progress, count: number): number {
  for (let l = 1; l <= count; l++) if (!p[l]) return l
  return count
}
export const totalStars = (p: Progress) => Object.values(p).reduce((a, b) => a + b, 0)

/**
 * Stars for a finished level. With a known fewest-moves `par`: 3 at par, 2 within half again
 * (at least two more), 1 otherwise. Without one, 3. A hint takes one star off (never below 1).
 */
export function starsFor(moves: number, par: number | null, hinted: boolean): number {
  let s = 3
  if (par != null && moves > par) s = moves <= par + Math.max(2, Math.ceil(par / 2)) ? 2 : 1
  if (hinted) s = Math.max(1, s - 1)
  return s
}
