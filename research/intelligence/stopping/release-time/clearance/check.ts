import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { limits } from '../../motion-window/forecast.ts'
import { file, fixtures } from '../fixtures.ts'
import { minute } from '../replay.ts'
import { record, type Reading, type Strike } from './record.ts'
import { summarize } from './summary.ts'

const { running } = await import(file('small-match/model'))
const pilotTrace = '50e9fe8007ac12754252c9d620ad644a8e2471821d9ac816dbf87b2707baa4d3'
const fullTrace = '896c625fb2ec14597394131be40988b498a8a9fc93c512437e34613aff7bffd6'

type Inspect = (game: { seed: number, press: number, team: number }, strike: Strike) => void

export function replay(output: string, pilot = false, inspect?: Inspect) {
  assert.equal(running.speed, limits.speed)
  assert.equal(running.acceleration, limits.acceleration)
  const seeds = Array.from({ length: pilot ? 1 : 8 }, (_, i) => 78600000 + i)
  const trace = createHash('sha256')
  const entries: (Reading & { seed: number, team: number, press: number })[] = []
  for (const seed of seeds) {
    const games = fixtures(seed).map(({ fixture, team, press }) => {
      const { observer, finish } = record(inspect && (strike => inspect({ seed, press, team }, strike)))
      const game = minute(fixture, team, observer)
      for (const entry of finish(game.rows)) entries.push({ seed, press, team, ...entry })
      return { press, team, kickoff: fixture.opening, ...game }
    })
    trace.update(JSON.stringify({ seed, games }) + '\n')
    console.log('Verified', seed, 'and', entries.length, 'requests so far')
  }
  const original = trace.digest('hex')
  assert.equal(original, pilot ? pilotTrace : fullTrace, 'Release timing records changed')
  const result = summarize(entries, seeds)
  if (!pilot) {
    assert.equal(entries.length, 310)
    assert.equal(entries.filter(e => e.requestClean).length, 116)
    assert.equal(entries.filter(e => e.clean).length, 106)
  }
  const data = JSON.stringify(entries) + '\n'
  const digest = createHash('sha256').update(data).digest('hex')
  const summary = { seeds, original, digest, ...result }
  writeFileSync(join(output, 'lanes.json'), data, { flag: 'wx' })
  writeFileSync(join(output, 'clearance.json'), JSON.stringify(summary, null, 2) + '\n', { flag: 'wx' })
  return summary
}

if (import.meta.main) replay(process.argv[2])
