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

async function fetchHistory(url: string, range: string, live: Live, prefix?: string, monitor?: Monitor) {
  const request = new AbortController()
  let replaced = false
  const check = monitor && watchReplacement(monitor, live, () => {
    replaced = true
    request.abort()
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  // Bound silence before headers and between chunks, even on a long reconnect.
  function progress() {
    clearTimeout(timer)
    timer = setTimeout(() => request.abort(new DOMException('History stalled', 'TimeoutError')), 5000)
  }

  progress()
  try {
    const headers = new Headers({ 'X-Training-Epochs': range })
    if (prefix) headers.set('X-Training-Prefix', prefix)
    const response = await fetch(url, { cache: 'no-store', signal: request.signal, headers })
    if (!response.ok || !response.body) {
      request.abort()
      throw new Error('History unavailable')
    }
    progress()
    const body = response.body.pipeThrough(new TransformStream({
      transform(chunk, output) {
        if (chunk.byteLength) {
          progress()
          check?.progress()
        }
        output.enqueue(chunk)
      },
    }))
    const data = await new Response(body).json()
    if (!replaced) return data
  } catch (error) {
    if (!replaced) throw error
  } finally {
    clearTimeout(timer)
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
  const data = await fetchHistory(url, from + '-' + live.epoch, live, prefix, monitor)
  if (data === undefined) return // Superseded. Do not display the old live fallback.
  if (data?.id !== live.id || !Array.isArray(data.snapshots)) return null

  // Static hosts and older monitors ignore the header and send a full file.
  if (data.from !== undefined && data.from !== from) return null
  const start = data.from ?? 0
  const count = live.epoch + 1 - start
  const rows: T[] = data.snapshots
  if (rows.length < count) return null
  for (let i = 0; i < count; i++) {
    if (rows[i]?.epoch !== start + i) return null
  }
  const next = rows.length === count ? rows : rows.slice(0, count)
  const history = start === 0 ? next : previous.concat(next)
  if (typeof data.revision === 'string') revisions.set(history, data.revision)
  return history
}
