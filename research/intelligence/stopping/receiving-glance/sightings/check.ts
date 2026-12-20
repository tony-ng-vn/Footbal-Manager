import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Views } from '../delay/audit.ts'
import { replay } from '../delay/check.ts'
import { examine } from './examine.ts'
import { summarize } from './summary.ts'

const [, , file, out] = process.argv
const readings: Views[] = []
const { rows, result } = replay(file, out, readings)
const { trace, digest: approaches, seeds } = result
assert.equal(approaches, '4c5c0e1387ffee3d2cf28cfb0981a3ebd743b908e10cee24d85ec9eab34bd906',
  'The early or waiting path changed')
assert.equal(readings.length, rows.length)

// No synthetic comparison runs until all three paths have finished and
// their complete delay records match the previously published evidence.
const data = rows.map((row, i) => examine(row, readings[i]))
const press = summarize(data, rows, seeds)
const records = JSON.stringify(data) + '\n'
const digest = createHash('sha256').update(records).digest('hex')
writeFileSync(join(out, 'sightings.json'), records, { flag: 'wx' })
writeFileSync(join(out, 'identities.json'), JSON.stringify({ trace, approaches, digest, seeds, press }, null, 2) + '\n',
  { flag: 'wx' })
