import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import type { Opening, RecordRow } from './collect.ts'
import { menu } from './replay.ts'
import { seeds, type Split } from './splits.ts'
import { eligible, windowSeeds } from './windows.ts'
import { TICK_HZ } from '../../src/types.ts'

type Scope = 'initial' | 'all' | 'later'
export function validate(rows: RecordRow[], split: Split, scope: Scope = 'initial') {
  rows.sort((a, b) => a.seed - b.seed)
  assert.deepEqual(rows.map(r => r.seed), scope === 'later' ? windowSeeds(split) : seeds(split, scope))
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
    const alarm = build ? s.buildUp.risk >= 4 && s.now.pressure >= 2 : s.defence.risk >= 4 && s.now.behind > 0
    if (scope === 'later') {
      const tick = (5400 - s.secondsLeft) * TICK_HZ
      assert(Number.isInteger(s.secondsLeft) && eligible({ ...s.now, tick }, r.seed, 0))
      const key = build ? 'support' : 'line'
      assert(s.cooldownS === 0 && s.plan[key] === s.baseline[key])
      assert.equal(s.triggered, alarm)
      assert(s.signals)
      const { shortOptions, escapeRate, breaches } = s.signals
      assert(shortOptions === null ? !build : Number.isInteger(shortOptions) && shortOptions >= 0 && shortOptions <= 10)
      assert(escapeRate === null || Number.isFinite(escapeRate) && escapeRate >= 0 && escapeRate <= 1)
      assert(Number.isInteger(breaches) && breaches >= 0)
    } else assert(alarm)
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

function load(base: string): RecordRow[] {
  let data
  try { data = readFileSync(base) }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    data = gunzipSync(readFileSync(base + '.gz'))
  }
  return data.toString().trim().split('\n').map(line => JSON.parse(line))
}

export function read(folder: string, split: Split, scope: Scope) {
  const rows = load(join(folder, split + '.jsonl'))
  if (scope === 'all') rows.push(...load(join(folder, split + '-extra.jsonl')))
  return validate(rows, split, scope)
}
