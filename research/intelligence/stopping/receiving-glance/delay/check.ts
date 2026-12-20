import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { opening } from '../replay.ts'
import { summarize as original } from '../score.ts'
import { compare, type Views } from './audit.ts'
import { summarize } from './summary.ts'

export function replay(file: string, out: string, readings?: Views[]) {
  const bytes = readFileSync(file)
  const trace = createHash('sha256').update(bytes).digest('hex')
  assert.equal(trace, '670142f91ec33ceb649c97caea6b7ef3d39ac8f2153b2c63ae9235b1eb0ce051', 'Expected the original pilot trace')
  const starts: ReturnType<typeof opening>[] = bytes.toString().trimEnd().split('\n').map(line => JSON.parse(line))
  const { seeds, fixtures, frames } = original(starts)
  const rows = starts.flatMap(start => {
    const group = compare(start, readings)
    console.log('Verified', start.seed, group.length, 'opportunities with three paths each')
    return group
  })
  assert.equal(rows.length, 90)

  // Compare the two complete command records with the execution audit.
  // Keep its original property order and the original order of cases.
  const known = rows.map(({ seed, press, team, player, tick, parent, full }) =>
    ({ seed, press, team, player, tick, parent: parent.arm, glance: full.arm }))
  const controls = createHash('sha256').update(JSON.stringify(known)).digest('hex')
  assert.equal(controls, 'c0e3a97ba111c5e1457452bffde6db4016a7fa8d16a703e063e7d92fd4d3d3c9',
    'The usual or full-glance commands changed')

  const evidence = JSON.stringify(rows) + '\n'
  const digest = createHash('sha256').update(evidence).digest('hex')
  const result = { trace, controls, digest, fixtures, frames, ...summarize(rows, seeds) }
  writeFileSync(join(out, 'approaches.json'), evidence, { flag: 'wx' })
  writeFileSync(join(out, 'delay.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  return { rows, result }
}

if (import.meta.main) replay(process.argv[2], process.argv[3])
