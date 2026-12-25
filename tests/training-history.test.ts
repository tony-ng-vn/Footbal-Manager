import assert from 'node:assert/strict'
import test from 'node:test'
import { readHistory } from '../src/training-history.ts'

test('only contiguous checkpoints from the advertised run extend a review', async t => {
  const live = { id: 'run', epoch: 3 }
  const rows = [0, 1, 2, 3, 4].map(epoch => ({ epoch }))
  const previous = rows.slice(0, 2)
  let body: unknown
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    assert.equal(new Headers(options.headers).get('X-Training-Epochs'), '2-3')
    return Response.json(body)
  })
  const poll = () => readHistory('/steps.json', live, previous)
  for (body of [
    null,
    { id: 'old', snapshots: rows },
    { id: 'run', from: 1, snapshots: rows.slice(1) },
    { id: 'run', from: 2, snapshots: [rows[2]] },
    { id: 'run', from: 2, snapshots: [rows[2], rows[4]] },
  ]) assert.equal(await poll(), null)

  body = { id: 'run', from: 2, snapshots: rows.slice(2, 4) }
  assert.deepEqual(await poll(), rows.slice(0, 4))
  body = { id: 'run', snapshots: rows } // Older server already published epoch 4.
  assert.deepEqual(await poll(), rows.slice(0, 4))
  assert.deepEqual(previous, [{ epoch: 0 }, { epoch: 1 }])
})

test('a large reconnect can append more rows than a function argument list allows', async t => {
  const snapshots = Array.from({ length: 140000 }, (_, i) => ({ epoch: i + 1 }))
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'run', from: 1, snapshots }))
  const rows = await readHistory('/stopping/steps.json', { id: 'run', epoch: snapshots.length }, [{ epoch: 0 }])
  assert.equal(rows?.length, snapshots.length + 1)
  assert.equal(rows?.at(-1)?.epoch, snapshots.length)
})
