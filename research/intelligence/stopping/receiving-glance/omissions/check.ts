import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Row } from '../delay/audit.ts'
import type { Case } from '../sightings/examine.ts'
import { compare } from './audit.ts'
import { summarize } from './summary.ts'

const approaches = '4c5c0e1387ffee3d2cf28cfb0981a3ebd743b908e10cee24d85ec9eab34bd906'
const sightings = 'c9e8897e19413928ce7e92a7405c0d2c57e25e232b36164c5c2dfb859fdcea5e'
export const hash = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')

export function evaluate<T>(input: string, pilot: boolean, run: (row: Case, prior: Row) => T) {
  function read(name: string, digest: string) {
    const bytes = readFileSync(join(input, name))
    assert.equal(hash(bytes), digest, 'Expected the original ' + name)
    return JSON.parse(bytes.toString())
  }
  const prior: Row[] = read('approaches.json', approaches)
  const cases: Case[] = read('sightings.json', sightings)
  assert(prior.length === 90 && cases.length === prior.length)
  const seeds = Array.from({ length: pilot ? 1 : 8 }, (_, i) => 78700000 + i)
  const rows: T[] = []
  for (const seed of seeds) {
    const start = rows.length
    while (cases[rows.length]?.seed === seed) {
      const index = rows.length
      rows.push(run(cases[index], prior[index]))
    }
    assert(rows.length > start)
    console.log('Verified', seed, rows.length - start, 'approaches')
  }
  assert.equal(rows.length, pilot ? 13 : 90)
  return { rows, seeds, approaches, sightings }
}

export function replay(input: string, output: string, pilot = false) {
  const { rows, seeds } = evaluate(input, pilot, compare)
  const result = summarize(rows)
  if (!pilot) {
    assert.equal(result.replays, 85)
    assert.equal(result.earlier.rivals, 137)
    assert.equal(result.exclusive.rivals, 41)
  }
  const data = JSON.stringify(rows) + '\n'
  const report = { approaches, sightings, digest: hash(data), seeds, ...result }
  writeFileSync(join(output, 'removals.json'), data, { flag: 'wx' })
  writeFileSync(join(output, 'omissions.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
}

if (import.meta.main) replay(process.argv[2], process.argv[3])
