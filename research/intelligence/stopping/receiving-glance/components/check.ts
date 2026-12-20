import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Row } from '../delay/audit.ts'
import { fixed } from '../matched/fixed.ts'
import { cuts, plan } from '../matched/schedule.ts'
import { reference } from '../omissions/audit.ts'
import { evaluate, hash } from '../omissions/check.ts'
import type { Case } from '../sightings/examine.ts'
import type { Recorded } from '../values/measure.ts'
import { inspect } from './audit.ts'
import type { Forecast } from './route.ts'
import { summarize } from './summary.ts'

const archive = (path: string) => new URL('../../../../../../glance/src/small-match/' + path + '.ts', import.meta.url)
const { chooseKick }: { chooseKick: Recorded } = await import(archive('value-probe').href)
const tools: Forecast = {
  ...await import(archive('perception/sight').href), ...await import(archive('perception/reach').href),
}

// Reproduce the fixed picks independently of the new measurements.
// Omit actual locations, later outcomes and live requests from this input.
function freeze(row: Case, prior: Row) {
  const { seed, team, press, tick, player, window, tracks } = row
  const { clip } = reference(row, prior)
  const limit = window.ticks
  const pairs = plan(tracks, limit).map(job => {
    const a = fixed(clip, cuts(job, 'early')), b = fixed(clip, cuts(job, 'late'))
    const rivals = job.tracks.map(({ id, initial, full }, i) => ({
      id, initial, full, early: a.estimates[i], late: b.estimates[i],
    }))
    return { group: job.group, count: job.count, rivals, fixed: { early: a.pick, late: b.pick } }
  })
  return { input: { seed, team, press, tick, player, limit, pairs }, reading: clip.samples.at(-1)?.reading }
}

export function replay(input: string, output: string, pilot = false) {
  const { approaches, sightings, seeds, rows } = evaluate(input, pilot, freeze)
  const fixedDigest = hash(JSON.stringify(rows.map(row => row.input)) + '\n')
  assert.equal(fixedDigest, pilot
    ? 'aba8943a83f7ce8fef81d795aa8b0e6a1450ffa425946e429d3a7006714c9745'
    : '9f5a0b7da24f8d705c861b9de61c49297e33ef64cbf3be0967e15ed4fed2b8bc', 'Expected the fixed records from the matched replay')
  console.log('Matched the published fixed records', fixedDigest)
  const records = rows.map(({ input, reading }) => {
    const pairs = input.pairs.map(pair => {
      assert(reading && reading.view.tick === input.tick + input.limit)
      return { ...pair, audit: inspect(reading, chooseKick, tools, pair) }
    })
    return { ...input, pairs }
  })
  const result = summarize(records)
  assert.deepEqual([result.pairs, result.all.choices, result.all.records, result.all.missing],
    pilot ? [16, 8, 25, 0] : [134, 89, 224, 5])
  const data = JSON.stringify(records) + '\n'
  const report = { approaches, sightings, seeds, fixedDigest, digest: hash(data), ...result }
  writeFileSync(join(output, 'alternatives.json'), data, { flag: 'wx' })
  writeFileSync(join(output, 'components.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
}

if (import.meta.main) replay(process.argv[2], process.argv[3])
