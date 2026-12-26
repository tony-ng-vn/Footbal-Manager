import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const runner = join(import.meta.dirname, 'test-reuse.mjs')
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|NODE_)/.test(k)))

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
  assert.match(run(a), /0 reused, 1 executed/)
  writeFileSync(join(b, 'src/unrelated.ts'), 'export const n = 2')
  assert.match(run(b), /1 reused, 0 executed/)
  writeFileSync(join(b, 'src/value.ts'), 'export const n = -1')
  for (let i = 0; i < 2; i++) assert.match(run(b, 1), /negative/)
  writeFileSync(join(b, 'src/value.ts'), 'export const n = 1')
  assert.match(run(b), /1 reused, 0 executed/)
  writeFileSync(join(b, 'package-lock.json'), '{"version":1}')
  assert.match(run(b), /0 reused, 1 executed/)
  assert.match(run(b, 0, { NODE_OPTIONS: '--no-warnings' }), /0 reused, 1 executed/)
  writeFileSync(join(b, 'tests/pitch.test.ts'), "throw Error('changed')")
  assert.match(run(b, 1), /changed/)
})

test('unknown tests and file readers run fresh even after a pass', t => {
  const { a } = fixture(t)
  writeFileSync(join(a, 'tests/pitch.test.ts'), "import { readFileSync } from 'node:fs'; readFileSync('package.json')")
  writeFileSync(join(a, 'tests/new.test.ts'), 'export {}')
  for (let i = 0; i < 2; i++) assert.match(run(a), /0 reused, 2 executed/)
})
