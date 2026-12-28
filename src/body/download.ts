export function temporaryGateway(response: Response) {
  return (response.status === 502 || response.status === 504) && !response.headers.has('Retry-After')
}

// A slow connection can repeat the same gap on both attempts. Allow twice
// as much silence on the last attempt before giving up on required motion.
export async function download<T>(url: string | URL, read: (response: Response) => Promise<T>,
  { retry = false, optional = false } = {}) {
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
  let interrupted = false
  try {
    const response = await fetch(url, { cache, signal: request.signal })
    if (!response.ok || !response.body) {
      interrupted = temporaryGateway(response)
      return await read(response)
    }
    progress()
    // Only the source can identify a broken transfer. A gzip decoder can
    // also throw TypeError, but cancelling its input is not a network error.
    const reader = response.body.getReader()
    const body = new ReadableStream({
      async pull(output) {
        const chunk = await reader.read().catch(error => {
          interrupted = error instanceof TypeError && !response.headers.has('Retry-After')
          throw error
        })
        if (chunk.done) return output.close()
        if (chunk.value.byteLength) progress()
        output.enqueue(chunk.value)
      },
      cancel: reason => reader.cancel(reason),
    })
    return await read(new Response(body))
  } catch (error) {
    // Treat only our own timeout like a broken transfer.
    if (request.signal.aborted) throw new TypeError('Player download stalled')
    if (!optional || !interrupted || globalThis.navigator?.onLine === false) throw error
    // Give a fast replacement one chance before building the fallback.
    // Keep the original silence timer and never reset this cap on progress.
    const limit = setTimeout(() => request.abort(), 50)
    try {
      return await read(await fetch(url, { cache: 'reload', signal: request.signal }))
    } finally {
      clearTimeout(limit)
    }
  } finally {
    clearTimeout(timer)
    page?.removeEventListener('visibilitychange', progress)
  }
}
