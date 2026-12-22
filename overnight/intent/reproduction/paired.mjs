import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { attacks } from '../../../src/small-match/rules/boundary.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { baseline, distance, losses, panel, supportRuns } from './evaluate.mjs'
import { focus } from './passage.mjs'

const stock = await import(baseline)
const mean = values => values.length ? +(values.reduce((a, b) => a + b) / values.length).toFixed(5) : null
const diffs = rows => {
  const delta = rows.map(({ a, b }) => b - a)
  return { stock: mean(rows.map(r => r.a)), candidate: mean(rows.map(r => r.b)), delta: mean(delta),
    lower: delta.filter(d => d < -1e-8).length, higher: delta.filter(d => d > 1e-8).length }
}

function summary(runs, defences) {
  const matched = defences.filter(r => r.same)
  const time = key => diffs(matched.map(r => ({ a: r.stock[key] ?? 2, b: r.changed[key] ?? 2 })))
  const cancel = r => +(r.reason === 'cancelled')
  return {
    starts: runs.length, changedStarts: runs.filter(r => r.changedPosition).length,
    cancellation: diffs(runs.map(r => ({ a: cancel(r.stock), b: cancel(r.changed) }))),
    projectedM: diffs(runs.map(r => ({ a: r.stock.metres, b: r.changed.metres }))),
    playersAtLoss: defences.length, sameControls: matched.length,
    movedAtLoss: matched.filter(r => r.moved).length, defendS: time('defend'), dropS: time('drop'),
    extraUpfieldM: mean(matched.map(r => r.upfield)), worstExtraUpfieldM: Math.max(0, ...matched.map(r => r.upfield)),
  }
}

// Reach the exact same start, then change one supporter in the live 11v11.
// Do not treat different control events as if they were the same turnover.
export function matched(group) {
  const runs = [], defences = []
  for (const { game, setting } of panel(group)) {
    const samples = [...stock.match(game, { seconds: 36 })]
    const frames = samples.map(s => s.frame)
    const key = { seed: game.seed, direction: game.homeDirection, setting }
    const index = id => frames[0].players.findIndex(p => p.id === id)
    const fork = (id, split, end) => {
      const result = [...focus(game, id, split, end / hz)]
      assert.deepEqual(result[split].frame.players, frames[split].players)
      assert.deepEqual(result[split].frame.ball, frames[split].ball)
      assert.deepEqual(result[split].frame.boots, frames[split].boots)
      assert.deepEqual(result[split].events, samples[split].events)
      return result
    }
    // The first eligible run for each outfielder prevents outcome selection.
    // Start applying the new policy one tick later to preserve the initial target.
    const done = new Set()
    for (const run of supportRuns(frames)) {
      const { tick, id } = run
      if (done.has(id)) continue
      done.add(id)
      const i = index(id), end = tick + hz
      const next = fork(id, tick + 1, end).map(s => s.frame)
      const changed = supportRuns(next).find(r => r.id === id && r.tick === tick)
      assert(changed)
      runs.push({ ...key, tick, id, stock: run, changed,
        changedPosition: distance(next[end].players[i], frames[end].players[i]) > 1e-8 })
    }
    const { events, recovery } = losses(game, samples)
    for (const row of recovery) {
      const { tick, id } = row, loss = events.find(e => e.tick === tick)
      const i = index(id), split = tick - hz, sign = attacks(loss.losing, game.homeDirection)
      const next = fork(id, split, tick + 2 * hz)
      const paired = losses(game, next)
      const sameEvent = paired.events.some(e => e.tick === tick && e.id === loss.id && e.time === loss.time)
      const changed = paired.recovery.find(r => r.tick === tick && r.id === id)
      const p = next[tick].frame.players[i], q = frames[tick].players[i]
      defences.push({ ...key, tick, id, winner: loss.id, time: loss.time, stock: row, changed, sameEvent,
        same: sameEvent && !!changed, upfield: sign * (p.x - q.x), moved: distance(p, q) > 1e-8 })
    }
  }
  return { group, summary: summary(runs, defences), runs, defences }
}

if (import.meta.main) {
  const [group, path] = process.argv.slice(2)
  const data = matched(group)
  if (path) writeFileSync(path, JSON.stringify(data) + '\n')
  console.log(JSON.stringify(data.summary, null, 2))
}
