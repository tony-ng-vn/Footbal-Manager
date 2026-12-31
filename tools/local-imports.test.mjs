import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative } from 'node:path'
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

test('linked scans reuse spellings but resolve each import and read each file in the current tree', {
  skip: !process.getuid,
}, async t => {
  const dir = mkdtempSync(join(import.meta.dirname, 'scan-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const main = join(dir, 'main'), other = join(dir, 'linked')
  const common = join(main, '.git'), admin = join(common, 'worktrees/linked')
  mkdirSync(admin, { recursive: true })
  mkdirSync(join(common, 'objects'))
  for (const git of [common, admin]) writeFileSync(join(git, 'HEAD'), 'ref: refs/heads/main\n')
  writeFileSync(join(admin, 'commondir'), '../..\n')
  writeFileSync(join(admin, 'gitdir'), relative(admin, join(other, '.git')) + '\n')
  async function checkout(root, folder, value) {
    mkdirSync(join(root, 'tools'), { recursive: true })
    for (const name of ['local-imports.ts', 'git-cache.cjs'])
      copyFileSync(join(import.meta.dirname, name), join(root, 'tools', name))
    const { localImporters } = await import(pathToFileURL(join(root, 'tools/local-imports.ts')))
    const src = join(root, folder)
    mkdirSync(src)
    const entry = join(src, 'entry.ts'), data = join(src, 'data.json')
    writeFileSync(entry, "import './data.json'")
    writeFileSync(data, value)
    return { entry, data, scan: onRead => localImporters([entry], onRead) }
  }
  const a = await checkout(main, 'src', '1'), b = await checkout(other, 'moved', '2')
  writeFileSync(join(other, '.git'), 'gitdir: ' + relative(other, admin) + '\n')
  a.scan()
  const shared = join(common, 'football-imports/sources.json')
  assert(!readFileSync(shared, 'utf8').includes(dir))
  const require = createRequire(import.meta.url)
  const compiler = require.resolve('typescript')
  delete require.cache[compiler]
  const seen = []
  assert.deepEqual([...b.scan((file, source) => seen.push([file, source]))], [[b.entry, []], [b.data, [b.entry]]])
  assert.deepEqual(seen, [[b.entry, "import './data.json'"], [b.data, '2']])
  assert.equal(require.cache[compiler], undefined)
  rmSync(b.data)
  assert.throws(b.scan, /ENOENT/)
  const child = join(other, 'moved/type.ts')
  writeFileSync(child, "export type T = number; import './entry.ts'")
  writeFileSync(b.entry, "import type { T } from './type.ts'")
  assert.deepEqual([...b.scan()], [[b.entry, [child]], [child, [b.entry]]])
  assert(require.cache[compiler])
  const before = readFileSync(shared, 'utf8')
  writeFileSync(join(admin, 'gitdir'), join(main, '.git'))
  writeFileSync(b.entry, 'export {}')
  assert.deepEqual([...b.scan()], [[b.entry, []]])
  assert.equal(readFileSync(shared, 'utf8'), before)
  // Even a matching backlink cannot authorize a redirected admin directory.
  writeFileSync(join(admin, 'gitdir'), join(other, '.git'))
  renameSync(admin, admin + '-moved')
  symlinkSync(admin + '-moved', admin)
  writeFileSync(b.entry, 'export const changed = 1')
  assert.deepEqual([...b.scan()], [[b.entry, []]])
  assert.equal(readFileSync(shared, 'utf8'), before)
})
