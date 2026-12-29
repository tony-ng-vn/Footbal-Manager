import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Team } from '../../../../src/small-match/model.ts'
import { scores } from '../../../small-match/release/policy.ts'
import selection from '../../../small-match/release/selection.json' with { type: 'json' }
import { checkpoints, continueMatch, game, horizon, result, type Opportunity } from '../../../small-match/release/trials.ts'
import { matchup, screens } from './pairs.ts'
import { atRelease, start } from './sight.ts'

type Row = { seed: number, team: Team, tick: number, player: string, remember: 'go' | 'delay', current: 'go' | 'delay',
  stale: number, pressure: boolean, changed: boolean, go: string, delay: string }
type Screen = keyof typeof screens

function show(screen: Screen, row: Row) {
  const { seed, team, tick, player } = row
  const { profiles } = matchup(team, screens[screen])
  const choices: Opportunity[] = []
  // A contact at the inclusive scoring deadline can occur at the start of the next interval.
  const end = Math.min(60, (tick + 1) / TICK_HZ + horizon)
  const original = game(seed, (view, plan) => {
    if (view.tick === tick && view.self.id === player) choices.push({ view, plan })
    return 'go'
  }, end, team, profiles)
  assert.equal(choices.length, 1)
  const point = choices[0]
  const { view, plan } = point
  const features = atRelease(view, plan)
  assert.equal(view.self.team, team)
  assert.equal(features.stale, row.stale)
  assert.equal(features.remember.context[0] > 0, row.pressure)
  assert.equal(features.remember.context.some((v, i) => v !== features.current.context[i]), row.changed)
  assert.equal(result(original.events, point), row.go)
  assert.notEqual(row.current, row.remember)
  const at = checkpoints(seed, new Set([tick]), profiles).get(tick)!
  function trace(name: 'remember' | 'current') {
    const input = features[name]
    const choice = start(input)
    assert.equal(choice, row[name])
    const [now, wait] = scores(selection.best.linear.net, [...input.body, ...input.context])
    let visits = 0
    const fork = continueMatch(at, (view, plan) => {
      if (view.tick !== tick || view.self.id !== player) return 'go'
      assert.deepEqual({ view, plan }, point)
      visits++
      return choice
    })
    assert.equal(visits, 1)
    const outcome = result([...original.events.slice(0, at.state.eventCount), ...fork.events], point)
    assert.equal(outcome, row[choice])
    if (choice === 'go') assert.deepEqual(fork.frames, original.frames.slice(tick, tick + fork.frames.length))
    const frames = fork.frames.map(f => ({
      ball: [f.ball.x, f.ball.y, f.ball.z], players: f.players.map(p => [p.x, p.y]),
      boot: f.boots[f.players.findIndex(p => p.id === player)],
    }))
    const events = fork.events.map(({ time, kind, player, action }) =>
      ({ ms: Math.round(1000 * (time - tick / TICK_HZ)), kind, player, action }))
    const first = fork.events.find(e => e.kind === 'strike')
    const pass = first?.player === player && first.action === 'pass'
      ? { time: first.time, speed: first.speed } : null
    if (pass) assert(Number.isFinite(pass.speed))
    return { choice, outcome, now, wait, events, frames, pass }
  }
  const remember = trace('remember'), current = trace('current')
  assert.deepEqual(remember.frames[0], current.frames[0])
  return { screen, seed, tick, hz: TICK_HZ, view, plan, remember, current,
    ids: at.state.players.map(({ team, number, id }) => ({ team, number, id })) }
}

type Example = { row: Row, sample: boolean }
const requests: Record<Screen, Example[]> = JSON.parse(readFileSync(0, 'utf8'))
const output = []
for (const screen of ['higher', 'deeper'] as const) {
  for (const { row, sample } of requests[screen]) {
    const play = show(screen, row)
    const { remember: a, current: b } = play
    const different = a.frames.some(({ ball }, i) => ball.some((v, j) => v !== b.frames[i].ball[j]))
    output.push({ screen, different, remember: a.pass, current: b.pass, play: sample || different ? play : undefined })
  }
}
console.log(JSON.stringify(output))
