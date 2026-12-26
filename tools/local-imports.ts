import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

// Full test runs and uncached workers need no compiler.
const require = createRequire(import.meta.url)

export function localImporters(entries: string[], onRead?: (file: string, source: string) => void) {
  const { preProcessFile } = require('typescript') as typeof import('typescript')
  const importers = new Map<string, string[]>()
  function visit(file: string) {
    if (importers.has(file)) return
    importers.set(file, [])
    const source = readFileSync(file, 'utf8')
    onRead?.(file, source)
    if (file.endsWith('.json')) return
    // Include re-exports, type imports and import() with a literal path.
    for (const { fileName } of preProcessFile(source).importedFiles) {
      if (!fileName.startsWith('.')) continue
      const dependency = resolve(dirname(file), fileName)
      visit(dependency)
      importers.get(dependency)!.push(file)
    }
  }
  for (const entry of entries) visit(entry)
  return importers
}
