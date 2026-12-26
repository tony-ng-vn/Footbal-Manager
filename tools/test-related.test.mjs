import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

test('local edits take priority over committed changes and unknown inputs widen coverage', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'related-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  // A caller in a Git hook can have its own index and worktree in the environment.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=disabled', ...args], { cwd, env })
  const save = (path, source = '') => writeFileSync(join(cwd, path), source)
  const check = (...args) => execFileSync(process.execPath, [join(import.meta.dirname, 'test-related.mjs'), ...args],
    { cwd, env, encoding: 'utf8', stdio: 'pipe' }).split('\n')[0]

  git('init', '-q')
  mkdirSync(join(cwd, 'tests'))
  save('leaf file.ts')
  save('library.ts', "import './leaf file.ts'")
  save('tests/a.test.ts', "import '../library.ts'")
  save('tests/b.test.ts')
  save('tests/c.test.ts')
  const commit = () => git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'fixture', '--no-gpg-sign')
  git('add', '.')
  commit()
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  assert.match(check(), /Running 3 of 3/)
  save('leaf file.ts', 'export const n = 1')
  assert.match(check(), /Running 1 of 3 .*a\.test\.ts/)
  git('add', '.')
  commit()
  assert.match(check(), /Running 1 of 3 .*a\.test\.ts/)
  save('tests/b.test.ts', 'export {}')
  git('add', '.')
  save('tests/d.test.ts')
  assert.match(check(), /Running 2 of 4 .*b\.test\.ts.*d\.test\.ts/)
  save('unknown.txt')
  assert.match(check(), /Running 4 of 4/)
  assert.match(check('library.ts'), /Running 1 of 4 .*a\.test\.ts/)
})

test('the full fallback skips TypeScript and runs scheduled test files serially', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'related-fallback-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const script = join(import.meta.dirname, 'test-related.mjs')
  mkdirSync(join(cwd, 'tests'))
  const check = `
    import { writeFileSync, unlinkSync } from 'node:fs'
    writeFileSync('active', '', { flag: 'wx' })
    await new Promise(resolve => setTimeout(resolve, 50))
    unlinkSync('active')
  `
  for (const name of ['a', 'b']) writeFileSync(join(cwd, 'tests', name + '.test.ts'), check)
  // A failed Git lookup must select all tests without importing TypeScript.
  const guard = "import { registerHooks } from 'node:module'; registerHooks({resolve(id, ctx, next) { " +
    "if (id === 'typescript') throw new Error(id); return next(id, ctx) }})"
  const run = (...args) => execFileSync(process.execPath,
    ['--import', 'data:text/javascript,' + encodeURIComponent(guard), script, ...args],
    { cwd, env: { ...process.env, NODE_TEST_CONTEXT: undefined, GIT_DIR: join(cwd, 'absent'), FM_COMPUTE_SLOT: '1' }, encoding: 'utf8', stdio: 'pipe' })
  assert.match(run(), /Running 2 of 2/)
  const full = run('--all')
  assert.match(full, /a\.test\.ts/)
  assert.match(full, /b\.test\.ts/)
  assert.doesNotMatch(full, /Running 2 of 2/)
})

test('isolated runs load edits and respect coverage and cache overrides', t => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'related-cache-')))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'tests'))
  const script = join(import.meta.dirname, 'test-related.mjs')
  const run = options => execFileSync(process.execPath, [script, '--all'], {
    cwd, encoding: 'utf8', stdio: 'pipe',
    env: { ...process.env, NODE_TEST_CONTEXT: undefined, NODE_COMPILE_CACHE: undefined,
      NODE_DISABLE_COMPILE_CACHE: undefined, NODE_OPTIONS: undefined, NODE_V8_COVERAGE: undefined, ...options },
  })
  const save = value => writeFileSync(join(cwd, 'tests/cache.test.ts'),
    `console.log('value-${value}', process.env.NODE_COMPILE_CACHE ?? 'off')`)
  save(1)
  assert(run().includes('value-1 ' + join(cwd, 'artifacts/node-compile-cache')))
  save(2)
  assert.match(run(), /value-2/)
  assert.match(run({ NODE_V8_COVERAGE: join(cwd, 'coverage') }), /value-2 off/)
  assert.match(run({ NODE_DISABLE_COMPILE_CACHE: '1' }), /value-2 off/)
  const custom = join(cwd, 'custom')
  assert(run({ NODE_COMPILE_CACHE: custom }).includes('value-2 ' + custom))
})
