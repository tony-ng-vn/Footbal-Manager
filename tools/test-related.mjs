// Use --all for the isolated release check. Otherwise select related tests.
import { execFileSync, spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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

const all = process.argv[2] === '--all'
const paths = process.argv.slice(all ? 3 : 2)
const inputs = all ? [] : paths.length ? paths : changedFiles()
const tests = readdirSync('tests').filter(name => name.endsWith('.test.ts')).map(name => resolve('tests', name))
if (!all && !inputs.length) console.warn('No changes detected or no Git baseline. Running the full suite.')

// Drop TypeScript and the import graph before starting isolated test processes.
// Keep this launcher alive so the scheduler's inherited file locks stay held.
const selector = fileURLToPath(new URL('./related-files.mjs', import.meta.url))
const files = inputs.length ? JSON.parse(execFileSync(process.execPath, [selector], {
  input: JSON.stringify({ tests, inputs }), encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'],
})) : tests
const selected = files.map(test => relative('.', test))
if (!selected.length) throw new Error('No headless tests found.')
if (!all) console.log('Running %d of %d headless files:', selected.length, tests.length, selected.join(' '))
const limits = process.env.FM_COMPUTE_SLOT ? ['--test-concurrency=1'] : []
// Test files stay isolated. Let their Node processes reuse compiled modules,
// never test results. Leave coverage and caller-provided cache settings alone.
const env = { ...process.env }
if (env.NODE_COMPILE_CACHE === undefined && !env.NODE_DISABLE_COMPILE_CACHE && !env.NODE_V8_COVERAGE &&
    !env.NODE_OPTIONS?.includes('coverage') && !paths.some(arg => arg.includes('coverage'))) {
  env.NODE_COMPILE_CACHE = resolve('artifacts/node-compile-cache')
}
const result = spawnSync(process.execPath, ['--test', ...limits, ...selected, ...(all ? paths : [])], { stdio: 'inherit', env })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
