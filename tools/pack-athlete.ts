import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import { fittedAthlete, type Athlete } from '../src/body/athlete.ts'
import { mapAthleteArrays, parseAthlete, restoreAthlete, rightPartner, transpose, type Residuals } from '../src/body/athlete-data.ts'
import { loadSimplifier } from '../src/body/detail.ts'
import { mirrorChannels } from '../src/body/mirror.ts'
import { motionChecksum } from '../src/body/motion-data.ts'

function difference(values: number[], stride: number) {
  for (let i = values.length - 1; i >= stride; i--) values[i] -= values[i - stride]
}

function zigzag(value: number) {
  return (value << 1) ^ (value >> 31)
}

function bytePlanes(values: number[], planes: Buffer[]) {
  // Zigzag puts small differences of either sign near zero. Store each
  // byte position together so gzip can compress runs of high zeros.
  let mask = 0
  for (const value of values) {
    assert.equal(value | 0, value, 'Expected a signed 32-bit footballer sample')
    mask |= zigzag(value)
  }
  const width = Math.max(1, Math.ceil((32 - Math.clz32(mask)) / 8))
  const count = values.length
  const bytes = Buffer.alloc(width * count)
  for (let i = 0; i < count; i++) {
    const word = zigzag(values[i])
    for (let j = 0; j < width; j++) bytes[j * count + i] = word >>> (8 * j)
  }
  planes.push(bytes)
  return [count, width]
}

export async function packAthlete(bytes: Uint8Array) {
  const json = gunzipSync(bytes).toString()
  const athlete: Athlete = JSON.parse(json)
  // Reduce the exact fitted meshes before changing the source data for storage.
  const simplifiedIndices = await loadSimplifier()
  const { geometry } = fittedAthlete(athlete)
  const crop = geometry('Crop'), sweep = geometry('Sweep')
  function blocks(level: 'middle' | 'tactical') {
    const Crop = Array.from(simplifiedIndices(crop, level))
    const Sweep = Array.from(simplifiedIndices(sweep, level))
    difference(Crop, 1)
    difference(Sweep, 1)
    // Keep corresponding runs of triangles within gzip's 32 KiB window.
    const chunks = []
    const size = 4096
    for (let i = 0; i < Math.max(Crop.length, Sweep.length); i += size)
      chunks.push({ Crop: Crop.slice(i, i + size), Sweep: Sweep.slice(i, i + size) })
    return chunks
  }
  const levels = { tactical: blocks('tactical'), middle: blocks('middle') }
  const { bones, clips, skin } = athlete
  const stride = bones.length * 4
  for (const clip of Object.values(clips)) {
    const { rotations } = clip
    difference(rotations, stride)
    difference(rotations, stride)
    clip.rotations = transpose(rotations, stride)
  }
  // Group the mostly zero differences for gzip. Leave each take in place
  // so the exported clip order, focus and other metadata survive unchanged.
  const residuals: Residuals = {}
  for (const [name, left] of Object.entries(clips)) {
    const right = rightPartner(clips, name)
    if (!right || right.rotations.length !== left.rotations.length) continue
    const checksum = motionChecksum(left.rotations)
    mirrorChannels(bones, left.rotations, right.rotations, -1)
    residuals[name] = { values: left.rotations, checksum }
    left.rotations = []
  }
  difference(skin.indices, 1)
  // Both haircuts share the same vertex order and most of the same surface.
  const { Coil, Sweep } = skin.shapes
  for (const field of ['position', 'normal'] as const) {
    const base = Coil[field], values = Sweep[field]
    assert.equal(values.length, base.length)
    for (let i = 0; i < values.length; i++) values[i] -= base[i]
  }
  difference(Coil.position, 3)
  const data = { version: 3, athlete, levels, residuals }
  const planes: Buffer[] = []
  mapAthleteArrays(data, values => bytePlanes(values, planes))
  // Format byte, checksum, then the usual length-prefixed motion header.
  const header = Buffer.from(JSON.stringify(data))
  const bytesOut = Buffer.concat([Buffer.alloc(9), header, ...planes])
  bytesOut[0] = 4
  bytesOut.writeUInt32LE(header.length, 5)
  bytesOut.writeUInt32LE(motionChecksum(bytesOut.subarray(5)), 1)
  const packed = gzipSync(bytesOut, { level: 9 })
  assert.deepStrictEqual(restoreAthlete(parseAthlete(gunzipSync(packed))).athlete, JSON.parse(json))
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
      const source = await packAthlete(await readFile(input))
      const ref = this.emitFile({ type: 'asset', name: 'athlete.bin', source })
      return 'export default import.meta.ROLLUP_FILE_URL_' + ref
    },
  }
}
