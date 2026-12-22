// Read only the two changed runtime modules at the assigned review commit.
// This keeps every other import and path in the assigned worktree untouched.
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const head = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const git = (...args) => execFileSync('git', args, {encoding:'utf8'})
assert.equal(git('rev-parse', 'HEAD').trim(), head)
const original = new Map(['src/physics/motion.ts','src/small-match/turf.ts'].map(path =>
  [pathToFileURL(path).href,git('show', head + ':' + path)]))
registerHooks({
  load(url,context,next) {
    if (!original.has(url)) return next(url, context)
    return {format:'module-typescript', shortCircuit:true, source:original.get(url)}
  }
})
