// The Stomachion's levels and daily figure: early in the week a figure from some of the pieces (or
// with most fixed), midweek figures of all fourteen, the hardest at the weekend.
import { dateKey, seededRandom } from '../../shell/daily'
import { dlevel, pickDaily, type DLevel } from '../dissect/geom'
import { LEVELS, MIRRORS } from './levels'

export const levels: DLevel[] = LEVELS.map(([n, d, s], i) => dlevel(`stomachion:L${i + 1}`, n, d, s))
export const pool: DLevel[] = [...LEVELS, ...MIRRORS].map(([n, d, s], i) => dlevel(`stomachion:P${i}`, n, d, s))
/** Difficulty to draw from on each weekday, Monday first. */
const BANDS = [[1], [1, 2], [2], [2], [2, 3], [3], [3]]
export function dailyLevel(day: Date): DLevel {
  const l = pickDaily(pool, (day.getDay() + 6) % 7, seededRandom(`stomachion:${dateKey(day)}`), BANDS)
  return { ...l, key: `stomachion:${dateKey(day)}` }
}
