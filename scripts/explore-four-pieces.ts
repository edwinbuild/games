// Explores the shapes Four Pieces' pieces make edge to edge (run by hand, a few minutes: node
// --experimental-strip-types scripts/explore-four-pieces.ts [out.json]): every way of joining them
// along whole edges, without holes, sorted by how few corners the outline has. Used to choose the
// shapes in gen-four-pieces.ts.
import { writeFileSync } from 'node:fs'
import { FOUR } from '../src/games/four-pieces/pieces.ts'
import { inside, oriented, boxOf, type Pt } from '../src/games/dissect/geom.ts'

const ccw = (p: Pt[]) => { let a = 0; p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length]; a += x0 * y1 - x1 * y0 }); return a > 0 }
const ori: Pt[][][] = FOUR.kinds.map((k) => {
  const out: Pt[][] = []
  for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) { let p = oriented(k, r, f, 4); if (!ccw(p)) p = [...p].reverse(); out.push(p) }
  return out
})
function quarters(poly: Pt[]): string[] {
  const b = boxOf([poly]); const out: string[] = []
  const c: Pt[] = [[0.5, 0.2], [0.8, 0.5], [0.5, 0.8], [0.2, 0.5]]
  for (let y = Math.floor(b.y0); y < b.y1; y++) for (let x = Math.floor(b.x0); x < b.x1; x++) c.forEach(([dx, dy], q) => { if (inside([x + dx, y + dy], poly)) out.push(`${x},${y},${q}`) })
  return out
}
type P = { poly: Pt[]; q: string[] }
const seen = new Map<string, { polys: Pt[][]; corners: number; per: number }>()

function canon(q: Set<string>): string {
  // 8 symmetries of quarter sets: map quarter centres.
  const pts = [...q].map((s) => { const [x, y, k] = s.split(',').map(Number); const c = [[0.5, 0.2], [0.8, 0.5], [0.5, 0.8], [0.2, 0.5]][k]; return [x + c[0], y + c[1]] })
  let best = ''
  for (let t = 0; t < 8; t++) {
    const m = pts.map(([x, y]) => { let a = x, b = y; if (t & 1) a = -a; if (t & 2) b = -b; if (t & 4) [a, b] = [b, a]; return [a, b] })
    const mx = Math.min(...m.map((p) => Math.floor(p[0]))), my = Math.min(...m.map((p) => Math.floor(p[1])))
    const k = m.map(([a, b]) => `${(a - mx).toFixed(1)},${(b - my).toFixed(1)}`).sort().join(';')
    if (!best || k < best) best = k
  }
  return best
}
/** Corners of the outline and its loops, from the quarter set. */
function outlineInfo(q: Set<string>): { corners: number; loops: number; per: number } {
  const cnt = new Map<string, number>()
  const add = (a: Pt, b: Pt) => { const k = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? `${a}|${b}` : `${b}|${a}`; cnt.set(k, (cnt.get(k) ?? 0) + 1) }
  for (const s of q) {
    const [x, y, k] = s.split(',').map(Number)
    const X = 2 * x, Y = 2 * y, C: Pt = [X + 1, Y + 1]
    const cs: Pt[] = [[X, Y], [X + 2, Y], [X + 2, Y + 2], [X, Y + 2]]
    const a = cs[k], b = cs[(k + 1) % 4]
    add(a, b); add(b, C); add(C, a)
  }
  const edges = [...cnt].filter(([, n]) => n === 1).map(([k]) => k.split('|').map((p) => p.split(',').map(Number) as Pt))
  const adj = new Map<string, Pt[][]>()
  for (const e of edges) for (const p of e) { const k = String(p); if (!adj.has(k)) adj.set(k, []); adj.get(k)!.push(e) }
  const used = new Set<Pt[]>()
  let loops = 0, corners = 0, per = 0
  for (const e0 of edges) {
    if (used.has(e0)) continue
    loops++
    let cur = e0, at = e0[1], dirs: string[] = []
    used.add(e0)
    const start = e0[0]
    dirs.push(`${Math.sign(e0[1][0] - e0[0][0])},${Math.sign(e0[1][1] - e0[0][1])}`)
    per += Math.hypot(e0[1][0] - e0[0][0], e0[1][1] - e0[0][1])
    while (String(at) !== String(start)) {
      const next = adj.get(String(at))!.find((e) => !used.has(e) && e !== cur)
      if (!next) break
      used.add(next)
      const to = String(next[0]) === String(at) ? next[1] : next[0]
      dirs.push(`${Math.sign(to[0] - at[0])},${Math.sign(to[1] - at[1])}`)
      per += Math.hypot(to[0] - at[0], to[1] - at[1])
      cur = next; at = to
    }
    for (let i = 0; i < dirs.length; i++) if (dirs[i] !== dirs[(i + 1) % dirs.length]) corners++
  }
  return { corners, loops, per }
}

const start: P = { poly: ori[3][0], q: quarters(ori[3][0]) }
function rec(placed: P[], left: number[]) {
  if (!left.length) {
    const all = new Set(placed.flatMap((p) => p.q))
    const key = canon(all)
    if (seen.has(key)) return
    const info = outlineInfo(all)
    if (info.loops !== 1) { seen.set(key, { polys: [], corners: 99, per: 0 }); return }
    seen.set(key, { polys: placed.map((p) => p.poly), corners: info.corners, per: info.per })
    return
  }
  const occ = new Set(placed.flatMap((p) => p.q))
  for (const i of left) for (const o of ori[i]) for (let a = 0; a < o.length; a++) {
    const a0 = o[a], a1 = o[(a + 1) % o.length]
    const da: Pt = [a1[0] - a0[0], a1[1] - a0[1]]
    for (const p of placed) for (let b = 0; b < p.poly.length; b++) {
      const b0 = p.poly[b], b1 = p.poly[(b + 1) % p.poly.length]
      const db: Pt = [b1[0] - b0[0], b1[1] - b0[1]]
      // Antiparallel edges.
      if (Math.abs(da[0] * db[1] - da[1] * db[0]) > 1e-9 || da[0] * db[0] + da[1] * db[1] >= 0) continue
      for (const [from, to] of [[a0, b1], [a1, b0]] as [Pt, Pt][]) {
        const dx = to[0] - from[0], dy = to[1] - from[1]
        const poly = o.map(([x, y]) => [x + dx, y + dy] as Pt)
        const q = quarters(poly)
        if (q.some((s) => occ.has(s))) continue
        rec([...placed, { poly, q }], left.filter((j) => j !== i))
      }
    }
  }
}
rec([start], [0, 1, 2])
const list = [...seen.values()].filter((s) => s.corners < 99).sort((a, b) => a.corners - b.corners || a.per - b.per)
console.log(seen.size, 'shapes', list.length, 'simple')
const hist: Record<number, number> = {}
for (const s of list) hist[s.corners] = (hist[s.corners] ?? 0) + 1
console.log(hist)
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(list.slice(0, 400)))
