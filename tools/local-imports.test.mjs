import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

test('warm scans keep graph order and read current data without reloading the compiler', async t => {
  const dir = mkdtempSync(join(import.meta.dirname, 'scan-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'tools'))
  const script = join(dir, 'tools/local-imports.ts')
  copyFileSync(join(import.meta.dirname, 'local-imports.ts'), script)
  const { localImporters } = await import(pathToFileURL(script))
  const entry = join(dir, 'entry.ts'), helper = join(dir, 'helper.ts'), data = join(dir, 'data.json')
  writeFileSync(entry, "export * from './helper.ts'")
  writeFileSync(helper, "import type { T } from './entry.ts'; import('./data.json')")
  writeFileSync(data, '1')
  const scan = () => {
    const files = []
    const graph = localImporters([entry], (path, source) => files.push([path, source]))
    return { files, graph }
  }
  const first = scan()
  assert.deepEqual([...first.graph], [[entry, [helper]], [helper, [entry]], [data, [helper]]])
  const require = createRequire(import.meta.url)
  const compiler = require.resolve('typescript')
  assert(require.cache[compiler])
  delete require.cache[compiler]
  assert.deepEqual(scan(), first)
  writeFileSync(data, '2')
  assert.equal(scan().files.at(-1)[1], '2')
  assert.equal(require.cache[compiler], undefined)
  const folder = join(dir, 'artifacts/imports')
  const path = join(folder, readdirSync(folder)[0])
  const saved = JSON.parse(readFileSync(path, 'utf8'))
  saved[0][1].names = []
  writeFileSync(path, JSON.stringify(saved))
  assert.deepEqual(scan().graph, first.graph)
  assert(require.cache[compiler])
  writeFileSync(helper, 'export const x = 1')
  assert.deepEqual([...scan().graph], [[entry, []], [helper, [entry]]])
  rmSync(helper)
  assert.throws(scan, /ENOENT/)
})
