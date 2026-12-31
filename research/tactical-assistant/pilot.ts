import assert from 'node:assert/strict'
import { fixture, parity, menu, branch } from './replay.ts'

for (const i of [0, 1]) parity({ ...fixture(1100000000 + i, !!i), halfSeconds: 120 })
console.error('Always-accept parity passed')
for (let i = 0; i < 8; i++) {
  const seed = 1100000000 + i, swap = i >= 4
  let prefix: string | undefined
  for (const arm of menu) {
    const result = branch(fixture(seed, swap), arm)
    if (!result) {
      assert(!prefix)
      console.log(JSON.stringify({ seed, swap, missing: true }))
      break
    }
    prefix ??= result.prefix
    assert.equal(result.prefix, prefix)
    console.log(JSON.stringify({ seed, swap, ...result }))
    console.error(seed, arm, Math.round(process.uptime()))
  }
}
