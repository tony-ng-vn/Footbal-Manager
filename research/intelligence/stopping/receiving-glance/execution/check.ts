import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { audit, type Comparison } from './audit.ts'
import { summarize } from './summary.ts'

function checked(path: string, digest: string) {
  const bytes = readFileSync(path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, 'The original evidence changed')
  return bytes.toString()
}

const [, , source, folder] = process.argv
const trace = '670142f91ec33ceb649c97caea6b7ef3d39ac8f2153b2c63ae9235b1eb0ce051'
const choices = '9d63504575e0464194acd5579872ec255bdb3f653223c62104f5ae4386ac0bfd'
const lines = checked(source, trace).trimEnd().split('\n')
const recorded: Comparison[] = JSON.parse(checked(join(folder, 'choices.json'), choices))
const seeds = [...new Set(recorded.map(r => r.seed))]
assert.deepEqual(seeds, Array.from({ length: 8 }, (_, i) => 78700000 + i))
const rows = lines.flatMap((line, i) => {
  const opening = JSON.parse(line)
  assert.equal(opening.seed, seeds[i])
  const result = audit(opening, recorded)
  console.log('Verified', opening.seed, result.length, 'pairs of receiving paths')
  return result
})
assert.equal(rows.length, recorded.length)
const execution = summarize(rows, seeds)
writeFileSync(join(folder, 'execution.json'), JSON.stringify(rows) + '\n', { flag: 'wx' })
writeFileSync(join(folder, 'contact.json'), JSON.stringify({ trace, choices, execution }, null, 2) + '\n', { flag: 'wx' })
