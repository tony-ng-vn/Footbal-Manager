// Fast local feedback only. The full suite remains the release check.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

function changedFiles() {
  function git(...args) {
    return execFileSync('git', ['--no-optional-locks', ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).split('\0').filter(Boolean)
  }
  try {
    // Porcelain v1 prefixes each path with two status columns and a space.
    // Show both sides of renames so a deletion cannot silently drop coverage.
    const edits = git('status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all')
    if (edits.length) return edits.map(entry => entry.slice(3))
    return git('diff', '--name-only', '-z', '--no-renames', 'origin/main...HEAD', '--')
  } catch {
    return []
  }
}

const paths = process.argv.slice(2)
const inputs = paths.length ? paths : changedFiles()
const tests = readdirSync('tests').filter(name => name.endsWith('.test.ts')).map(name => resolve('tests', name))
const importers = new Map()
function visit(file, ts) {
  if (importers.has(file)) return
  importers.set(file, [])
  if (file.endsWith('.json')) return
  // Include re-exports, type imports and import() with a literal path.
  for (const { fileName } of ts.preProcessFile(readFileSync(file, 'utf8')).importedFiles) {
    if (!fileName.startsWith('.')) continue
    const dependency = resolve(dirname(file), fileName)
    visit(dependency, ts)
    importers.get(dependency).push(file)
  }
}
if (inputs.length) {
  // The full-suite fallback needs no compiler or import graph.
  const { default: ts } = await import('typescript')
  for (const test of tests) visit(test, ts)
} else {
  console.warn('No changes detected or no Git baseline. Running the full suite.')
}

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
const selected = tests.filter(test => !inputs.length || affected.has(test)).map(test => relative('.', test))
if (!selected.length) throw new Error('No headless tests found.')
console.log('Running %d of %d headless files:', selected.length, tests.length, selected.join(' '))
const limits = process.env.FM_COMPUTE_SLOT ? ['--test-concurrency=1'] : []
const result = spawnSync(process.execPath, ['--test', ...limits, ...selected], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
