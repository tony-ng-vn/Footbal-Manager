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

// The dev server changes this stamp on every edit. Only complete sets
// survive a reload. Storage can be unavailable, including in private tabs.
const revision = typeof document !== 'undefined' &&
  document.querySelector<HTMLMetaElement>('meta[name="watch-revision"]')?.content
if (revision) {
  for (const [name, set] of Object.entries(samples)) {
    const key = 'watch:' + name
    const prefix = revision + ':'
    try {
      const saved = sessionStorage.getItem(key)
      if (saved?.startsWith(prefix)) set.labels = readLabels(saved.slice(prefix.length), set.first, set.count)
      if (!set.labels) set.save = labels => {
        try { sessionStorage.setItem(key, prefix + encodeLabels({ first: set.first, labels })) } catch { /* quota */ }
      }
    } catch { /* storage disabled */ }
  }
}

export default { ...samples, assist: import.meta.env?.DEV ? assist : undefined }
