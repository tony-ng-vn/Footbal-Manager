import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { seeds } from '../core/seeds.ts'
import { readJson, writeJson } from './lib/io.mjs'
import { replaysFor } from './lib/pipeline.mjs'

test('a partial recording restores the requested side without playing the retained team', t => {
  const dir = mkdtempSync(join(tmpdir(), 'rl-media-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const away = join(dir, 'specs/away.json')
  const leftSpec = join(dir, 'specs/left.json')
  writeJson(away, { label: 'away' })
  writeJson(leftSpec, { label: 'left' })
  writeJson(join(dir, 'specs/right.json'), { label: 'right' })
  const clip = { id: 'scan', kind: 'compare', seed: seeds('00-smoke', 'demo', 1)[0], env: '3v3',
    from: .1, to: .3, gaze: true, focus: ['home-8'], caption: 'Same opening',
    left: { label: 'First', home: 'specs/left.json', away },
    right: { label: 'Second', home: './specs/right.json', away } }
  const media = { experiment: '00-smoke', sample: true, clips: [clip] }
  const manifest = join(dir, 'media.json')
  writeJson(manifest, media)
  const options = { out: dir, recorder: '', log() {} }
  const [{ left, right }] = replaysFor(dir, media, options).clips
  const expected = readFileSync(right.file)
  const alias = join(dir, 'replays/scan-left.json.gz')
  renameSync(left.file, alias)
  utimesSync(alias, 1, 1)
  unlinkSync(right.file)

  // The cached side was made in a checkout whose policy is unavailable here.
  writeJson(leftSpec, { label: 'left', modules: [{ hook: 'attention', module: 'unavailable.ts' }] })
  assert.throws(() => replaysFor(dir, media, { ...options, record: false }), /No recording for scan.right/)
  const { clips: [resumed], warnings } = replaysFor(dir, media, options)
  assert.equal(resumed.left.file, alias)
  assert.equal(resumed.left.key, left.key)
  assert.match(warnings[0], /scan-left.json.gz is older/)
  assert.deepEqual(readFileSync(right.file), expected)
  assert.deepEqual(readJson(manifest), media)
  assert.deepEqual(readdirSync(join(dir, 'replays')).sort(), ['scan-left.json.gz', 'scan.right.json.gz'])
})

test('rerecord leaves experiment-owned recordings alone and still requires them', t => {
  const dir = mkdtempSync(join(tmpdir(), 'rl-owned-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const seed = seeds('00-smoke', 'demo', 1)[0]
  const file = join(dir, 'replays/drill.json')
  writeJson(file, { seed, frames: [{ tick: 0 }, { tick: 1 }] })
  writeJson(join(dir, 'team.json'), { label: 'team' })
  const media = { clips: [{ id: 'test', kind: 'compare', seed, env: '3v3', to: .05,
    left: { recording: 'drill.json' }, right: { home: 'team.json', away: 'team.json' } }] }
  writeJson(join(dir, 'media.json'), media)
  const options = { out: dir, recorder: '', rerecord: true, log() {} }
  const [{ left, right }] = replaysFor(dir, media, options).clips
  assert.equal(left.file, file)
  assert.equal(right.replay.seed, seed)
  assert.deepEqual(readdirSync(join(dir, 'replays')).sort(), ['drill.json', 'test.right.json.gz'])
  unlinkSync(file)
  assert.throws(() => replaysFor(dir, media, options), /No recording for drill.json/)
})
