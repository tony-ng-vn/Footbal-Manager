import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const path = pathToFileURL(process.cwd() + '/src/small-match/perception/sight.ts').href
registerHooks({ load(url, ctx, next) {
  const r = next(url,ctx)
  return url === path ? { ...r, source:readFileSync(new URL('stock-sight.ts',import.meta.url),'utf8') } : r
}})
