type Checkpoint = { epoch: number }

async function fetchHistory(url: string, range: string) {
  const request = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  // Bound silence before headers and between chunks, even on a long reconnect.
  function progress() {
    clearTimeout(timer)
    timer = setTimeout(() => request.abort(new DOMException('History stalled', 'TimeoutError')), 5000)
  }

  progress()
  try {
    const response = await fetch(url, {
      cache: 'no-store', signal: request.signal, headers: { 'X-Training-Epochs': range },
    })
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
  const data = await fetchHistory(url, from + '-' + live.epoch)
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
  return start === 0 ? next : previous.concat(next)
}
