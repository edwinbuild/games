// Archimedes' Stomachion: fourteen pieces that make a 12×12 square, every corner on a whole-number
// point. With y up, the lines are: the square's middle upright; the diagonal from top left to bottom
// right; in the left half, the diagonal from bottom left to top middle, the line from the left
// half's bottom middle (3, 0) to the top-left corner, and the upright from (3, 0) up to that first
// diagonal; in the right half, its diagonal from bottom middle to top right, and from (8, 4), where
// that crosses the square's diagonal, lines to the top middle (6, 12) and to (9, 12), with the
// upright from (9, 12) down to the right half's diagonal. Areas: 3, 3, 6, 6, 6, 6, 9, 12, 12, 12,
// 12, 12, 21 and 24. Pieces turn in quarter turns and may be turned over.
import type { Kind, PieceSet, Pt } from '../dissect/geom'

/** Corners as drawn with y up (as usually published); stored with y down, turning about a whole-number point near the middle. */
const RAW: [string, Pt[]][] = [
  ['small triangle', [[0, 0], [3, 0], [2, 4]]],
  ['long triangle', [[0, 0], [2, 4], [0, 12]]],
  ['slim triangle', [[0, 12], [2, 4], [4, 8]]],
  ['wide triangle', [[0, 12], [4, 8], [6, 12]]],
  ['short triangle', [[4, 8], [6, 6], [6, 12]]],
  ['sliver', [[3, 0], [3, 6], [2, 4]]],
  ['pentagon', [[3, 0], [6, 0], [6, 6], [4, 8], [3, 6]]],
  ['small wedge', [[6, 0], [8, 4], [6, 6]]],
  ['flat triangle', [[6, 0], [12, 0], [8, 4]]],
  ['big triangle', [[8, 4], [12, 0], [12, 12]]],
  ['corner triangle', [[9, 6], [12, 12], [9, 12]]],
  ['tall wedge', [[6, 12], [6, 6], [8, 4]]],
  ['needle', [[8, 4], [9, 6], [9, 12]]],
  ['fan triangle', [[8, 4], [9, 12], [6, 12]]],
]
/** Each piece's corners in the square, y down. */
export const SQUARE: Pt[][] = RAW.map(([, pts]) => pts.map(([x, y]) => [x, 12 - y] as Pt))
/** Each piece's origin in the square (a whole-number point near its centroid). */
export const ORIGIN: Pt[] = SQUARE.map((pts) => [Math.round(pts.reduce((a, p) => a + p[0], 0) / pts.length), Math.round(pts.reduce((a, p) => a + p[1], 0) / pts.length)])
const kinds: Kind[] = RAW.map(([name], i) => ({ name, poly: SQUARE[i].map(([x, y]) => [x - ORIGIN[i][0], y - ORIGIN[i][1]] as Pt), flip: true }))

export const STOMACHION: PieceSet = { kinds, of: kinds.map((_, i) => i), steps: 4, grid: 1 }
