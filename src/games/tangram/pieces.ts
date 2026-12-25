// The seven tangram pieces, cut from one 4×4 square: two large triangles, a medium one, two small
// ones, a square and a parallelogram. They turn in eighths of a turn; only the parallelogram
// needs flipping (the others look the same either way).
import type { Kind, PieceSet, Pt } from '../dissect/geom'

const R = Math.SQRT2
/** A kind with its outline moved so it turns about its centroid. */
function kind(name: string, pts: Pt[], flip = false): Kind {
  let a = 0, cx = 0, cy = 0
  pts.forEach(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length]; const k = x0 * y1 - x1 * y0; a += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k })
  cx /= 3 * a; cy /= 3 * a
  return { name, poly: pts.map(([x, y]) => [x - cx, y - cy] as Pt), flip }
}

export const TANGRAM: PieceSet = {
  kinds: [
    kind('large triangle', [[0, 0], [4, 0], [2, 2]]),
    kind('medium triangle', [[0, 0], [2 * R, 0], [R, R]]),
    kind('small triangle', [[0, 0], [2, 0], [1, 1]]),
    kind('square', [[0, 0], [R, 0], [R, R], [0, R]]),
    kind('parallelogram', [[0, 0], [2, 0], [3, 1], [1, 1]], true),
  ],
  of: [0, 0, 1, 2, 2, 3, 4],
  steps: 8,
  grid: 0,
}
