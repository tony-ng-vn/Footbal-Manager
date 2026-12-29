export const footWidth = 13 // ankle, heel, forefoot, sole clearance and flat support pose
export const actionWidth = (bones: string[]) => 3 + bones.length*4 + 2*footWidth

type Header =
  | { bones: string[], scale: number, clips: Record<string, { count: number, hz: number }> }
  | { segments: { axes: unknown[] }[], scale: number, hz: number, clips: Record<string, number> }

// FNV-1a identifies the generator output across builds and catches accidental
// damage, including a changed delta that still decodes to the right length.
export function motionChecksum(values: Uint8Array | number[]) {
  let hash = 2166136261
  for (let i = 0; i < values.length; i++) hash = Math.imul(hash ^ values[i], 16777619)
  return hash >>> 0
}

// Both generators write a byte-counted JSON header, then frames of int16s.
// The header can end on an odd byte, including in the current recordings.
export function motionHeader<T>(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const start = 4 + data.getUint32(0, true)
  if (start > bytes.length) throw new RangeError('Truncated motion header')
  const header: T = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start)))
  return { data, start, header }
}

export function motionLayout(bytes: Uint8Array) {
  const { data, start, header } = motionHeader<Header>(bytes)
  if (!Number.isFinite(header.scale) || header.scale <= 0) throw new RangeError('Invalid motion scale')
  const width = 'bones' in header ? actionWidth(header.bones)
    : header.segments.reduce((n, segment) => n + segment.axes.length, 7) // root xyz and quaternion
  if (!Number.isSafeInteger(width) || width <= 0) throw new RangeError('Invalid motion frame width')
  const clips = 'bones' in header ? Object.values(header.clips)
    : Object.values(header.clips).map(count => ({ count, hz: header.hz }))
  let frames = 0
  for (const { count, hz } of clips) {
    if (!Number.isFinite(hz) || hz <= 0) throw new RangeError('Invalid motion sample rate')
    if (!Number.isSafeInteger(count) || count <= 0) throw new RangeError('Invalid motion frame count')
    frames += count
  }
  if (!frames) throw new RangeError('Missing motion frames')
  return { data, start, width, frames }
}

// The build stores each channel in time order. Integrate twice modulo 2^16
// to recover the exact samples, including jumps across clip boundaries.
export function unpackMotion(bytes: Uint8Array, expected: number) {
  const { data, start, width, frames } = motionLayout(bytes)
  if (width * frames > bytes.length - start) throw new RangeError('Truncated motion data')
  const raw = new Uint8Array(start + 2 * width * frames)
  raw.set(bytes.subarray(0, start))
  const out = new DataView(raw.buffer)
  let cursor = start
  for (let channel = 0; channel < width; channel++) {
    let value = 0, delta = 0
    for (let f = 0; f < frames; f++) {
      let change = data.getInt8(cursor++)
      if (change === -128) {
        change = data.getInt16(cursor, true)
        cursor += 2
      }
      delta = (delta + change) & 0xffff
      value = (value + delta) & 0xffff
      out.setUint16(start + 2 * (f * width + channel), value, true)
    }
  }
  if (cursor !== bytes.length) throw new RangeError('Unexpected trailing motion data')
  if (motionChecksum(raw) !== expected) throw new RangeError('Motion data does not match this build')
  return raw.buffer
}
