import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { match, reference } from '../src/eleven/match.ts'
import { TICK_HZ } from '../src/types.ts'

test('plain and compressed exports preserve the expanded replay across chunks', t => {
  const dir = mkdtempSync(join(tmpdir(), 'match-export-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const config = reference(83167)
  const samples = [...match(config, { seconds: 2 })]
  const expected = JSON.stringify({ seed: config.seed, frames: samples.map(s => s.frame),
    events: samples.flatMap(s => s.events), changes: samples.flatMap(s => s.changes), config, hz: TICK_HZ })
  const run = (file: string, seconds: string) => execFileSync(process.execPath,
    [join(import.meta.dirname, 'play-match.ts'), '--seed', String(config.seed), '--seconds=' + seconds, '--record', file],
    { stdio: 'pipe' })
  for (const name of ['clip.json', 'clip.json.gz']) {
    const file = join(dir, name)
    run(file, '2')
    const bytes = readFileSync(file)
    assert.equal((name.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString(), expected)
    assert.throws(() => run(file, '-1'), /Invalid period/)
    assert.deepEqual(readFileSync(file), bytes)
  }
  assert.deepEqual(readdirSync(dir).sort(), ['clip.json', 'clip.json.gz'])
})
