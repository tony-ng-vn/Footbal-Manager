import type { Athlete } from './athlete.ts'
import type { Haircut } from './head.ts'
import type { Detail } from './detail.ts'
import { motionChecksum, motionHeader } from './motion-data.ts'
import { mirrorChannels } from './mirror.ts'

type Reduced = Exclude<Detail, 'close'>
export type Levels = Record<Haircut, Record<Reduced, Uint32Array>>
export type Residuals = Record<string, { values: number[], checksum: number }>
type Packed = {
  version: number, athlete: Athlete, levels?: Record<Reduced, Record<Haircut, number[]>[]>
  residuals?: Residuals
}

// The binary envelope keeps the v3 structure. Only these integer fields
// become [count, bytes per value], so metadata never acts as a marker.
export function mapAthleteArrays({ athlete, levels, residuals }: Required<Packed>, map: (values: number[]) => number[]) {
  const { skin, clips } = athlete
  for (const shape of [skin.shapes.Coil, skin.shapes.Sweep]) {
    shape.position = map(shape.position)
    shape.normal = map(shape.normal)
  }
  skin.indices = map(skin.indices)
  skin.joints = map(skin.joints)
  skin.weights = map(skin.weights)
  for (const clip of Object.values(clips)) clip.rotations = map(clip.rotations)
  for (const blocks of Object.values(levels)) for (const block of blocks) {
    block.Crop = map(block.Crop)
    block.Sweep = map(block.Sweep)
  }
  for (const entry of Object.values(residuals)) entry.values = map(entry.values)
}

export function parseAthlete(bytes: Uint8Array): Athlete | Packed {
  // Original exports and v1-v3 downloads are plain JSON after gunzip.
  if (bytes[0] !== 4) return JSON.parse(new TextDecoder().decode(bytes))
  const payload = bytes.subarray(5)
  const checksum = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, true)
  if (motionChecksum(payload) !== checksum) throw new Error('Damaged footballer data')
  const { header, start } = motionHeader<Required<Packed>>(payload)
  if (header.version !== 3) throw new Error('Unknown footballer format')
  let offset = start
  mapAthleteArrays(header, field => {
    if (!Array.isArray(field) || field.length !== 2) throw new Error('Invalid footballer array')
    const [count, width] = field
    if (!Number.isSafeInteger(count) || count < 0 ||
        !Number.isInteger(width) || width < 1 || width > 4 || count * width > payload.length - offset)
      throw new Error('Invalid footballer array')
    const values = new Array<number>(count)
    for (let i = 0; i < count; i++) {
      let word = payload[offset + i]
      for (let j = 1; j < width; j++) word |= payload[offset + i + j * count] << (8 * j)
      values[i] = (word >>> 1) ^ -(word & 1)
    }
    offset += count * width
    return values
  })
  if (offset !== payload.length) throw new Error('Trailing footballer data')
  return header
}

// Put each rotation channel's changes together for gzip. Transposing the
// result with the frame count as its width restores frame order.
export function transpose(values: number[], width: number) {
  if (!Number.isInteger(width) || width <= 0 || values.length % width) throw new Error('Incomplete footballer pose')
  const result = new Array<number>(values.length)
  let index = 0
  for (let c = 0; c < width; c++)
    for (let i = c; i < values.length; i += width) result[index++] = values[i]
  return result
}

function accumulate(values: number[], stride: number) {
  for (let i = stride; i < values.length; i++) values[i] += values[i - stride]
}

export function rightPartner(clips: Athlete['clips'], name: string) {
  return name.endsWith('_L') ? clips[name.slice(0, -1) + 'R'] : undefined
}

export function restoreAthlete(data: Athlete | Packed): { athlete: Athlete, levels?: Levels } {
  if (!('version' in data)) return { athlete: data }
  if (data.version !== 1 && data.version !== 2 && data.version !== 3) throw new Error('Unknown footballer format')
  const { bones, clips, skin } = data.athlete
  if (data.version === 3) {
    if (!data.residuals) throw new Error('Missing footballer residuals')
    for (const [name, { values, checksum }] of Object.entries(data.residuals)) {
      const left = clips[name], right = rightPartner(clips, name)
      if (!left || left.rotations.length || !right) throw new Error('Invalid footballer pair')
      mirrorChannels(bones, values, right.rotations, 1)
      if (motionChecksum(values) !== checksum) throw new Error('Damaged footballer pair')
      left.rotations = values
    }
  }
  // Each frame has four quaternion components per bone. Undo two differences
  // along time, restarting each channel at the beginning of each take.
  const stride = bones.length * 4
  for (const clip of Object.values(clips)) {
    if (data.version >= 2) clip.rotations = transpose(clip.rotations, clip.rotations.length / stride)
    const { rotations } = clip
    accumulate(rotations, stride)
    accumulate(rotations, stride)
  }
  accumulate(skin.indices, 1)
  const { Coil, Sweep } = skin.shapes
  if (data.version >= 2) accumulate(Coil.position, 3)
  for (const field of ['position', 'normal'] as const) {
    const base = Coil[field], values = Sweep[field]
    for (let i = 0; i < values.length; i++) values[i] += base[i]
  }
  const { athlete, levels } = data
  if (data.version === 1) return { athlete }
  if (!levels) throw new Error('Missing footballer indices')
  const indices = (hair: Haircut, level: Reduced) => {
    const blocks = levels[level]
    const count = blocks.reduce((sum, block) => sum + block[hair].length, 0)
    if (!count || count % 3) throw new Error('Incomplete footballer triangles')
    const result = new Uint32Array(count)
    let vertex = 0, i = 0
    for (const block of blocks) for (const delta of block[hair]) {
      vertex += delta
      if (!Number.isInteger(vertex) || vertex < 0 || vertex >= skin.panels.length) throw new Error('Invalid footballer index')
      result[i++] = vertex
    }
    return result
  }
  const mesh = (hair: Haircut) => ({ middle: indices(hair, 'middle'), tactical: indices(hair, 'tactical') })
  return { athlete, levels: { Crop: mesh('Crop'), Sweep: mesh('Sweep') } }
}
