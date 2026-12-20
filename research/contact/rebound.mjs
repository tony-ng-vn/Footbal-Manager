// Node research only. Bound the elastic return before any impulse is applied.
// The shared solver still computes compression and orders the resulting hits.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { MASS } from '../../src/physics/types.ts'

// The project keeps this parameter private. Read its literal in the probe,
// without changing a game export or relying on module load order.
const strike = readFileSync(new URL('../../src/physics/strike.ts',import.meta.url),'utf8')
export const footMass = Number(strike.match(/^const FOOT_MASS = ([\d.]+)$/m)?.[1])
assert(footMass>0 && Number.isFinite(footMass),'Review the effective mass in strike.ts')

export function bound(e,list,v,delta) {
  // v is the ball velocity at maximum compression. A support gained
  // momentum opposite to its own share of the ball velocity change p.v.
  const ratio = MASS/footMass
  for (const p of list) {
    if (p.c?.clear) continue
    const n = p.normal
    const dot = u=>u.x*n.x+u.y*n.y+u.z*n.z
    const recoil = p.c ? dot(p.v)*ratio : 0
    const speed = dot(v)-(p.c ? dot(p.c.foot) : 0)+recoil
    const slope = dot(delta)+recoil
    // The normal speed after return is speed + e*slope. A negative
    // number would drive the ball back into that support at this instant.
    if (slope<0) e = Math.min(e,Math.max(0,-speed/slope))
  }
  return e
}

export async function withBound(install,onlyTouching) {
  const contact = import.meta.resolve('../../src/small-match/rules/contact.ts')
  const compression = import.meta.resolve('../../src/small-match/rules/compression.ts')
  const seen = new Set()
  const hook = registerHooks({ load(url,context,next) {
    const loaded = next(url,context)
    if (url!==contact && url!==compression) return loaded
    seen.add(url)
    const text = loaded.source.toString()
    if (url===contact) {
      // The history band can include a boot which has already moved clear.
      // Keep it in compression but distinguish it when limiting rebound.
      const tag = '    constraints.push({ index: i, strike: false,'
      assert.equal(text.split(tag).length,2,'Review historical support membership')
      return onlyTouching ? { ...loaded,source:text.replace(tag,tag+' clear: d>contactDistance+1e-9,') } : loaded
    }
    const tag = '  const e = loaded ? 0 : constraints.every(c => c.strike) ? powered.rebound : passive.rebound'
    assert.equal(text.split(tag).length,2,'Review restitution in compression.ts')
    const source = 'import { bound } from '+JSON.stringify(import.meta.url)+'\n'+
      text.replace(tag,tag.replace('const e','const proposed')+'\n  const e = bound(proposed,list,v,add(v,initial.velocity,-1))')
    return { ...loaded,source }
  } })
  try {
    const run = await install()
    assert.equal(seen.size,2,'Install before importing contact and compression')
    return run
  } finally {
    hook.deregister()
  }
}
