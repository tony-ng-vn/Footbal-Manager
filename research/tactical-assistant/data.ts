import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import type { Opening, RecordRow } from './collect.ts'
import { menu } from './replay.ts'
import { seeds, type Split } from './splits.ts'

export function validate(rows: RecordRow[], split: Split) {
  rows.sort((a, b) => a.seed - b.seed)
  assert.deepEqual(rows.map(r => r.seed), seeds(split))
  const openings: Opening[] = []
  const missing: number[] = []
  for (const r of rows) {
    assert.equal(r.split, split)
    if (r.missing) {
      assert(!r.outcomes && !r.state)
      missing.push(r.seed)
      continue
    }
    const { state: s, outcomes } = r
    assert.match(r.prefix, /^[a-f0-9]{64}$/)
    assert(s.now.progress < 0 && s.now.possession !== 'loose')
    const build = s.now.possession === 'us'
    assert(build ? s.buildUp.risk >= 4 && s.now.pressure >= 2 : s.defence.risk >= 4 && s.now.behind > 0)
    assert.deepEqual(s.allowed, ['hold', build ? 'support_plus_3m' : 'line_minus_4m'])
    assert.equal(outcomes.length, menu.length)
    for (const windows of outcomes) {
      assert.deepEqual(windows.map(w => w.seconds), [60, 180, 300, 120])
      for (const w of windows) {
        assert(Number.isFinite(w.territory))
        for (const pair of [w.shots, w.entries, w.goals])
          assert(pair.length === 2 && pair.every(n => Number.isInteger(n) && n >= 0))
      }
    }
    openings.push(r)
  }
  assert(openings.length && new Set(openings.map(r => r.prefix)).size === openings.length)
  return { openings, missing }
}

export function read(folder: string, split: Split) {
  const base = join(folder, split + '.jsonl')
  let data
  try { data = readFileSync(base) }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    data = gunzipSync(readFileSync(base + '.gz'))
  }
  return validate(data.toString().trim().split('\n').map(line => JSON.parse(line)), split)
}
