// The contact viewer only follows the three saved selection examples.
// Decisions, contact times and outcomes come from the original possession.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { physicsFingerprint } from '../../../simulation-engine/batch.ts'
import { passStart, passOptions } from '../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../src/possession.ts'
import { trainingRuns } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'

const folder = new URL('../results/project-distance/', import.meta.url)
const load = (name: string) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'))
assert.equal(physicsFingerprint(), load('summary.json').data.physics, 'The published physics changed')
const { selected, forecast } = load('contacts.json')
const ids = ['home-8', 'home-7', 'away-3']
const round = (v: number) => Math.round(v * 10000) / 10000
const point = (p: { x: number, y: number }) => [round(p.x), round(p.y)]

function play(seed: number, wait: number, run: number) {
  const samples = recordPossession(passStart(seed), passOptions(wait, run))
  const last = samples.at(-1)!
  const { received, clean, kickTime } = outcome(last)
  const frames = samples.map(({ frame }) => [point(frame.ball),
    ...ids.map(id => point(frame.players.find(p => p.id === id)!))])
  const touches = last.touches.map(t => ({ time: round(t.time), player: Number(t.player.split('-')[1]),
    position: point(t.position) }))
  return { frames, touches, received, clean, kickTime, control: last.control ? Number(last.control.split('-')[1]) : null }
}

const ticks = decisionTicks.filter(t => t <= trainingRuns.at(-1)!)
const runs = ticks.map(t => t / TICK_HZ)
const delays = decisionTicks.map(t => t / TICK_HZ)
const cases = [selected.first, forecast.first, { seed: forecast.firstObservable }].map(example => {
  const { seed, rescue, loss } = example
  assert.ok(Number.isInteger(seed) && seed >= 110000 && seed < 110800, 'Expected a selection opening')
  const active = rescue ? [runs.indexOf(rescue.commitment), runs.indexOf(loss.commitment)].sort((a, b) => a - b)
    : [runs.indexOf(0), runs.indexOf(.4)]
  const grid = decisionTicks.map(t => ticks.map(run => play(seed, t, run)))
  if (rescue) {
    const shared = delays.filter((_, i) => active.every(ix => grid[i][ix].received))
    assert.deepEqual(shared, example.sharedStarts)
    for (const ix of active) {
      const expected = rescue.commitment === runs[ix] ? rescue : loss
      assert.equal(grid[0][ix].received, expected.immediate.received)
      const attempt = grid[delays.indexOf(example.wait)][ix]
      assert.equal(attempt.received, expected.delayed.received)
      assert.equal(attempt.kickTime, expected.delayed.kick)
    }
  }
  return { seed, runs, active, delays, grid }
})
console.log(JSON.stringify({ hz: TICK_HZ, cases }))
