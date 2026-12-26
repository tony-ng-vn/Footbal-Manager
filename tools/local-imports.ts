import { hash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve, sep } from 'node:path'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
type Edges = { key: string, names: string[] }

// Store import spellings only. Always read the source and resolve each edge
// from its current parent, including when computing a simulation fingerprint.
function importCache(entries: string[]) {
  const path = resolve(root, 'artifacts/imports', hash('sha256', JSON.stringify(entries)) + '.json')
  const internal = entries.every(file => file.startsWith(root + sep))
  const version = require('typescript/package.json').version
  let previous = new Map<string, Edges>()
  if (internal) {
    try { previous = new Map(JSON.parse(readFileSync(path, 'utf8'))) } catch { /* cold or interrupted */ }
  }
  const next = new Map<string, Edges>()
  let dirty = false
  return {
    imports(file: string, source: string) {
      const digest = hash('sha256', source)
      const key = (names: string[]) => hash('sha256', JSON.stringify([version, names, digest]))
      const cached = previous.get(file)
      if (cached && Array.isArray(cached.names) && cached.key === key(cached.names)) {
        next.set(file, cached)
        return cached.names
      }
      const { preProcessFile } = require('typescript') as typeof import('typescript')
      // Include re-exports, type imports and import() with a literal path.
      const names = preProcessFile(source).importedFiles.map(f => f.fileName).filter(n => n.startsWith('.'))
      next.set(file, { key: key(names), names })
      dirty = true
      return names
    },
    save() {
      if (!dirty || !internal) return
      try {
        mkdirSync(dirname(path), { recursive: true })
        const tmp = path + '.' + randomUUID()
        writeFileSync(tmp, JSON.stringify([...next]))
        renameSync(tmp, path)
      } catch { /* A read-only checkout can still select tests. */ }
    },
  }
}

export function localImporters(entries: string[], onRead?: (file: string, source: string) => void) {
  const cache = importCache(entries)
  const importers = new Map<string, string[]>()
  function visit(file: string) {
    if (importers.has(file)) return
    importers.set(file, [])
    const source = readFileSync(file, 'utf8')
    onRead?.(file, source)
    if (file.endsWith('.json')) return
    for (const fileName of cache.imports(file, source)) {
      const dependency = resolve(dirname(file), fileName)
      visit(dependency)
      importers.get(dependency)!.push(file)
    }
  }
  for (const entry of entries) visit(entry)
  cache.save()
  return importers
}
