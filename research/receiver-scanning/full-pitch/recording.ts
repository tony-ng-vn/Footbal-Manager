import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { TICK_HZ } from '../../../src/types.ts'
import type { MatchFrame, Runner } from '../../../src/small-match/model.ts'
import { observer } from './sightings.ts'

type Side = { roster: { number: number, peripheral: number }[] }
export type Recording = {
  seed: number, offset?: number, hz: number, frames: MatchFrame[], events: unknown[],
  config: { seed: number, teams: [Side, Side] }
}

export function load(path: string): Recording {
  const data: Recording = JSON.parse(gunzipSync(readFileSync(path)).toString('utf8'))
  assert.equal(data.hz, TICK_HZ)
  assert.equal(data.seed, data.config.seed)
  const ids = data.frames[0].players.map(p => p.id)
  assert.equal(new Set(ids).size, 22)
  for (const [i, f] of data.frames.entries()) {
    assert.equal(f.tick, i)
    assert.deepEqual(f.players.map(p => p.id), ids)
  }
  return data
}

export function width(data: Recording, p: Pick<Runner, 'team' | 'number'>) {
  const profile = data.config.teams[p.team].roster.find(r => r.number === p.number)
  assert.ok(profile && Number.isFinite(profile.peripheral))
  return profile.peripheral
}

export function eyes(data: Recording) {
  return data.frames[0].players.map(p => observer(width(data, p)))
}
