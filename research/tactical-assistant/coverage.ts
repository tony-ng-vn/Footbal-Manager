import { fixture, replay } from './replay.ts'
import { wrappers } from './coach.ts'
import { endSecond, situation, windowSampler, windowSeeds } from './windows.ts'
import { TICK_HZ } from '../../src/types.ts'

for (const seed of windowSeeds('train').slice(0, 12)) {
  const game = fixture(seed, false, seed % 4 >= 2)
  const initial = game.teams[0].plan
  const sample = windowSampler(initial, seed)
  let tick = 0
  wrappers.set(initial, coach => ({
    plan: coach.plan,
    observe(v) {
      const change = coach.observe(v)
      const candidate = sample(v, coach.plan, change)
      if (candidate) tick = candidate.tick
      return change
    }
  }))
  for (const _ of replay(game, { seconds: endSecond })) if (tick) break
  console.log(seed, situation(seed), tick / TICK_HZ || 'missing')
}
