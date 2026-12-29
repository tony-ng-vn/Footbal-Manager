// Fast feedback only. The release runner always executes every test.
import { spawnSync } from 'node:child_process'
import { hash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

function testFiles() {
  return readdirSync('tests').filter(name => name.endsWith('.test.ts')).map(name => 'tests/' + name)
}
const tests = testFiles()
const scanning = process.argv[2] === '--scan-inputs'
const requested = [...new Set(process.argv.slice(scanning ? 3 : 2))]
const files = requested.length ? requested : tests
if (!files.length || files.some(file => !tests.includes(file)))
  throw Error('Expected tests/<name>.test.ts paths or no arguments for all headless tests.')

// Restrict reuse to reviewed deterministic tests with local, static inputs.
const reviewed = new Set([
  'ball-replay', 'browser-fit', 'eleven', 'eleven-coaching', 'eleven-feedback', 'eleven-keeper',
  'eleven-outlets', 'eleven-restart', 'eleven-shape', 'eleven-whistle', 'fixtures', 'full-player',
  'kick-forecast', 'live-rules', 'motion', 'offside', 'pass-intent', 'pitch',
  'playback', 'possession', 'restart-play', 'route-reach', 'small-engine', 'small-frame',
  'small-gaze', 'small-match', 'small-movement', 'small-player', 'small-team', 'stream',
  'strike', 'training-curve', 'turf', 'visible-ball',
].map(name => 'tests/' + name + '.test.ts'))

function directory() {
  if (process.execArgv.length || process.env.NODE_OPTIONS || process.env.NODE_V8_COVERAGE ||
      process.env.NODE_TEST_CONTEXT || process.env.GIT_DIR || process.env.GIT_WORK_TREE ||
      process.env.GIT_COMMON_DIR) return
  try {
    // Recognize only a normal checkout or a linked worktree with a matching
    // backlink. Unfamiliar layouts run fresh without starting Git on every hit.
    const here = resolve('.git')
    const stat = lstatSync(here)
    if (stat.isDirectory()) return join(here, 'football-test-passes')
    if (!stat.isFile()) return
    const marker = readFileSync(here, 'utf8').trimEnd()
    if (!marker.startsWith('gitdir: ')) return
    const dir = resolve(marker.slice(8))
    const pointer = name => resolve(dir, readFileSync(join(dir, name), 'utf8').trimEnd())
    const common = pointer('commondir')
    if (dirname(dir) !== join(common, 'worktrees') || pointer('gitdir') !== here) return
    return join(common, 'football-test-passes')
  } catch { /* Outside a Git worktree, always run fresh. */ }
}

const cache = directory()
const digest = data => hash('sha256', data)
const runtime = [process.version, process.platform, process.arch, digest(readFileSync(import.meta.filename))]
const records = new Map()
const checked = new Set()
const checkpoint = /^research\/intelligence\/checkpoints\/(?:untrained|early|best)\.json$/
const supported = file => typeof file === 'string' &&
  (checkpoint.test(file) || /^(?:(?:src|tests|research)\/[\w/-]+(?:\.test)?\.ts|package(?:-lock)?\.json)$/.test(file))
function input(file) {
  if (!records.has(file)) {
    if (!supported(file) || realpathSync.native(file) !== resolve(file)) throw Error('Unsupported input: ' + file)
    for (let dir = dirname(file); dir !== '.' && !checked.has(dir); dir = dirname(dir)) {
      if (existsSync(join(dir, 'package.json'))) throw Error('Nested package: ' + dir)
      checked.add(dir)
    }
    const source = readFileSync(file, 'utf8')
    records.set(file, { source, sum: digest(source) })
  }
  return records.get(file)
}

function fingerprint(paths) {
  return digest(JSON.stringify([runtime, paths.map(file => [file, input(file).sum])]))
}

// Keep only flat manifests, never arbitrary fields or nested history from disk.
const maxReceiptBytes = 64 * 1024
function passes(test) {
  try {
    const file = join(cache, test + '.json')
    const stat = lstatSync(file)
    if (!stat.isFile() || stat.size > maxReceiptBytes) return []
    const list = JSON.parse(readFileSync(file, 'utf8'))
    if (Array.isArray(list) && list.length <= 2) {
      return list.filter(pass => Array.isArray(pass?.paths) && pass.paths[0] === test &&
        pass.paths.at(-2) === 'package.json' && pass.paths.at(-1) === 'package-lock.json' &&
        pass.paths.every(supported) && typeof pass.key === 'string' && /^[0-9a-f]{64}$/.test(pass.key) &&
        Object.keys(pass).length === 2)
    }
  } catch { /* Missing or damaged receipt. */ }
  return []
}

// The manifest is itself covered by the digest. A hit needs no compiler.
function cached(test) {
  if (!cache || !reviewed.has(test)) return
  for (const pass of passes(test)) {
    try {
      if (pass.key === fingerprint(pass.paths)) return pass
    } catch { /* An import in this version may be absent in the other checkout. */ }
  }
}

const require = createRequire(import.meta.url)
// Conservative checks for the audited inputs, not a general purity detector.
// Revisit the allowlist when a test gains runtime or external inputs.
function dependencies(file) {
  const record = input(file)
  if (checkpoint.test(file)) return []
  if (record.edges) return record.edges
  const ts = require('typescript')
  const tree = ts.createSourceFile(file, record.source, ts.ScriptTarget.Latest)
  if (tree.parseDiagnostics.length) throw Error('Unresolved syntax')
  const edges = []
  const isProcess = node => ts.isIdentifier(node) && node.text === 'process'
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      const name = node.moduleSpecifier.text
      if (['node:assert/strict', 'node:assert', 'node:test'].includes(name)) return
      if (!/^\.{1,2}\/[\w./-]+\.(?:ts|json)$/.test(name)) throw Error('Non-local import')
      const path = relative('.', resolve(dirname(file), name))
      if (name.endsWith('.json') && !checkpoint.test(path)) throw Error('Unknown data')
      edges.push(path)
    }
    // The runner is Node and its version is in the fingerprint. Stop only at
    // typeof process or process.versions?.node, never at the process object.
    if (ts.isTypeOfExpression(node) && isProcess(node.expression)) return
    if (ts.isPropertyAccessExpression(node) && node.questionDotToken && node.name.text === 'node' &&
        ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'versions' &&
        isProcess(node.expression.expression)) return
    if (node.kind === ts.SyntaxKind.ImportKeyword || ts.isImportEqualsDeclaration(node) ||
        ts.isMetaProperty(node) || (ts.isPropertyAccessExpression(node) && ['random', 'skip', 'only', 'todo'].includes(node.name.text)) ||
        (ts.isIdentifier(node) &&
          /^(process|require|fetch|globalThis|performance|Date|crypto|setTimeout|setInterval|eval|Function)$/.test(node.text)))
      throw Error('Runtime input: ' + file + ':' + node.text)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  record.edges = edges
  return edges
}

