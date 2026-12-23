// In-memory integration only, one synchronous observer at a time.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const {
  instance: { exports: x },
} = await WebAssembly.instantiate(readFileSync('artifacts/foundation/probe/blood.wasm'), {})
x.__wasm_call_ctors?.()
const ptr = x.memory.grow(1) * 65536
const a = new Float64Array(x.memory.buffer, ptr, 66),
  mask = new Uint32Array(x.memory.buffer, ptr + 528, 1)
globalThis.visibleMask = (self, others, fx, fy, cutoff) => {
  assert.equal(others.length, 21)
  a[0] = fx
  a[1] = fy
  a[2] = cutoff
  for (let i = 0; i < 21; i++) {
    const dx = others[i].x - self.x,
      dy = others[i].y - self.y
    a[i + 3] = dx
    a[i + 24] = dy
    a[i + 45] = Math.hypot(dx, dy)
  }
  if (x.visibility(ptr, 66, ptr + 528, 1) !== 1) throw Error('abi')
  return mask[0]
}
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx)
    if (url.endsWith('/perception/sight.ts')) {
      const s = String(r.source)
      const patched = s
        .replace(
          '    for (const p of others) {',
          'const wasm=globalThis.variant.includes("wasm"); const mask=wasm?globalThis.visibleMask(self,others,fx,fy,cutoff):0;let bit=0;for (const p of others) {',
        )
        .replace('if (!visible(p))', 'if (wasm ? !(mask & (1<<bit++)) : !visible(p))')
        .replace(
          'belief.others.push({ ...projectRun(seen, age), age })',
          `if(globalThis.variant.includes("flat")){
 const {id,team,number,keeper,facing,x,y,vx,vy}=seen,t=runTime(age,0)
 belief.others.push({id,team,number,keeper,facing,x:x+vx*t,y:y+vy*t,vx,vy,age})
 }else belief.others.push({ ...projectRun(seen, age), age })`,
        )
      assert(
        patched.includes('const wasm=') &&
          patched.includes('bit++') &&
          patched.includes('includes("flat")'),
      )
      r.source = patched
    }
    return r
  },
})
const { match, reference } = await import('../../../src/eleven/match.ts')
function run(mode, seed, seconds, verify) {
  globalThis.variant = mode
  const hash = createHash('sha256')
  const t = performance.now()
  for (const frame of match(reference(seed), { seconds })) if (verify) hash.update(JSON.stringify(frame))
  return verify ? hash.digest('hex') : performance.now() - t
}
const variants = ['base', 'wasm', 'flat', 'flat-wasm']
for (const seed of [83167, 940731]) {
  const expected = run('base', seed, 60, true)
  for (const v of variants.slice(1)) assert.equal(run(v, seed, 60, true), expected)
  console.log(seed, expected)
  const times = Object.fromEntries(variants.map((v) => [v, []]))
  for (let j = 0; j < 8; j++)
    for (const v of variants.slice(j % 4).concat(variants.slice(0, j % 4))) {
      times[v].push(Math.round(run(v, seed, 90, false)))
    }
  console.log(times)
}
