import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Runner } from '../../../../../src/small-match/model.ts'
import { file } from '../fixtures.ts'
import { replay } from './check.ts'
import { evaluate, report } from './coverage.ts'
import { atStrike } from './lane.ts'
import type { Strike } from './record.ts'

const { projectRun }: { projectRun(p: Runner, seconds: number, age: number): Runner } =
  await import(file('small-match/perception/sight'))
const pilotLanes = 'f229f95a447d0b447569cb3971fe721e64fbe7c9b654a53da9182990571f2623'
const fullLanes = 'f66af9a49e7925ae9096780703f0c1d48e5aa7daeb12fcc581927cee4b8529dd'

function inspect({ view, lane, revised, time, players, end, pressure, metres, estimate }: Strike) {
  const { self, others, tick } = view
  const ids = lane.recent.map(p => p.id)
  const tracks = others.filter(p => p.team !== self.team)
  assert.deepEqual(tracks.filter(p => ids.includes(p.id) && p.age === 0).map(p => p.id), ids)
  const extras = tracks.filter(p => !ids.includes(p.id)).map(p => {
    // Memory already accounts for time spent out of sight.
    const { x, y } = projectRun(p, revised, p.age)
    return { id: p.id, age: p.age, x: p.x, y: p.y, vx: p.vx, vy: p.vy, projected: { x, y } }
  })
  const { late, combined } = estimate
  const input = { ids, from: lane.from, to: lane.to, late, combined }
  const rivals = players.filter(p => p.team !== self.team)
  assert.equal(rivals.length, 11)
  const truth = atStrike(rivals, end, time)
  const frame = rivals.map(({ id, x, y, vx, vy }) => ({ id, x, y, vx, vy }))
  return { tick, player: self.id, pressure, metres, revised, time, end, frame, truth, extras,
    ...evaluate(input, extras, truth) }
}

type Event = { seed: number, press: number, team: number } & ReturnType<typeof inspect>

export function audit(output: string, pilot = false) {
  const rows: Event[] = []
  const { digest, seeds, all } = replay(output, pilot, (game, strike) => {
    assert.equal(strike.view.self.team, game.team)
    rows.push({ ...game, ...inspect(strike) })
  })
  assert.equal(digest, pilot ? pilotLanes : fullLanes, 'Paired forecasts changed')
  assert.equal(rows.length, all.scored)
  const data = JSON.stringify(rows) + '\n'
  const opponents = createHash('sha256').update(data).digest('hex')
  const summary = { lanes: digest, opponents, ...report(rows, seeds) }
  writeFileSync(join(output, 'opponents.json'), data, { flag: 'wx' })
  writeFileSync(join(output, 'coverage.json'), JSON.stringify(summary, null, 2) + '\n', { flag: 'wx' })
}

if (import.meta.main) audit(process.argv[2])