function snapshot(test) {
  if (!cache || !reviewed.has(test)) return
  try {
    const seen = new Set([test])
    for (const file of seen) for (const child of dependencies(file)) seen.add(child)
    const paths = [...seen, 'package.json', 'package-lock.json']
    return { paths, key: fingerprint(paths) }
  } catch { /* Unknown inputs must run fresh. */ }
}

async function publish(test, stamp) {
  const file = join(cache, test + '.json')
  const tmp = file + '.' + randomUUID()
  try {
    const { claim } = await import('./cache-claim.ts')
    // Overlapping requests can publish the same test. Serialize only this
    // read and rename, and skip saving if a writer stalls.
    let release = claim(file)
    for (let pause = 1; !release && pause <= 64; pause *= 2) {
      await delay(pause)
      release = claim(file)
    }
    if (!release) return
    try {
      const prior = passes(test).find(pass => pass.key !== stamp.key)
      const data = JSON.stringify(prior ? [stamp, prior] : [stamp])
      if (data.length > maxReceiptBytes) return
      writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
      renameSync(tmp, file)
    } finally {
      release()
      rmSync(tmp, { force: true })
    }
  } catch (error) { console.warn('Could not save validation:', error.message) }
}

const env = { ...process.env }
if (cache && !env.NODE_DISABLE_COMPILE_CACHE) env.NODE_COMPILE_CACHE ??= resolve('artifacts/node-compile-cache')
// Keep the compiler and its syntax trees out of the test process tree.
// This internal mode only describes inputs. It cannot publish a result.
if (scanning) {
  if (!requested.length) throw Error('Missing scan inputs')
  process.stdout.write(JSON.stringify(requested.map(test => [test, snapshot(test)])), () => process.exit(0))
} else {
  await validate(files)
}

