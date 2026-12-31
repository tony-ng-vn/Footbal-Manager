import assert from 'node:assert/strict'
import { once } from 'node:events'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const runner = join(import.meta.dirname, 'test-reuse.mjs')
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|NODE_)/.test(k)))
env.FM_COMPUTE_SLOT = '1'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'test-reuse-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const a = join(root, 'a'), b = join(root, 'b')
  mkdirSync(a)
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=disabled', ...args], { cwd: a, env })
  git('init', '-q')
  for (const dir of ['src', 'tests']) mkdirSync(join(a, dir))
  writeFileSync(join(a, 'package.json'), '{"type":"module"}')
  writeFileSync(join(a, 'package-lock.json'), '{}')
  writeFileSync(join(a, 'src/value.ts'), 'export const n = 1')
  writeFileSync(join(a, 'src/index.ts'), "export { n } from './value.ts'")
  writeFileSync(join(a, 'tests/pitch.test.ts'), `import test from 'node:test'
    import { n } from '../src/index.ts'
    test('positive', () => { if (n < 1) throw Error('negative') })`)
  git('add', '.')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '--no-gpg-sign', '-qm', 'fixture')
  git('worktree', 'add', '--detach', '-q', b)
  return { a, b }
}

function run(cwd, status = 0, options = {}) {
  const r = spawnSync(process.execPath, [runner], { cwd, encoding: 'utf8', env: { ...env, ...options } })
  assert.equal(r.status, status, r.stdout + r.stderr)
  return r.stdout
}

test('sibling worktrees share matching passes and rerun changes and failures', t => {
  const { a, b } = fixture(t)
  const source = "export const n = typeof process !== 'undefined' && process.versions?.node ? 1 : -1"
  for (const cwd of [a, b]) writeFileSync(join(cwd, 'src/value.ts'), source)
  assert.match(run(a), /0 reused, 1 executed/)
  assert.match(run(b, 0, { GIT_COMMON_DIR: join(a, '.git') }), /0 reused, 1 executed/)
  writeFileSync(join(b, 'src/unrelated.ts'), 'export const n = 2')
  assert.match(run(b), /1 reused, 0 executed/)
  writeFileSync(join(b, 'src/value.ts'), 'export const n = -1')
  for (let i = 0; i < 2; i++) assert.match(run(b, 1), /negative/)
  writeFileSync(join(b, 'src/value.ts'), source)
  assert.match(run(b), /1 reused, 0 executed/)
  writeFileSync(join(b, 'package-lock.json'), '{"version":1}')
  assert.match(run(b), /0 reused, 1 executed/)
  assert.match(run(b, 0, { NODE_OPTIONS: '--no-warnings' }), /0 reused, 1 executed/)
  writeFileSync(join(b, 'tests/pitch.test.ts'), "throw Error('changed')")
  assert.match(run(b, 1), /changed/)
})

test('two passing versions keep independent imports until a third pass displaces the oldest', t => {
  const { a, b } = fixture(t)
  assert.match(run(a), /0 reused, 1 executed/)
  const extra = join(b, 'src/other.ts')
  writeFileSync(join(b, 'src/index.ts'), "export { n } from './other.ts'")
  writeFileSync(extra, 'export const n = 2')
  assert.match(run(b), /0 reused, 1 executed/)
  // The newer manifest names a file that does not exist in a.
  assert.match(run(a), /1 reused, 0 executed/)
  writeFileSync(extra, 'export const n = -1')
  assert.match(run(b, 1), /negative/)
  writeFileSync(extra, 'export const n = 2')
  assert.match(run(b), /1 reused, 0 executed/)
  assert.match(run(a), /1 reused, 0 executed/)
  writeFileSync(extra, 'export const n = 3')
  assert.match(run(b), /0 reused, 1 executed/)
  writeFileSync(extra, 'export const n = 2')
  assert.match(run(b), /1 reused, 0 executed/)
  assert.match(run(a), /0 reused, 1 executed/)
})

