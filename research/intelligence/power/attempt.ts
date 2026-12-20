// The body can only start preparing the chosen swing after the decision.
import { passOptions } from '../../../src/pass-scenarios.ts'
import { presets } from '../../../src/physics/shot.ts'
import type { World, Sample } from '../../../src/possession.ts'
import { play } from '../experiment-003/arena.ts'
import { createMotor } from '../experiment-003/execution/motor.ts'
import { powerReader } from './choice.ts'

export function attemptPower(world:World, run:number) {
  const reader = powerReader(), motor = createMotor(), trace:Sample[] = []
  let tick = -1, executed = presets['Ground pass'].speed
  const end = play(world,{...passOptions(0,run), shouldStart:reader.shouldStart},
    (seen,intent,t)=>{
      if (reader.swing===undefined) return intent
      if (tick<0) tick=t
      const moved = motor(seen,intent,{speed:reader.swing})
      executed = moved.swing ?? presets['Ground pass'].speed
      return moved
    },trace)
  return {reader, trace, end, executed, tick}
}
