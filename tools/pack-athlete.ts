import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import type { Athlete } from '../src/body/athlete.ts'
import { restoreAthlete } from '../src/body/athlete-data.ts'

function difference(values: number[], stride: number) {
  for (let i = values.length - 1; i >= stride; i--) values[i] -= values[i - stride]
}

export function packAthlete(bytes: Uint8Array) {
  const json = gunzipSync(bytes).toString()
  const athlete: Athlete = JSON.parse(json)
  const { bones, clips, skin } = athlete
  const stride = bones.length * 4
  for (const { rotations } of Object.values(clips)) {
    assert(rotations.length % stride === 0, 'Incomplete footballer pose')
    difference(rotations, stride)
    difference(rotations, stride)
  }
  difference(skin.indices, 1)
  // Both haircuts share the same vertex order and most of the same surface.
  const { Coil, Sweep } = skin.shapes
  for (const field of ['position', 'normal'] as const) {
    const base = Coil[field], values = Sweep[field]
    assert.equal(values.length, base.length)
    for (let i = 0; i < values.length; i++) values[i] -= base[i]
  }
  const packed = gzipSync(JSON.stringify({ version: 1, athlete }), { level: 9 })
  assert.deepStrictEqual(restoreAthlete(JSON.parse(gunzipSync(packed).toString())), JSON.parse(json))
  return packed
}

export function packedAthlete(): Plugin {
  return {
    name: 'packed-athlete',
    apply: 'build',
    async load(id) {
      const dir = this.environment.config.root + '/src/body/'
      if (id !== dir + 'athlete-url.ts') return
      const input = dir + 'athlete.bin'
      this.addWatchFile(input)
      const source = packAthlete(await readFile(input))
      const ref = this.emitFile({ type: 'asset', name: 'athlete.bin', source })
      return 'export default import.meta.ROLLUP_FILE_URL_' + ref
    },
  }
}
