import { isAscii } from 'node:buffer'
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

export const historyLimit = 1024 * 1024
type Reply = { fileSize: number, key: string, range: string, prefix?: string, body: string }

const comma = ','.charCodeAt(0)
const closing = Buffer.from(']}\n')
type Published = { end: number, count: number, key: string, revision: string, digest: Hash }

// StepWriter emits an ASCII envelope with a simple run id. Parse the entire
// array in isolation so extra or duplicate top-level properties cannot hide
// behind a matching header and trailer. Other formats use the full parser.
function publishedRows(file: Buffer, text: string | undefined, previous?: Published) {
  if (!file.subarray(-closing.length).equals(closing) || !isAscii(file)) return
  const header = /^\{"id":"([\w.-]+)","snapshots":\[/.exec(file.toString('ascii', 0, 128))
  if (!header) return

  let append: { prior: Published, key: string } | undefined
  if (previous && file[previous.end] === comma) {
    // Reconstruct the previous file's hash from fresh bytes. Continue the
    // same hash over the comma and new rows for the next request.
    const bytes = createHash('sha256').update(file.subarray(0, previous.end))
    if (bytes.copy().update(closing).digest('base64url') === previous.key) {
      append = { prior: previous, key: bytes.update(file.subarray(previous.end)).digest('base64url') }
    }
  }
  try {
    const start = append ? append.prior.end + 1 : header[0].length - 1
    const end = file.length - closing.length + 1
    const array = text?.slice(start, end) ?? file.toString('ascii', start, end)
    const snapshots = JSON.parse(append ? '[' + array : array)
    // An empty suffix would accept a trailing comma. Let the full parser decide.
    if (snapshots.length) return { id: header[1], snapshots, append }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

// Keep one verified prefix per feed and at most 1 MiB of request and reply text.
export function createHistoryRange() {
  let parsed: { rows: Json[], digest: Hash } | undefined
  let published: Published | undefined
  let reply: Reply | undefined
  function historyRange(file: Buffer, range: string, prefix?: string, fingerprint?: string) {
    const text = file.length <= historyLimit ? file.toString() : undefined
    const fileHash = () => fingerprint ??= hash('sha256', file, 'base64url')
    const key = () => text ?? fileHash()
    if (reply?.range === range && reply.prefix === prefix && reply.fileSize === file.length &&
        reply.key === key()) return reply.body

    const match = range.match(/^(\d{1,10})-(\d{1,10})$/)
    if (!match) return null
    const from = Number(match[1]), through = Number(match[2])
    const prior = published?.count === from && published.revision === prefix ? published : undefined
    const rows = publishedRows(file, text, prior)
    const { id, snapshots } = rows ?? JSON.parse(text ?? file.toString())
    // A verified append starts at 'from'. Every other parse starts at epoch zero.
    const offset = rows?.append?.prior.count ?? 0
    if (!Array.isArray(snapshots) || from > through || through - offset >= snapshots.length) return null

    let cached = rows?.append?.prior.digest
    if (!cached && parsed?.rows.length === from && parsed.rows.every((row, i) => sameJson(row, snapshots[i]))) {
      cached = parsed.digest
    }
    const digest = cached?.copy() ?? createHash('sha256')
    let replace = false
    for (let i = cached ? from : 0; i <= through; i++) {
      if (!offset && i === from && prefix !== undefined) replace = digest.copy().digest('base64url') !== prefix
      const row = snapshots[i - offset]
      if (row?.epoch !== i) return null
      digest.update(JSON.stringify(row))
    }
    const revision = digest.copy().digest('base64url')
    const body = JSON.stringify({
      id, from: replace ? undefined : from, revision,
      snapshots: snapshots.slice(replace ? 0 : from - offset, through + 1 - offset),
    })
    // A trainer may already have published beyond the advertised epoch.
    // Only a complete, validated array can become the next byte prefix.
    if (rows?.append) fingerprint = rows.append.key
    published = rows && through + 1 === offset + snapshots.length
      ? { end: file.length - closing.length, count: through + 1, key: fileHash(), revision, digest } : undefined
    parsed = !published && !offset && text !== undefined && Buffer.byteLength(text) <= historyLimit
      ? { rows: snapshots.slice(0, through + 1), digest } : undefined
    const bytes = range.length + Buffer.byteLength(prefix ?? '') + Buffer.byteLength(body)
    reply = bytes < historyLimit && bytes + Buffer.byteLength(key()) <= historyLimit
      ? { fileSize: file.length, key: key(), range, prefix, body } : undefined
    return body
  }

  // A short read can displace the verified prefix. Only skip validation if a
  // full read would leave the same prefix in place for the trainer's next append.
  historyRange.initialKey = (size: number, range: string) =>
    published && published.end + closing.length === size && range === '0-' + (published.count - 1)
      ? published.key : undefined
  return historyRange
}
