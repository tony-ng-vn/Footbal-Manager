type Checkpoint = { epoch: number }

// Bind the server's revision to the exact array that passed validation.
const revisions = new WeakMap<Checkpoint[], string>()

// Appends keep row identity. Full files can also contain unchanged rows,
// in which case manual playback should stay at the selected frame.
export function checkpointChanged(previous: Checkpoint[], next: Checkpoint[], index: number) {
  return previous[index] !== next[index] && JSON.stringify(previous[index]) !== JSON.stringify(next[index])
}

async function fetchHistory(url: string, range: string, prefix?: string) {
  const request = new AbortController()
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
        if (chunk.byteLength) progress()
        output.enqueue(chunk)
      },
    }))
    return await new Response(body).json()
  } finally {
    clearTimeout(timer)
  }
}

// Both trainers publish steps before live. Ask only through the advertised
// epoch, even when another checkpoint lands between the two reads.
export async function readHistory<T extends Checkpoint>(
  url: string, live: { id: string, epoch: number }, previous: T[],
): Promise<T[] | null> {
  const from = previous.length
  if (!Number.isSafeInteger(live.epoch) || live.epoch < from || !live.id) return null
  const prefix = from ? revisions.get(previous) ?? 'unknown' : undefined
  const data = await fetchHistory(url, from + '-' + live.epoch, prefix)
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
