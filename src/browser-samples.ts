// Production replaces this module with the same ranges and their paired outcomes.
export type Samples = { first: number, count: number, labels?: string, save?: (labels: string) => void }

const samples: { validation: Samples, training: Samples } = {
  validation: { first: 12000, count: 200 },
  training: { first: 1000, count: 1000 },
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
      const labels = saved?.startsWith(prefix) && saved.slice(prefix.length)
      if (labels && labels.length === 2 * set.count && /^[01]+$/.test(labels)) set.labels = labels
      else set.save = bits => {
        try { sessionStorage.setItem(key, prefix + bits) } catch { /* quota */ }
      }
    } catch { /* storage disabled */ }
  }
}

export default samples
