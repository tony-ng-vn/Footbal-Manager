import { registerHooks } from 'node:module'
import { writeFileSync } from 'node:fs'
const eyes = [],
  masks = []
globalThis.capture = (self, others, fx, fy, cutoff, visible) => {
  if (masks.length >= 2200) return
  if (others.length !== 21) throw Error('wrong lineup')
  const xs = others.map((p) => p.x - self.x),
    ys = others.map((p) => p.y - self.y)
  eyes.push(fx, fy, cutoff, ...xs, ...ys, ...xs.map((x, i) => Math.hypot(x, ys[i])))
  masks.push(others.reduce((m, p, i) => (visible(p) ? m | (1 << i) : m), 0))
}
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx)
    if (url.endsWith('/perception/sight.ts'))
      r.source = String(r.source).replace(
        '    for (const p of others) {',
        'globalThis.capture(self,others,fx,fy,cutoff,visible); for (const p of others) {',
      )
    return r
  },
})
const { match, reference } = await import('../../../src/eleven/match.ts')
for (const row of match(reference(83167), { seconds: 8 })) if (masks.length === 2200) break
if (masks.length !== 2200) throw Error(String(masks.length))
const dir = 'artifacts/foundation/probe/'
writeFileSync(dir + 'eyes.bin', new Float64Array(eyes))
writeFileSync(dir + 'masks.bin', new Uint32Array(masks))
