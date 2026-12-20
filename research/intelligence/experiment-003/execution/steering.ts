import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import type { Sample } from '../../../../src/possession.ts'
import { defenseFor } from '../../../../src/stopping.ts'
import { play } from '../arena.ts'
import { createMotor } from './motor.ts'

// Probe the effective boot independently of reception. Use the first velocity
// sample after the pass, before this drill's defender can reach the ball.
export function steering() {
  const turns = Array.from({ length: 17 }, (_, i) => (i - 8) / 100)
  return [0, 2].map(cue => {
    let reversed = 0, flat = 0, nonMonotone = 0, badContact = 0, largestStep = 0
    const mean = turns.map(() => 0)
    for (let seed = 3000500; seed < 3000600; seed++) {
      const start = passStart(seed)
      const axis = start.players[0].facing
      const angles = turns.map((turn, index) => {
        const motor = createMotor()
        const trace: Sample[] = []
        play(start, passOptions(0, defenseFor(seed)), (s, i, t) => motor(s, i, t >= cue ? {turn} : {}), trace)
        const first = trace.find(s => s.touches.length)!
        if (first.touches.length !== 1 || first.touches[0].action !== 'pass') badContact++
        const { x, y } = first.ball.velocity
        const angle = Math.atan2(y, x) - axis
        mean[index] += angle / 100
        return angle
      })
      const increments = angles.slice(1).map((a, i) => a - angles[i])
      if (angles.at(-1)! < angles[0] - 1e-9) reversed++
      if (Math.max(...angles) - Math.min(...angles) < 1e-9) flat++
      if (Math.min(...increments) < -1e-9 && Math.max(...increments) > 1e-9) nonMonotone++
      largestStep = Math.max(largestStep, ...increments.map(Math.abs))
    }
    return { cue, n:100, reversed, flat, nonMonotone, badContact, largestStep, mean }
  })
}
