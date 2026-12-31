import { staleAfter } from './training-poll.ts'

type Checkpoint = { epoch: number }
type Live = { id: string, epoch: number, time?: number }
type Monitor = { url: string, page?: Pick<Document, 'hidden' | 'addEventListener'> }

// Bind the server's revision to the exact array that passed validation.
const revisions = new WeakMap<Checkpoint[], string>()

// Appends keep row identity. Full files can also contain unchanged rows,
// in which case manual playback should stay at the selected frame.
export function checkpointChanged(previous: Checkpoint[], next: Checkpoint[], index: number) {
  return previous[index] !== next[index] && JSON.stringify(previous[index]) !== JSON.stringify(next[index])
}

// Normal polling waits for history. Recheck on tab return or when a
// progressing download has kept the visible monitor waiting a stale interval.
function watchReplacement({ url, page = document }: Monitor, live: Live, replace: () => void) {
  const finished = new AbortController()
  let checking = false
  let nextCheck = performance.now() + staleAfter
  async function check() {
    if (page.hidden || checking) return
    checking = true
    nextCheck = performance.now() + staleAfter
    try {
      const signal = AbortSignal.any([finished.signal, AbortSignal.timeout(5000)])
      const response = await fetch(url, { cache: 'no-store', signal })
      if (!response.ok) return
      const next = await response.json()
      if (!next?.id || typeof next.id !== 'string' || !Number.isSafeInteger(next.epoch) || next.epoch < 0) return
      const republished = next.epoch === live.epoch && live.time !== undefined &&
        Number.isFinite(next.time) && next.time > live.time
      if (next.id !== live.id || republished) replace()
    } catch {
      // A failed check says nothing about a download already in progress.
    } finally {
      checking = false
    }
  }
  page.addEventListener('visibilitychange', check, { signal: finished.signal })
  return {
    progress() {
      if (performance.now() >= nextCheck) void check()
    },
    stop() { finished.abort() },
  }
}

async function downloadJson(
  url: string, owner: AbortSignal, options: { headers?: Headers, status?: number, onChunk?: () => void },
) {
  owner.throwIfAborted()
  const request = new AbortController()
  const signal = AbortSignal.any([owner, request.signal])
  let timer: ReturnType<typeof setTimeout> | undefined
  // Bound silence before headers and between chunks, even on a long reconnect.
  function progress() {
    clearTimeout(timer)
    timer = setTimeout(() => request.abort(new DOMException('Download stalled', 'TimeoutError')), 5000)
  }

  progress()
  try {
    const response = await fetch(url, { cache: 'no-store', signal, headers: options.headers })
    const ok = options.status === undefined ? response.ok : response.status === options.status
    if (!ok || !response.body) {
      request.abort()
      throw new Error('Download unavailable')
    }
    progress()
    let bytes = 0
    const body = response.body.pipeThrough(new TransformStream({
      transform(chunk, output) {
        if (chunk.byteLength) {
          bytes += chunk.byteLength
          progress()
          options.onChunk?.()
        }
        output.enqueue(chunk)
      },
    }), { signal })
    const data = await new Response(body).json()
    signal.throwIfAborted()
    return { data, response, bytes }
  } finally {
    clearTimeout(timer)
  }
}

type Weights<T> = { w1: T[], w2: T[], b1: T, b2: T }

// Both trainers publish two dense layers. Hidden width and input count can vary.
export function validWeightShape(w: Weights<number[]>) {
  return w.w1.length > 0 && w.w2.length > 0 && w.b1.length === w.w1.length && w.b2.length === w.w2.length &&
    w.w1.every(row => row.length === w.w1[0].length) && w.w2.every(row => row.length === w.w1.length)
}

export function mapWeights<T, U>(w: Weights<T>, convert: (row: T) => U) {
  return { ...w, w1: w.w1.map(convert), b1: convert(w.b1), w2: w.w2.map(convert), b2: convert(w.b2) }
}

