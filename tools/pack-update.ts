import { mapUpdateRows, mapWeights, validWeightShape } from '../src/training-history.ts'

function encode(row: number[]) {
  if (!Array.isArray(row) || !row.length) throw new Error('Missing update row')
  const bytes = Buffer.alloc(row.length * 4)
  for (let i = 0; i < row.length; i++) {
    const n = row[i]
    if (!Number.isFinite(n) || Math.fround(n) !== n) throw new Error('Not a float32')
    bytes.writeFloatLE(n, i * 4)
  }
  return bytes.toString('base64')
}

// Ranges are already canonical JSON with a revision over the original rows.
// Whole update files need the extra check for numbers JSON would rewrite.
export function packTraining(body: Buffer | string, size: number) {
  if (size > 4 * 1024 * 1024) return
  try {
    const data = JSON.parse(body.toString())
    if (typeof body === 'string') {
      if (!data.id || typeof data.id !== 'string') return
      for (const row of data.snapshots) {
        if (!validWeightShape(row.weights)) return
        row.weights = mapWeights(row.weights, encode)
      }
    } else data.batches = mapUpdateRows(data.batches, encode)
    const packed = JSON.stringify(data, typeof body === 'string' ? undefined : (_, value) => {
      // JSON.stringify would silently change these numbers outside packed rows.
      if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0))) throw new Error()
      return value
    })
    if (Buffer.byteLength(packed) < size) return packed
  } catch {
    // Fall back to the complete original response, even for one invalid row.
  }
}
