// Post-training diagnostics. Only development and validation starts are used.
// Run directly against the JSON deployed in Match Lab. No Python required.
import { passStart, passOptions } from '../../src/pass-scenarios.ts'
import { finishPossession, type World } from '../../src/possession.ts'
import { choose, predict, reflect, passInput, timings } from '../../src/pass-model.ts'
import { passTrial } from '../../src/pass-policy.ts'
import { TICK_HZ } from '../../src/types.ts'
import best from './checkpoints/best.json' with { type: 'json' }

function outcomes(start: World, commitment = 12) {
  return timings.map(delay => {
    const { control, touches } = finishPossession(start, passOptions(delay, commitment))
    return Number(touches[0]?.player === 'home-8' && touches[0].action === 'pass' && control === 'home-7')
  })
}

for (const ticks of [0,12]) {
  const counts: Record<string, number> = {}
  for (let seed = 501; seed <= 800; seed++) {
    const key = outcomes(passStart(seed), ticks).join('')
    counts[key] = (counts[key] ?? 0) + 1
  }
  console.log('Development', ticks, counts)
}

// Hold heading, positions, facing and along-lane speed fixed. Vary just the
// magnitude of the crossing component at the ends of the training range.
function probe(seed: number, speed: number) {
  const start = passStart(seed)
  const [passer, , defender] = start.players
  const across = 6 * passInput(start)[5]
  const delta = Math.sign(across) * speed - across
  defender.vx -= Math.sin(passer.facing) * delta
  defender.vy += Math.cos(passer.facing) * delta
  const choice = choose(predict(best, reflect(passInput(start))))
  const y = outcomes(start)
  return { choice, y, correct:y[choice] }
}

const velocity = { changed:0, opposite:0, bothCorrect:0 }
const validation = { rescued:0, cost:0, closeRescues:0, strictRule:0, strictBest:0 }
for (let seed = 12000; seed < 12800; seed++) {
  const slow = probe(seed, 2.5), fast = probe(seed, 4.5)
  if (slow.choice !== fast.choice) velocity.changed++
  if (slow.y[0] !== slow.y[1] && fast.y[0] !== fast.y[1] && slow.y[0] !== fast.y[0]) {
    velocity.opposite++
    if (slow.correct && fast.correct) velocity.bothCorrect++
  }

  // Stress check for a ball passing close to the torso without a boot touch.
  // Approximate horizontal clearance between 20 Hz samples in a clean pass.
  function check(stage: 'Rule' | 'Best') {
    const { samples } = passTrial(seed, stage)
    const { control, touches } = samples.at(-1)!
    const received = control === 'home-7' && touches[0]?.action === 'pass'
    const clean = received && !touches.some(t => t.player === 'away-3')
    const path = samples.map(({ frame }) => {
      const p = frame.players.find(p => p.id === 'away-3')!
      return { x:frame.ball.x - p.x, y:frame.ball.y - p.y }
    })
    let clearance = Infinity
    if (clean) for (let i = 1; i < path.length; i++) {
      const lo = Math.max(0, touches[0].time * TICK_HZ - (i-1))
      const hi = Math.min(1, touches[1].time * TICK_HZ - (i-1))
      if (lo > hi) continue
      const { x,y } = path[i-1]
      const dx = path[i].x-x, dy = path[i].y-y
      const t = Math.min(hi, Math.max(lo, -(x*dx+y*dy) / (dx*dx+dy*dy || 1)))
      clearance = Math.min(clearance, Math.hypot(x+dx*t, y+dy*t))
    }
    return { received, clean, clearance }
  }
  const rule = check('Rule'), model = check('Best')
  if (rule.clean && rule.clearance >= .32) validation.strictRule++
  if (model.clean && model.clearance >= .32) validation.strictBest++
  if (rule.received && !model.received) validation.cost++
  if (model.received && !rule.received) {
    validation.rescued++
    if (model.clean && model.clearance < .32) validation.closeRescues++
  }
}
console.log({ velocity, validation })