function schedule(remaining) {
  const wait = remaining === undefined ? [] : ['--wait', String(remaining)]
  const scheduled = spawnSync('python3', [join(import.meta.dirname, 'compute.py'), '--lane', 'check', ...wait, '--',
    process.execPath, ...process.execArgv, import.meta.filename, ...requested], { stdio: 'inherit' })
  if (scheduled.error) throw scheduled.error
  process.exitCode = scheduled.status ?? 1
}

// A claim only controls queue entry. Each checkout must still verify its own
// inputs. Never infer a pass from the owner exiting or the claim disappearing.
async function coordinate(files) {
  const raw = process.env.FM_COMPUTE_WAIT?.trim() ?? '60'
  const budget = Number(raw)
  if (!cache || !files.every(file => reviewed.has(file)) || !Number.isFinite(budget) ||
      budget < 0 || budget > 86400 || !/^[+.0-9eE-]+$/.test(raw)) return schedule()
  const { claim } = await import('./cache-claim.ts')
  const deadline = performance.now() + budget * 1000
  const key = join(cache, 'requests', digest(JSON.stringify([...files].sort())))
  let pause = 10
  for (;;) {
    let release
    try { release = claim(key) }
    catch { return schedule(Math.max(0, (deadline - performance.now()) / 1000)) }
    if (release) {
      try {
        records.clear()
        checked.clear()
        const current = requested.length ? requested : testFiles()
        if (!current.length) throw Error('No test files after waiting for validation')
        return await validate(current, deadline)
      } finally { release() }
    }
    const left = deadline - performance.now()
    if (left <= 0) {
      console.error('Validation not started while waiting for another checkout')
      process.exitCode = 75
      return
    }
    if (pause === 10) console.error('Validation waiting for another checkout')
    await delay(Math.min(pause, left))
    pause = Math.min(250, pause * 2)
  }
}

async function validate(files, deadline) {
  const stamps = new Map(files.map(test => [test, cached(test)]))
  const pending = files.filter(file => !stamps.get(file))
  if (pending.length && !process.env.FM_COMPUTE_SLOT && ['darwin', 'linux'].includes(process.platform)) {
    if (deadline === undefined) return coordinate(files)
    return schedule(Math.max(0, (deadline - performance.now()) / 1000))
  }
  for (const test of files) if (stamps.get(test)) console.log('REUSED', test)
  const candidates = pending.filter(test => cache && reviewed.has(test))
  if (candidates.length) {
    const scan = spawnSync(process.execPath, [import.meta.filename, '--scan-inputs', ...candidates],
      { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'inherit'] })
    if (scan.status === 0) {
      for (const [test, stamp] of JSON.parse(scan.stdout)) stamps.set(test, stamp)
    } else {
      console.warn('Input discovery failed. Running without publishing new passes.')
    }
  }
  for (const test of pending) {
    console.log('RUN', test)
    // Each reviewed file already has its own process. Avoid a second Node
    // process for isolation. Preserve the standard runner for other files.
    const mode = stamps.get(test) ? ['--experimental-test-isolation=none'] : []
    const result = spawnSync(process.execPath, ['--test', ...mode, test], { stdio: 'inherit', env })
    if (result.error) throw result.error
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1
      stamps.delete(test)
    }
  }
  // Do not publish a pass against inputs changed while the tests were running.
  if (pending.length) {
    records.clear()
    checked.clear()
    for (const [test, stamp] of stamps) {
      if (stamp && fingerprint(stamp.paths) !== stamp.key) throw Error('Inputs changed during validation: ' + test)
    }
    for (const test of pending) if (stamps.get(test)) await publish(test, stamps.get(test))
  }
  console.log('Validation: %d reused, %d executed', files.length - pending.length, pending.length)
}
