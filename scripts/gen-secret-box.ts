// Builds Secret Box's levels (run by hand: node --experimental-strip-types scripts/gen-secret-box.ts).
// For each target number of moves it makes boxes from a fixed seed until the solver finds one whose
// fewest opening moves is exactly that, then writes src/games/secret-box/levels.ts (checked again
// by box.test.ts).
import { writeFileSync } from 'node:fs'
import { codeOf, explore, makeBox } from '../src/games/secret-box/box.ts'

let seed = 1225
const r = () => { // mulberry32
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const TARGETS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 23, 25, 27, 30, 33, 36, 42, 54]
const out: string[] = []
for (const t of TARGETS) {
  const t0 = Date.now()
  const b = makeBox(r, t, 8000)
  const e = explore(b)
  console.log(String(t).padStart(2), `${Date.now() - t0}ms`, 'positions', e.reached, codeOf(b))
  out.push(codeOf(b))
}
writeFileSync(new URL('../src/games/secret-box/levels.ts', import.meta.url), `// Made by scripts/gen-secret-box.ts: each box as a short code (see parseBox), fewest moves rising.
// Do not edit by hand.
export const LEVELS: string[] = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n  "').replace('["', '[\n  "').replace('"]', '",\n]')}
`)
