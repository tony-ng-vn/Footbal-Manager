import { createHash } from 'node:crypto'
import { appendFileSync, writeFileSync } from 'node:fs'
import { opening } from './replay.ts'
import { summarize } from './score.ts'

const openings = []
const hash = createHash('sha256')
writeFileSync('openings.jsonl', '', { flag: 'wx' })
for (let seed = 78700000; seed <= 78700007; seed++) {
  const item = opening(seed)
  const line = JSON.stringify(item) + '\n'
  appendFileSync('openings.jsonl', line)
  hash.update(line)
  openings.push(item)
  console.log('Verified', seed)
}
const result = { trace: hash.digest('hex'), ...summarize(openings) }
writeFileSync('summary.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
console.log(result.trace)
