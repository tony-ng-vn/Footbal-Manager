// Ball, score and period stay directly readable for camera scans and keeper traces.
export const header = 6
const words = (a: Float32Array) => new Int32Array(a.buffer, a.byteOffset, a.length)
const tagBytes = (count: number, stride: number) => Math.ceil(count * (stride - header) / 4)
const padding = 2 // Read four bytes even when the last difference occupies only two.

// Subtract Float32 bit patterns modulo 2^32, starting from zero in each packet.
// Four two-bit tags per byte select a signed difference of 0, 2, 3 or 4 bytes.
export function packPoses(poses: Float32Array, count: number, stride: number) {
  const src = words(poses), headers = new Int32Array(count * header)
  const bytes = new Uint8Array(poses.byteLength - headers.byteLength)
  const data = new DataView(bytes.buffer)
  let end = tagBytes(count, stride)
  for (let row = 0, i = 0, k = 0; row < count; row++) {
    for (let j = 0; j < header; j++) headers[row * header + j] = src[i++]
    for (let j = header; j < stride; j++, i++, k++) {
      const delta = (src[i] - (row ? src[i - stride] : 0)) | 0
      if (!delta) continue
      const tag = delta === (delta << 16 >> 16) ? 1 : delta === (delta << 8 >> 8) ? 2 : 3
      if (end + 4 > bytes.length) return
      bytes[k >>> 2] |= tag << (2 * (k % 4))
      data.setInt32(end, delta, true)
      end += tag + 1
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
    if (tag) end += tag + 1
  }
  if (end + padding !== bytes.length || bytes.at(-1) || bytes.at(-2) ||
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
      const shift = (3 - tag) * 8
      const delta = tag ? data.getInt32(start, true) << shift >> shift : 0
      dst[i] = (row ? dst[i - stride] : 0) + delta
      if (tag) start += tag + 1
    }
  }
}
