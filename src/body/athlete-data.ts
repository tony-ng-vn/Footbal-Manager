import type { Athlete } from './athlete.ts'

function accumulate(values: number[], stride: number) {
  for (let i = stride; i < values.length; i++) values[i] += values[i - stride]
}

export function restoreAthlete(data: Athlete | { version: number, athlete: Athlete }) {
  if (!('version' in data)) return data
  if (data.version !== 1) throw new Error('Unknown footballer format')
  const { bones, clips, skin } = data.athlete
  // Each frame has four quaternion components per bone. Undo two differences
  // along time, restarting each channel at the beginning of each take.
  const stride = bones.length * 4
  for (const { rotations } of Object.values(clips)) {
    accumulate(rotations, stride)
    accumulate(rotations, stride)
  }
  accumulate(skin.indices, 1)
  const { Coil, Sweep } = skin.shapes
  for (const field of ['position', 'normal'] as const) {
    const base = Coil[field], values = Sweep[field]
    for (let i = 0; i < values.length; i++) values[i] += base[i]
  }
  return data.athlete
}
