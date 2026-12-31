import { hash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve, sep } from 'node:path'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
type Edges = { key: string, names: string[] }
const maxSharedBytes = 256 * 1024
const maxSharedSources = 512

function read(path: string): Map<string, Edges> {
  try { return new Map(JSON.parse(readFileSync(path, 'utf8'))) }
  catch { return new Map() }
}

function write(path: string, records: Map<string, Edges>, shared = false) {
  const tmp = path + '.' + randomUUID()
  try {
    const data = JSON.stringify([...records], ['key', 'names'])
    if (shared && Buffer.byteLength(data) > maxSharedBytes) return
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
    renameSync(tmp, path)
  } catch {
    try { rmSync(tmp, { force: true }) } catch { /* Read-only checkout. */ }
  }
}

// A local hit needs neither Git metadata nor a shared cache read.
function sharedCache() {
  try {
    const dir = require('./git-cache.cjs').gitCacheDirectory(root, 'football-imports')
    if (!dir) return
    const path = resolve(dir, 'sources.json')
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (stat && (!stat.isFile() || stat.uid !== process.getuid?.() || stat.mode & 0o022)) return
    const records = stat && stat.size <= maxSharedBytes ? read(path) : new Map<string, Edges>()
    return { path, records }
  } catch { /* Standalone copies and unreadable caches stay local. */ }
}

// Store import spellings only. Always read the source and resolve each edge
// from its current parent, including when computing a simulation fingerprint.
function importCache(entries: string[]) {
  const path = resolve(root, 'artifacts/imports', hash('sha256', JSON.stringify(entries)) + '.json')
  const internal = entries.every(file => file.startsWith(root + sep))
  const version = require('typescript/package.json').version
  const key = (digest: string, names: string[]) => hash('sha256', JSON.stringify([version, names, digest]))
  function valid(digest: string, edges?: Edges): edges is Edges {
    return !!edges && Array.isArray(edges.names) && edges.names.every(n => typeof n === 'string' && n.startsWith('.')) &&
      edges.key === key(digest, edges.names)
  }
  const previous = internal ? read(path) : new Map<string, Edges>()
  const next = new Map<string, Edges>()
  let shared: ReturnType<typeof sharedCache>
  let dirty = false
  let parsed = false
  return {
    imports(file: string, source: string) {
      const digest = hash('sha256', source)
      // Older local records used absolute paths. Never publish those paths.
      let edges = previous.get(digest) ?? previous.get(file)
      if (!valid(digest, edges)) {
        if (!dirty && internal && entries.every(entry => resolve(entry) === entry)) shared = sharedCache()
        dirty = true
        edges = shared?.records.get(digest)
        if (!valid(digest, edges)) {
          const { preProcessFile } = require('typescript') as typeof import('typescript')
          // Include re-exports, type imports and import() with a literal path.
          const names = preProcessFile(source).importedFiles.map(f => f.fileName).filter(n => n.startsWith('.'))
          edges = { key: key(digest, names), names }
          parsed = true
        }
      }
      next.set(digest, edges)
      return edges.names
    },
    save(files: Iterable<string>) {
      if (!dirty || !internal) return
      write(path, next)
      if (!parsed || !shared || next.size > maxSharedSources) return
      try {
        for (const file of files) if (!file.startsWith(root + sep) || realpathSync.native(file) !== file) return
      } catch { return }
      // Keep the current scan first, then make room for other entry points.
      for (const [digest, edges] of shared.records) {
        if (next.size >= maxSharedSources) break
        if (typeof digest === 'string' && !next.has(digest) && /^[0-9a-f]{64}$/.test(digest) && valid(digest, edges))
          next.set(digest, edges)
      }
      write(shared.path, next, true)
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
  cache.save(importers.keys())
  return importers
}