// Only optimizer updates carry parameter rows outside weights. In Timing
// checkpoints the gradient is a scalar and must stay in JSON.
export function mapUpdateRows<T, U>(batches: {
  gradient: T, m: T, v: T, weights: Weights<T>,
}[], convert: (row: T) => U) {
  return batches.map(batch => ({
    ...batch, gradient: convert(batch.gradient), m: convert(batch.m), v: convert(batch.v),
    weights: mapWeights(batch.weights, convert),
  }))
}

function decode(row: string) {
  if (typeof row !== 'string') throw new Error('Missing update row')
  const raw = atob(row)
  if (!raw.length || raw.length % 4) throw new Error('Incomplete update row')
  const view = new DataView(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) view.setUint8(i, raw.charCodeAt(i))
  const values = []
  for (let i = 0; i < raw.length; i += 4) {
    const value = view.getFloat32(i, true)
    if (!Number.isFinite(value)) throw new Error('Invalid parameter')
    values.push(value)
  }
  return values
}

// History has a poll loop. A manually opened update gets one more attempt
// only for a failed transfer, never for an HTTP error or invalid JSON.
export async function readUpdate(epoch: number, signal: AbortSignal, view: Pick<HTMLDetailsElement, 'open'>) {
  function load() {
    // Closing changes open immediately, before the queued toggle aborts the signal.
    if (!view.open) throw new DOMException('Update view closed', 'AbortError')
    const headers = new Headers({ 'X-Watch-Update': 'f32' })
    return downloadJson('/updates/' + epoch, signal, { status: 200, headers })
  }
  const { data, response, bytes } = await load().catch(error => {
    signal.throwIfAborted()
    if (!(error instanceof TypeError || error instanceof DOMException && error.name === 'TimeoutError')) throw error
    return load()
  })
  // Older monitors ignore the opt-in and return ordinary arrays.
  if (response.headers.get('X-Watch-Update') === 'f32') data.batches = mapUpdateRows(data.batches, decode)
  return { data, bytes }
}

async function fetchHistory(url: string, range: string, live: Live, prefix?: string, monitor?: Monitor) {
  const replacement = new AbortController()
  const check = monitor && watchReplacement(monitor, live, () => replacement.abort())
  try {
    const headers = new Headers({ 'X-Training-Epochs': range, 'X-Training-Weights': 'f32' })
    if (prefix) headers.set('X-Training-Prefix', prefix)
    const reply = await downloadJson(url, replacement.signal, { headers, onChunk: check?.progress })
    if (!replacement.signal.aborted) return reply
  } catch (error) {
    if (!replacement.signal.aborted) throw error
  } finally {
    check?.stop()
  }
}

// Both trainers publish steps before live. Ask only through the advertised
// epoch, even when another checkpoint lands between the two reads.
export async function readHistory<T extends Checkpoint>(
  url: string, live: Live, previous: T[], monitor?: Monitor,
): Promise<T[] | null | undefined> {
  const from = previous.length
  if (!Number.isSafeInteger(live.epoch) || live.epoch < from || !live.id) return null
  const prefix = from ? revisions.get(previous) ?? 'unknown' : undefined
  const reply = await fetchHistory(url, from + '-' + live.epoch, live, prefix, monitor)
  if (reply === undefined) return // Superseded. Do not display the old live fallback.
  const { data, response } = reply
  if (data?.id !== live.id || !Array.isArray(data.snapshots)) return null

  // Static hosts and older monitors ignore the header and send a full file.
  if (data.from !== undefined && data.from !== from) return null
  const start = data.from ?? 0
  const count = live.epoch + 1 - start
  const rows = data.snapshots
  if (rows.length < count) return null
  const packed = response.headers.get('X-Training-Weights') === 'f32'
  for (let i = 0; i < count; i++) {
    const row = rows[i]
    if (row?.epoch !== start + i) return null
    if (packed) {
      row.weights = mapWeights(row.weights, decode)
      if (!validWeightShape(row.weights)) return null
    }
  }
  const next: T[] = rows.length === count ? rows : rows.slice(0, count)
  const history = start === 0 ? next : previous.concat(next)
  if (typeof data.revision === 'string') revisions.set(history, data.revision)
  return history
}
