import { sightInput } from '../../../../src/pass-model.ts'
import type { Observation } from '../../../../src/possession.ts'
import { createMotor, type Adjustment } from '../execution/motor.ts'
import type { Adjust } from '../arena.ts'

export type Reader = (seen:Observation, tick:number) => number
export const menu = [0,1,2,3,4]
export const steering = [0,1,2]

// The sign is fixed in the initial ball-to-receiver frame. Crossing the
// lane later must not silently reverse a planned adjustment.
export function commands(read:Reader, lagTicks = 2):Adjust {
  const motor = createMotor({lagTicks})
  let actions:Adjustment[]
  return (seen, intent, tick) => {
    if (tick === 0) {
      const angle = .04 * (Math.sign(sightInput(seen)[3]) || 1)
      actions = [{}, { turn:angle }, { turn:-angle }, { speed:8 }, { speed:10 }]
    }
    const request = actions[read(seen,tick)]
    if (!request) throw new RangeError('Unknown adjustment')
    return motor(seen,intent,request)
  }
}

export const cue = 5

// A very short memory. Keep just the rival's opening velocity, then compare
// with the current sighting. No measured acceleration or schedule is supplied.
export function track(first:Observation) {
  const rival = (s:Observation) => s.others.find(p => p.team !== s.self.team)!
  const {vx,vy} = rival(first)
  return (seen:Observation) => {
    const now = rival(seen)
    return Math.round(2 * Math.hypot(now.vx - vx, now.vy - vy))
  }
}
