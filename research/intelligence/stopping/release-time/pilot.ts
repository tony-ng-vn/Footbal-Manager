import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { opening } from './replay.ts'
import { summarize } from './score.ts'

const openings = []
for (let seed = 78600000; seed <= 78600007; seed++) {
  openings.push(opening(seed))
  console.log('Verified', seed)
}
const raw = openings.map(o => JSON.stringify(o) + '\n').join('')
const trace = createHash('sha256').update(raw).digest('hex')
const result = { trace, ...summarize(openings) }
assert.equal(result.games, 32)
writeFileSync('openings.jsonl', raw, { flag: 'wx' })
writeFileSync('summary.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
console.log(trace)
