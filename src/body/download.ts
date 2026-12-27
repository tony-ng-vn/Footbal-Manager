// Bound silence, not total load time. A background tab may stop receiving
// stream callbacks, so give it a fresh interval when it becomes visible.
export async function download<T>(url: string | URL, read: (response: Response) => Promise<T>, cache?: RequestCache) {
  const request = new AbortController()
  const page = globalThis.window?.document
  let timer: ReturnType<typeof setTimeout> | undefined
  function progress() {
    clearTimeout(timer)
    if (!page?.hidden) timer = setTimeout(() => request.abort(), 5000)
  }

  page?.addEventListener('visibilitychange', progress)
  progress()
  try {
    const response = await fetch(url, { cache, signal: request.signal })
    if (!response.ok || !response.body) return await read(response)
    progress()
    const body = response.body.pipeThrough(new TransformStream({
      transform(chunk, output) {
        if (chunk.byteLength) progress()
        output.enqueue(chunk)
      },
    }))
    return await read(new Response(body))
  } catch (error) {
    // Treat only our own timeout like a broken transfer.
    if (request.signal.aborted) throw new TypeError('Player download stalled')
    throw error
  } finally {
    clearTimeout(timer)
    page?.removeEventListener('visibilitychange', progress)
  }
}
