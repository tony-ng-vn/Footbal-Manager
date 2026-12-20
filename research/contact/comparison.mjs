// Research process only. The shared solver file and replay remain unchanged.
// Load a single reviewed variant and discard the hook before running a step.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { recorder } from './recorder.mjs'
import { motor } from '../../src/small-match/movement.ts'
import { stroke } from './stroke.mjs'

export async function comparison(mode) {
  assert(['original','travel','stroke','arrival','reach','damped'].includes(mode))
  const solver = import.meta.resolve('../../src/small-match/rules/contact.ts')
  let changed = false
  const hook = mode==='original' ? null : registerHooks({
    load(url,context,next) {
      const result = next(url,context)
      if (url!==solver) return result
      const text = result.source.toString()
      const original = 'const foot = strike ? { x: swing * fx, y: swing * fy, z: 0 } : { x: dx / DT, y: dy / DT, z: 0 }'
      assert.equal(text.split(original).length,2,'Review the foot velocity assignment')
      const source = text.replace(original,'const foot = { x: dx / DT, y: dy / DT, z: 0 }')
      changed = true
      return { ...result,source }
    },
  })
  let run
  try {
    run = await recorder()
    assert.equal(changed,mode!=='original')
  } finally {
    hook?.deregister()
  }
  const make = (legs,states) => mode==='original'||mode==='travel' ? motor(legs) : stroke(legs,mode,states)
  return { run,make }
}
