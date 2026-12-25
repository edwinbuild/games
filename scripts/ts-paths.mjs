// Lets generation scripts import the game modules, which use extensionless imports as Vite does:
// node --import ./scripts/ts-paths.mjs --experimental-strip-types scripts/gen-<game>.ts
import { register } from 'node:module'
register('data:text/javascript,' + encodeURIComponent(`
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith('.') || spec.startsWith('/')) && !/\\.[cm]?[jt]sx?$/.test(spec) && ctx.parentURL) {
    const url = new URL(spec + '.ts', ctx.parentURL)
    if (existsSync(fileURLToPath(url))) return next(url.href, ctx)
  }
  return next(spec, ctx)
}`))
