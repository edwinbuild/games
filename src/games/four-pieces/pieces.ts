// The four pieces of the T puzzle, cut from a T (bar 6×2 on a 2×6 stem) by one long diagonal from
// the bar's top-left corner through the inside corner, and a cut along the bar: a triangle, two
// right trapezoids and a pentagon with a notch, which has to sit in the T's other inside corner.
// Pieces turn in quarter turns and may be turned over.
import type { Kind, PieceSet, Pt } from '../dissect/geom'

const RAW: [string, Pt[]][] = [
  ['triangle', [[0, 0], [2, 2], [0, 2]]],
  ['long trapezoid', [[0, 0], [6, 0], [6, 1], [1, 1]]],
  ['notched pentagon', [[1, 1], [6, 1], [6, 2], [4, 2], [4, 4]]],
  ['tall trapezoid', [[2, 2], [4, 4], [4, 8], [2, 8]]],
]
/** Each piece's corners in the T. */
export const T_SHAPE: Pt[][] = RAW.map(([, pts]) => pts)
/** Each piece's origin in the T (a whole-number point near its centroid). */
export const ORIGIN: Pt[] = T_SHAPE.map((pts) => [Math.round(pts.reduce((a, p) => a + p[0], 0) / pts.length), Math.round(pts.reduce((a, p) => a + p[1], 0) / pts.length)])
const kinds: Kind[] = RAW.map(([name], i) => ({ name, poly: T_SHAPE[i].map(([x, y]) => [x - ORIGIN[i][0], y - ORIGIN[i][1]] as Pt), flip: true }))

export const FOUR: PieceSet = { kinds, of: [0, 1, 2, 3], steps: 4, grid: 1 }
