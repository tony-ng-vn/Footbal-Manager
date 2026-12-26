import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'vite'
import { fit, type Update } from '../src/browser-fit.ts'
import config from '../vite.config.ts'

test('the production Watch fit skips rollouts and preserves every checkpoint and update', async () => {
  const { plugins } = config({ command: 'build', mode: 'production' })
  const result = await build({
    configFile: false, plugins, logLevel: 'error',
    build: { write: false, lib: { entry: 'src/browser-fit.ts', formats: ['es'] } },
  })
  assert(Array.isArray(result))
  const entry = result[0].output.find(file => file.type === 'chunk' && file.isEntry)
  assert(entry?.type === 'chunk')
  const production = await import('data:text/javascript;base64,' + Buffer.from(entry.code).toString('base64'))

  function run(train: typeof fit) {
    const updates: Update[] = []
    const history = [...train(u => updates.push(u))]
    const checkpoints = history.filter(value => value !== null)
    assert.equal(checkpoints[1], 'ready')
    assert.equal(checkpoints.length, 62)
    assert.equal(updates.length, 480)
    return { checkpoints, updates, yields: history.length - checkpoints.length }
  }

  const local = run(fit)
  const packed = run(production.fit)
  assert(packed.yields < local.yields)
  assert.deepEqual(packed.checkpoints, local.checkpoints)
  assert.deepEqual(packed.updates, local.updates)
})