test('concurrent validations retain both passes and mixed runs still catch in-flight edits', async t => {
  const { a, b } = fixture(t)
  writeFileSync(join(b, 'src/value.ts'), 'export const n = 2')
  await Promise.all([a, b].map(async cwd => {
    const child = spawn(process.execPath, [runner], { cwd, env })
    const [status] = await once(child, 'close')
    assert.equal(status, 0)
  }))
  for (const cwd of [a, b]) assert.match(run(cwd), /1 reused, 0 executed/)

  writeFileSync(join(a, 'tests/edit.test.ts'),
    "import { writeFileSync } from 'node:fs'; writeFileSync('src/value.ts', 'export const n = -1')")
  const result = spawnSync(process.execPath, [runner], { cwd: a, env, encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stdout, /REUSED tests\/pitch\.test\.ts/)
  assert.match(result.stderr, /Inputs changed during validation/)
})

test('damaged pass records cannot hide a valid sibling or expand the history', t => {
  const { a } = fixture(t)
  assert.match(run(a), /0 reused, 1 executed/)
  const file = join(a, '.git/football-test-passes/tests/pitch.test.ts.json')
  const [pass] = JSON.parse(readFileSync(file, 'utf8'))
  writeFileSync(file, JSON.stringify([null, pass]))
  assert.match(run(a), /1 reused, 0 executed/)
  for (const invalid of [pass, [pass, pass, pass], [{ ...pass, paths: pass.paths.slice(1) }],
    [{ ...pass, key: '0'.repeat(64), previous: [pass] }]]) {
    writeFileSync(file, JSON.stringify(invalid))
    assert.match(run(a), /0 reused, 1 executed/)
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), [pass])
  }
})

test('a Node version probe does not excuse other runtime inputs', t => {
  const { a } = fixture(t)
  const inputs = {
    pitch: 'process.env.TEST_KEY',
    motion: 'const alias = process; alias.env.TEST_KEY',
    fixtures: 'process.versions?.v8',
    playback: 'const versions = process.versions; versions.node',
    possession: 'import.meta.url',
    strike: "import 'node:os'",
  }
  for (const [name, input] of Object.entries(inputs)) {
    writeFileSync(join(a, 'tests', name + '.test.ts'),
      `typeof process !== 'undefined' && process.versions?.node\n${input}`)
  }
  for (let i = 0; i < 2; i++) assert.match(run(a), /0 reused, 6 executed/)
})

test('unknown tests and file readers run fresh even after a pass', t => {
  const { a } = fixture(t)
  writeFileSync(join(a, 'tests/pitch.test.ts'), "import { readFileSync } from 'node:fs'; readFileSync('package.json')")
  writeFileSync(join(a, 'tests/new.test.ts'), 'export {}')
  for (let i = 0; i < 2; i++) assert.match(run(a), /0 reused, 2 executed/)
})

