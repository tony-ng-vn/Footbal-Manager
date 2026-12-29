// Ball, score and period stay directly readable for camera scans and keeper traces.
export const header = 6
const words = (a: Float32Array) => new Int32Array(a.buffer, a.byteOffset, a.length)
const tagBytes = (count: number, stride: number) => Math.ceil(count * (stride - header) / 4)
const padding = 3 // Read four bytes even when the last difference occupies only one.

// Six 120 Hz steps move after each velocity update. A linear ramp from the
// previous vx or vy to the current one gives weights 5 and 7. Freeze this
// estimate in the packet format and correct its Float32 bits modulo 2^32.
const rounded = new Float32Array(1), bits = words(rounded)
function predict(poses: Float32Array, i: number, stride: number) {
  const prev = i - stride
  rounded[0] = poses[prev] + (5 * poses[prev + 3] + 7 * poses[i + 3]) / 240
  return Number.isFinite(rounded[0]) ? bits[0] : 0
}

// Each two-bit tag selects the signed byte width for its field.
// A player has x, y, facing, vx, vy, phase and gaze, in that order.
const coordinates = [0, 1, 2, 4], other = [0, 2, 3, 4]
const widths = [coordinates, coordinates, other, other, other, other, other]
export const body = widths.length

function fits(delta: number, length: number) {
  const shift = (4 - length) * 8
  return delta === (delta << shift >> shift)
}

export function packPoses(poses: Float32Array, count: number, stride: number) {
  const src = words(poses), headers = new Int32Array(count * header)
  const bytes = new Uint8Array(poses.byteLength - headers.byteLength)
  const data = new DataView(bytes.buffer)
  let end = tagBytes(count, stride)
  for (let row = 0, i = 0, k = 0; row < count; row++) {
    for (let j = 0; j < header; j++) headers[row * header + j] = src[i++]
    for (let j = header; j < stride; j++, i++, k++) {
      const field = k % body
      const prior = !row ? 0 : field < 2 ? predict(poses, i, stride) : src[i - stride]
      const delta = (src[i] - prior) | 0
      if (!delta) continue
      const sizes = widths[field]
      const tag = fits(delta, sizes[1]) ? 1 : fits(delta, sizes[2]) ? 2 : 3
      if (end + 4 > bytes.length) return
      bytes[k >>> 2] |= tag << (2 * (k % 4))
      data.setInt32(end, delta, true)
      end += sizes[tag]
    }
  }
  if (end + padding >= bytes.length) return
  bytes.fill(0, end, end + padding)
  return { poses: new Float32Array(headers.buffer), deltas: bytes.slice(0, end + padding) }
}

export function checkDeltas(bytes: Uint8Array, count: number, stride: number) {
  let end = tagBytes(count, stride)
  const size = count * (stride - header)
  if (bytes.length < end + padding || bytes.length >= size * 4)
    throw new Error('Invalid match recording pose size.')
  for (let k = 0; k < size; k++) {
    const tag = bytes[k >>> 2] >> (2 * (k % 4)) & 3
    end += widths[k % body][tag]
  }
  if (end + padding !== bytes.length || bytes.at(-1) || bytes.at(-2) || bytes.at(-3) ||
    (size % 4 && bytes[Math.floor(size / 4)] >> (2 * (size % 4))))
    throw new Error('Invalid match recording pose payload.')
}

export function unpackPoses(poses: Float32Array, bytes: Uint8Array, stride: number, output: Float32Array) {
  const headers = words(poses), dst = words(output)
  const count = headers.length / header
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let start = tagBytes(count, stride)
  for (let row = 0, i = 0, k = 0; row < count; row++) {
    for (let j = 0; j < header; j++) dst[i++] = headers[row * header + j]
    for (let j = header; j < stride; j++, i++, k++) {
      const tag = bytes[k >>> 2] >> (2 * (k % 4)) & 3
      const field = k % body
      const length = widths[field][tag]
      const shift = (4 - length) * 8
      const delta = tag ? data.getInt32(start, true) << shift >> shift : 0
      dst[i] = (row && field >= 2 ? dst[i - stride] : 0) + delta
      start += length
    }
    // Restore x and y only after this row's velocities are available.
    if (row) for (let p = i - stride + header; p < i; p += body) {
      dst[p] += predict(output, p, stride)
      dst[p + 1] += predict(output, p + 1, stride)
    }
  }
}
