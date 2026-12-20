import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { evaluate, hash } from '../omissions/check.ts'
import { compare } from './audit.ts'
import { summarize } from './summary.ts'

export function replay(input: string, output: string, pilot = false) {
  const { approaches, sightings, rows, seeds } = evaluate(input, pilot, compare)
  const result = summarize(rows, seeds)
  if (!pilot) {
    assert.equal(result.replays, 268)
    assert.deepEqual(result.groups.map(g => [g.approaches, g.fixed.all.records]),
      [[54, 137], [53, 128], [15, 24], [12, 18]])
  }
  const data = JSON.stringify(rows) + '\n'
  const report = { approaches, sightings, seeds, digest: hash(data), ...result }
  writeFileSync(join(output, 'pairs.json'), data, { flag: 'wx' })
  writeFileSync(join(output, 'matched.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
}

if (import.meta.main) replay(process.argv[2], process.argv[3])
