// Fast local feedback only. The full suite remains the release check.
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import ts from 'typescript'

const inputs = process.argv.slice(2)
if (!inputs.length) throw new Error('Supply the changed paths, e.g. node tools/test-related.mjs src/eleven-view/camera.ts')

const tests = readdirSync('tests').filter(name => name.endsWith('.test.ts')).map(name => resolve('tests', name))
const importers = new Map()
function visit(file) {
  if (importers.has(file)) return
  importers.set(file, [])
  if (file.endsWith('.json')) return
  // Include re-exports, type imports and import() with a literal path.
  for (const { fileName } of ts.preProcessFile(readFileSync(file, 'utf8')).importedFiles) {
    if (!fileName.startsWith('.')) continue
    const dependency = resolve(dirname(file), fileName)
    visit(dependency)
    importers.get(dependency).push(file)
  }
}
for (const test of tests) visit(test)

// Walk in reverse so cycles and shared imports only need one visit.
const affected = new Set(inputs.map(path => resolve(path)))
for (const file of affected) {
  if (!importers.has(file)) {
    console.warn('No test import path for %s. Running the full suite.', relative('.', file))
    for (const test of tests) affected.add(test)
    break
  }
  for (const parent of importers.get(file)) affected.add(parent)
}
const selected = tests.filter(test => affected.has(test)).map(test => relative('.', test))
if (!selected.length) throw new Error('No headless tests found.')
console.log('Running %d of %d headless files:', selected.length, tests.length, selected.join(' '))
const result = spawnSync(process.execPath, ['--test', ...selected], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