test('two cold worktrees share one admission, then hits bypass a busy slot', {
  skip: !['darwin', 'linux'].includes(process.platform), timeout: 30000,
}, async t => {
  const { a, b } = fixture(t)
  const options = { HOME: a, FM_COMPUTE_SLOT: undefined, FM_COMPUTE_SERIAL: undefined, FM_COMPUTE_WAIT: '15' }
  const start = (cwd, cmd, args) => spawn(cmd, args, { cwd, env: { ...env, ...options } })
  async function hold() {
    const child = start(a, 'python3', [join(import.meta.dirname, 'compute.py'), '--lane', 'check', '--',
      process.execPath, '-e', "console.log('ready'); process.stdin.resume()"])
    t.after(() => child.stdin.end())
    await once(child.stdout, 'data')
    return child
  }
  const holder = await hold()
  const jobs = [a, b].map(cwd => {
    const child = start(cwd, process.execPath, [runner])
    let output = '', log = ''
    child.stderr.on('data', data => { log += data })
    child.stdout.on('data', data => { output += data })
    return {
      waiting: once(child.stderr, 'data'),
      done: once(child, 'close').then(([status]) => {
        assert.equal(status, 0, output)
        return { output, log }
      }),
    }
  })
  try {
    const messages = (await Promise.all(jobs.map(job => job.waiting))).join('\n')
    assert.match(messages, /compute: waiting/)
    assert.match(messages, /Validation waiting/)
    assert.doesNotMatch(run(b, 75, { ...options, FM_COMPUTE_WAIT: '0' }), /^RUN /m)
  } finally {
    holder.stdin.end()
  }
  const results = await Promise.all(jobs.map(job => job.done))
  assert.equal(results.map(r => r.log).join('\n').match(/compute: admitted/g)?.length, 1)
  const output = results.map(r => r.output).join('\n')
  assert.equal(output.match(/^RUN /gm)?.length, 1)
  assert.equal(output.match(/^REUSED /gm)?.length, 1)
  // The first caller's pass cannot cover a sibling edited while waiting.
  writeFileSync(join(a, 'src/value.ts'), 'export const n = 3')
  writeFileSync(join(b, 'src/value.ts'), 'export const n = 3')
  const busy = await hold()
  const first = start(a, process.execPath, [runner])
  const firstExit = once(first, 'close')
  await once(first.stderr, 'data')
  const second = start(b, process.execPath, [runner])
  const secondExit = once(second, 'close')
  let report = ''
  second.stdout.on('data', data => { report += data })
  try {
    assert.match(String(await once(second.stderr, 'data')), /Validation waiting/)
    writeFileSync(join(b, 'src/value.ts'), 'export const n = -1')
  } finally {
    busy.stdin.end()
  }
  assert.equal((await firstExit)[0], 0)
  assert.equal((await secondExit)[0], 1)
  assert.match(report, /negative/)
  writeFileSync(join(b, 'src/value.ts'), 'export const n = 3')
  const other = await hold()
  try {
    assert.match(run(b, 0, { ...options, FM_COMPUTE_WAIT: '0' }), /1 reused, 0 executed/)
    writeFileSync(join(b, 'src/value.ts'), 'export const n = 1')
    assert.match(run(b, 0, { ...options, FM_COMPUTE_WAIT: '0' }), /1 reused, 0 executed/)
    writeFileSync(join(b, 'src/value.ts'), 'export const n = 4')
    assert.doesNotMatch(run(b, 75, { ...options, FM_COMPUTE_WAIT: '0' }), /^RUN /m)
  } finally {
    other.stdin.end()
  }
})

test('a copied worktree marker cannot borrow a pass', t => {
  const { a, b } = fixture(t)
  assert.match(run(a), /0 reused, 1 executed/)
  writeFileSync(join(b, '.git'), 'gitdir: ' + join(a, '.git'))
  assert.match(run(b), /0 reused, 1 executed/)
})

test('a standalone runner executes fresh without the Git helper and needs no claim for a hit', t => {
  const { a, b } = fixture(t)
  assert.match(run(a), /0 reused, 1 executed/)
  const script = join(b, 'runner.mjs')
  writeFileSync(script, readFileSync(runner))
  const standalone = () => execFileSync(process.execPath, [script], { cwd: b, env, encoding: 'utf8' })
  assert.match(standalone(), /0 reused, 1 executed/)
  writeFileSync(join(b, 'git-cache.cjs'), readFileSync(join(import.meta.dirname, 'git-cache.cjs')))
  assert.match(standalone(), /1 reused, 0 executed/)
})

test('static checkpoint edits invalidate a pass and unknown data stays fresh', t => {
  const { a, b } = fixture(t)
  const folder = 'research/intelligence/checkpoints'
  for (const cwd of [a, b]) {
    mkdirSync(join(cwd, folder), { recursive: true })
    writeFileSync(join(cwd, folder, 'early.json'), '{"n":1}')
    writeFileSync(join(cwd, 'src/value.ts'),
      `import data from '../${folder}/early.json' with { type: 'json' }
       export const n = data.n`)
  }
  assert.match(run(a), /0 reused, 1 executed/)
  assert.match(run(b), /1 reused, 0 executed/)
  writeFileSync(join(b, folder, 'early.json'), '{"n":-1}')
  assert.match(run(b, 1), /negative/)
  writeFileSync(join(b, 'src/value.ts'), "import '../package.json' with { type: 'json' }; export const n = 1")
  for (let i = 0; i < 2; i++) assert.match(run(b), /0 reused, 1 executed/)
})
