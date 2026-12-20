import assert from 'node:assert/strict'
import { observeMinute, duration } from './observe.ts'
import { limits } from './forecast.ts'

type Fixture = {
  seed: number, opening: 0 | 1, offside: boolean, teams: { plan: { press: number } }[]
}
type Run = Parameters<typeof observeMinute>[1]
type Engine = {
  reference(seed: number): Fixture
  match(config: Fixture, options: { seconds: number, observe?: Parameters<Run>[0] }): ReturnType<Run>
}

// The full-pitch engine is supplied by the reviewed research archive.
const source = new URL('../../../../src/eleven/match.ts', import.meta.url)
const { match, reference }: Engine = await import(source.href)
const { running } = await import(new URL('../small-match/model.ts', source).href)
assert.deepEqual({ speed: running.speed, acceleration: running.acceleration }, limits)

export function opening(seed: number, verify: boolean) {
  const games = []
  for (const press of [.64, .86]) for (const team of [0, 1] as const) {
    const config = reference(seed)
    assert.equal(config.seed, seed)
    assert(config.offside && config.teams.length === 2)
    assert.equal(config.teams[0].plan.press, .64)
    assert.equal(config.teams[1].plan.press, .86)
    config.teams[1].plan.press = press
    if (team) config.teams.reverse()
    const result = observeMinute(team, observe => match(structuredClone(config), { seconds: duration, observe }), verify)
    games.push({ team, press, kickoff: config.opening, ...result })
  }
  return { seed, games }
}

if (import.meta.main) {
  const [start, count, check] = process.argv.slice(2)
  const first = Number(start), n = Number(count)
  assert(Number.isSafeInteger(first) && Number.isSafeInteger(n) && n >= 1 && n <= 32)
  assert(check === 'verify' || check === 'observe')
  for (let seed = first; seed < first + n; seed++) console.log(JSON.stringify(opening(seed, check === 'verify')))
}
