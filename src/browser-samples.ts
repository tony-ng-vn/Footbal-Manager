// Production replaces this module with the same ranges and their paired outcomes.
export type Samples = { first: number, count: number, labels?: string, save?: (labels: string) => void }

const samples: { validation: Samples, training: Samples } = {
  validation: { first: 12000, count: 200 },
  training: { first: 1000, count: 1000 },
}

// A flipped outcome is still a well-formed bit. Check the range and a
// checksum on both worker replies and completed sets kept across Reset.
export function encodeLabels({ first, labels }: { first: number, labels: string }) {
  let checksum = 2166136261
  for (let i = 0; i < labels.length; i++) checksum = Math.imul(checksum ^ labels.charCodeAt(i), 16777619)
  return first + ':' + checksum + ':' + labels
}

export function readLabels(value: unknown, first: number, count: number) {
  if (typeof value !== 'string') return
  const labels = value.slice(-2 * count)
  if (labels.length === 2 * count && /^[01]+$/.test(labels) && encodeLabels({ first, labels }) === value) return labels
}

// Take small batches from the far end. Only the active trainer requests work.
// It never waits for a worker, even if a request is dropped or a load stalls.
function assist(first: number, count: number) {
  if (!revision || typeof Worker === 'undefined') return
  const workers: Worker[] = [], idle: Worker[] = []
  const pairs: (number[] | undefined)[] = []
  const size = 8
  let end = count
  for (let n = 0; n < Math.min(2, navigator.hardwareConcurrency - 1); n++) {
    try {
      // Only the dev server exposes this entry. Continuous builds also run live.
      const worker = new Worker('/src/sample-worker.ts', { type: 'module' })
      workers.push(worker)
      worker.onerror = e => { e.preventDefault(); worker.terminate() }
      worker.onmessage = ({ data }) => {
        if (data !== revision) return worker.terminate()
        idle.push(worker)
      }
    } catch { break }
  }
  return {
    next(i: number) {
      while (idle.length && end - i > size) {
        const worker = idle.pop()!
        end -= size
        const start = end
        worker.onmessage = ({ data }) => {
          const labels = readLabels(data, first + start, size)
          if (!labels) return worker.terminate()
          for (let j = 0; j < size; j++) {
            pairs[start + j] = [Number(labels[2 * j]), Number(labels[2 * j + 1])]
          }
          idle.push(worker)
        }
        try { worker.postMessage({ first: first + start, count: size }) }
        catch { worker.terminate() }
      }
      return pairs[i]
    },
    close() { for (const worker of workers) worker.terminate() },
  }
}

export async function fetchRevision(signal?: AbortSignal) {
  const response = await fetch('/watch-revision', { cache: 'no-store', signal })
  if (response.ok) return response.text()
}

const revision = typeof document !== 'undefined' &&
  document.querySelector<HTMLMetaElement>('meta[name="watch-revision"]')?.content

async function reference(stamp: string) {
  if (!performance.getEntriesByType('resource').some(r =>
    r.name.startsWith(location.origin + '/src/') && r.duration < 16)) return
  // A busy browser can abort response.json() after the download finished.
  // With HEAD the complete reply is available as soon as fetch resolves.
  const response = await fetch('/watch-revision', {
    method: 'HEAD', cache: 'no-store', headers: { 'X-Watch-Labels': stamp }, signal: AbortSignal.timeout(48),
  })
  const labels = response.headers.get('X-Watch-Labels')
  if (response.status !== 200 || !labels) return
  const data = JSON.parse(labels)
  if (data?.revision !== stamp) return
  const validation = readLabels(data.validation, samples.validation.first, samples.validation.count)
  const training = readLabels(data.training, samples.training.first, samples.training.count)
  if (!validation || !training) return
  // Both sets are complete even if the viewer resets before the first update.
  function reuse(set: Samples, labels: string) {
    set.labels = labels
    set.save?.(labels)
    delete set.save
  }
  reuse(samples.validation, validation)
  reuse(samples.training, training)
}

async function restore(entry: string) {
  // Continuous builds keep the live sampler. Let Vite drop all dev requests.
  if (!import.meta.env?.DEV || !revision) return
  // Vite can have several variants of the entry in its graph at once.
  const standard = entry === location.origin + '/src/watch.ts'
  const prefix = (standard ? revision : entry + '@' + revision) + ':'
  let current: string | undefined
  try {
    for (const [name, set] of Object.entries(samples)) {
      const key = 'watch:' + name
      const saved = sessionStorage.getItem(key)
      if (saved?.startsWith(prefix)) {
        // An edit can land between the HTML and the simulator imports, before
        // Vite reconnects. Check once, only when Reset could reuse labels.
        current ??= await fetchRevision(AbortSignal.timeout(250))
        if (current !== revision) return
        set.labels = readLabels(saved.slice(prefix.length), set.first, set.count)
      }
      if (!set.labels) set.save = labels => {
        try { sessionStorage.setItem(key, prefix + encodeLabels({ first: set.first, labels })) } catch { /* quota */ }
      }
    }
    if (!current && standard) await reference(revision)
  } catch { /* Sample locally if storage or the revision endpoint is unavailable. */ }
}

export default { ...samples, restore, assist: import.meta.env?.DEV ? assist : undefined }
