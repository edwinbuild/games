// Four Pieces' levels and daily shape: drawn from the levels and their mirror images, plain shapes
// early in the week and the trickiest (the T among them) at the weekend.
import { dateKey, seededRandom } from '../../shell/daily'
import { dlevel, pickDaily, type DLevel } from '../dissect/geom'
import { LEVELS, MIRRORS } from './levels'

export const levels: DLevel[] = LEVELS.map(([n, d, s], i) => dlevel(`four-pieces:L${i + 1}`, n, d, s))
export const pool: DLevel[] = [...LEVELS, ...MIRRORS].map(([n, d, s], i) => dlevel(`four-pieces:P${i}`, n, d, s))
/** Difficulty to draw from on each weekday, Monday first. */
const BANDS = [[1], [1, 2], [2], [2], [2, 3], [3], [3]]
export function dailyLevel(day: Date): DLevel {
  const l = pickDaily(pool, (day.getDay() + 6) % 7, seededRandom(`four-pieces:${dateKey(day)}`), BANDS)
  return { ...l, key: `four-pieces:${dateKey(day)}` }
}
