// A slow connection can repeat the same gap on both attempts. Allow twice
// as much silence on the last attempt before giving up on required motion.
export async function download<T>(url: string | URL, read: (response: Response) => Promise<T>, { retry = false } = {}) {
  const idleMs = retry ? 14_000 : 7000
  const cache = retry ? 'reload' : undefined
  const request = new AbortController()
  const page = globalThis.window?.document
  let timer: ReturnType<typeof setTimeout> | undefined
  // Background tabs can stop receiving stream callbacks. Start a fresh
  // interval when the page becomes visible again.
  function progress() {
    clearTimeout(timer)
    if (!page?.hidden) timer = setTimeout(() => request.abort(), idleMs)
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
