// A calibration drill for the passer. No opponent movements or reception labels.
// Vary the passer's distance and measure time to the strike with an open lane.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { finishPossession, startingWorld } from '../../../src/possession.ts'
import { passOptions } from '../../../src/pass-scenarios.ts'

const start = startingWorld(101000)
const [passer, mate, defender] = start.players
const ball = start.ball.position
mate.x = ball.x + 14
mate.y = ball.y
passer.y = ball.y
passer.facing = 0
defender.y = 30
const run = Array.from({ length: 13 }, (_, i) => {
  const distance = .7 + i * .05
  passer.x = ball.x - distance
  const kick = finishPossession(start, passOptions(0)).touches[0]
  assert.equal(kick.action, 'pass')
  assert.equal(kick.player, 'home-8')
  return [distance, kick.time, kick.after]
})
writeFileSync('artifacts/stopping/pace.json', JSON.stringify(run) + '\n')
