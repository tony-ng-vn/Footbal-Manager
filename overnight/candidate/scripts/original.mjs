// Node-only reference. Resolve exactly the four changed runtime files at the
// original commit, in memory. Never switch branches or edit a second checkout.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
assert.equal(git('rev-parse', 'HEAD').trim(), base)
const paths = ['src/physics/motion.ts', 'src/small-match/turf.ts',
  'src/eleven/decisions.ts', 'src/small-match/perception/sight.ts']
assert.deepEqual(git('diff', '--name-only', base, '--', 'src').trim().split('\n').sort(), paths.sort())
const before = new Map(paths.map(p => [pathToFileURL(p).href, git('show', base + ':' + p)]))
registerHooks({
  load(url, context, next) {
    if (!before.has(url)) return next(url, context)
    return { format: 'module-typescript', shortCircuit: true, source: before.get(url) }
  },
})
