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

export async function turning(span='tick') {
  assert(span==='tick'||span==='step')
  const target = import.meta.resolve('../../src/small-match/movement.ts?turning='+span)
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
    // A one-step ramp can start or stop in a single step. Limit reversals
    // in radians per step so every feasible increment stays bit identical.
    swap('p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)',span==='step' ?
      `const requested = limit(wrap(intent.facing - p.facing), TURN * DT)
  const last = gait.turnStep ?? 0
  const change = requested - last
  gait.turnStep = Math.abs(change) <= TURN*DT ? requested : last + Math.sign(change)*TURN*DT
  p.facing += gait.turnStep` :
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
