import { mapUpdateRows } from '../src/training-history.ts'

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

// Keep synchronous parsing bounded. The trainer writes about 1 MiB per standard epoch.
export function packUpdate(file: Buffer) {
  if (file.length > 4 * 1024 * 1024) return
  try {
    const data = JSON.parse(file.toString())
    data.batches = mapUpdateRows(data.batches, encode)
    const packed = JSON.stringify(data, (_, value) => {
      // JSON.stringify would silently change these numbers outside packed rows.
      if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0))) throw new Error()
      return value
    })
    if (Buffer.byteLength(packed) < file.length) return packed
  } catch {
    // Unknown or malformed files still go through Watch's normal reader and validation.
  }
}
