import { createHash, hash, type Hash } from 'node:crypto'

// Both values come from JSON.parse. Keep object key order because the
// revision hashes JSON.stringify output, including nested weight arrays.
type Json = null | string | number | boolean | Json[] | { [key: string]: Json }

function sameJson(a: Json, b: Json): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i] && !sameJson(a[i], b[i])) return false
    }
    return true
  }
  if (Array.isArray(b)) return false
  const keys = Object.keys(a), other = Object.keys(b)
  return keys.length === other.length && keys.every((key, i) =>
    key === other[i] && sameJson(a[key], b[key]))
}

const limit = 1024 * 1024
type Reply = { fileSize: number, key: string, range: string, prefix?: string, body: string }

// Keep one verified prefix per feed and at most 1 MiB of request and reply text.
export function createHistoryRange() {
  let previous: { rows: Json[], digest: Hash } | undefined
  let reply: Reply | undefined
  return function historyRange(file: Buffer, range: string, prefix?: string) {
    // Each reader still reads the file. For large histories, hash the fresh
    // bytes only when comparing a reply or saving one that fits.
    const text = file.length <= limit ? file.toString() : undefined
    let fingerprint: string | undefined
    const key = () => text ?? (fingerprint ??= hash('sha256', file, 'base64url'))
    // Equal sizes also ensure a literal file cannot match a large file's fingerprint.
    if (reply?.range === range && reply.prefix === prefix && reply.fileSize === file.length &&
        reply.key === key()) return reply.body

    const match = range.match(/^(\d{1,10})-(\d{1,10})$/)
    if (!match) return null
    const from = Number(match[1]), through = Number(match[2])
    const { id, snapshots } = JSON.parse(text ?? file.toString())
    if (!Array.isArray(snapshots) || from > through || through >= snapshots.length) return null

    const cached = previous?.rows.length === from && previous.rows.every((row, i) => sameJson(row, snapshots[i]))
      ? previous.digest : undefined
    const digest = cached?.copy() ?? createHash('sha256')
    let replace = false
    for (let i = cached ? from : 0; i <= through; i++) {
      if (i === from && prefix !== undefined) replace = digest.copy().digest('base64url') !== prefix
      if (snapshots[i]?.epoch !== i) return null
      digest.update(JSON.stringify(snapshots[i]))
    }
    // Serialize here so callers never receive mutable references to cached rows.
    const body = JSON.stringify({
      id, from: replace ? undefined : from, revision: digest.copy().digest('base64url'),
      snapshots: snapshots.slice(replace ? 0 : from, through + 1),
    })
    previous = text !== undefined && Buffer.byteLength(text) <= limit
      ? { rows: snapshots.slice(0, through + 1), digest } : undefined
    const bytes = range.length + Buffer.byteLength(prefix ?? '') + Buffer.byteLength(body)
    reply = bytes < limit && bytes + Buffer.byteLength(key()) <= limit
      ? { fileSize: file.length, key: key(), range, prefix, body } : undefined
    return body
  }
}
