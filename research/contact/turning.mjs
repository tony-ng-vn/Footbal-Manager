// Node-only comparison. The alternate motor changes how steer reaches a
// requested heading. Alignment and preparation still see the actual request.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'

// To stop in m steps, a rate v can cover DT * (m*v - step*m*(m-1)/2).
// Choose the first braking interval containing the requested angle. Then
// approach the resulting rate within the same bound in both directions.
export function slew(angle,rate,ceiling) {
  const step = ceiling*TICK_HZ*DT
  const speed = Math.abs(angle)/DT
  const m = Math.max(1,Math.ceil((Math.sqrt(1+8*speed/step)-1)/2))
  const target = Math.sign(angle)*Math.min(ceiling,speed/m+step*(m-1)/2)
  return rate+Math.max(-step,Math.min(step,target-rate))
}

export async function turning() {
  const target = import.meta.resolve('../../src/small-match/movement.ts?turning')
  let seen = false
  const hook = registerHooks({ load(url,context,next) {
    const result = next(url,context)
    if (url!==target) return result
    let source = result.source.toString()
    function swap(a,b) {
      assert.equal(source.split(a).length,2,'Review the match motor at '+a)
      source = source.replace(a,b)
    }
    swap("plant: Gait['plant']) {","gait: Gait) {\n  const { plant } = gait")
    swap('steer(p, intents[i], gait.plant)','steer(p, intents[i], gait)')
    swap('p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)',
      'gait.rate = slew(wrap(intent.facing - p.facing), gait.rate ?? 0, TURN)\n  p.facing += gait.rate * DT')
    seen = true
    source = 'import {slew} from '+JSON.stringify(import.meta.url)+'\n'+source
    return { ...result,source }
  } })
  try {
    const { motor } = await import(target)
    assert(seen)
    return motor
  } finally {
    hook.deregister()
  }
}
