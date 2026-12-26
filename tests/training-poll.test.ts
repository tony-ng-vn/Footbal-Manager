import assert from 'node:assert/strict'
import test from 'node:test'
import { pollTraining } from '../src/training-poll.ts'

test('only completed or stale feeds slow down in hidden tabs', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const page = Object.assign(new EventTarget(), { hidden: true })
  let calls = 0
  const tick = async (ms: number) => {
    t.mock.timers.tick(ms)
    await Promise.resolve()
    return calls
  }
  let feed = { epoch: 1, total: 2, time: Date.now() }
  pollTraining(500, async () => {
    calls++
    return feed
  }, page)
  assert.equal(await tick(0), 1)
  assert.equal(await tick(499), 1)
  assert.equal(await tick(1), 2)
  feed = { epoch: 2, total: 2, time: Date.now() }
  assert.equal(await tick(500), 3)
  assert.equal(await tick(14999), 3)
  assert.equal(await tick(1), 4)

  // A new run appears before the idle timer fires again.
  feed = { epoch: 0, total: 2, time: Date.now() }
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(await tick(0), 5)
  assert.equal(await tick(499), 5)
  assert.equal(await tick(1), 6)

  // When a live feed goes stale, the pending check still runs after hiding.
  feed = { ...feed, time: Date.now() - 16000 }
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(await tick(500), 7)
  assert.equal(await tick(14999), 7)
  assert.equal(await tick(1), 8)
})

test('a failed read retries at the normal rate even if the previous feed was idle', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = Object.assign(new EventTarget(), { hidden: true })
  let calls = 0
  pollTraining(500, async () => ({
    epoch: ++calls === 1 ? 2 : 1, total: 2, time: 0, retry: true,
  }), page)
  await Promise.resolve()
  t.mock.timers.tick(2500)
  assert.equal(calls, 2)
  await Promise.resolve()
  t.mock.timers.tick(500)
  assert.equal(calls, 3)
})

test('returns during an unfinished request queue only one fresh read before regular retries resume', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = Object.assign(new EventTarget(), { hidden: false })
  let finish!: () => void
  let calls = 0
  pollTraining(250, async () => {
    if (++calls === 1) await new Promise<void>(resolve => { finish = resolve })
  }, page)
  for (const hidden of [true, false, true, false]) {
    page.hidden = hidden
    page.dispatchEvent(new Event('visibilitychange'))
  }
  t.mock.timers.tick(30000)
  assert.equal(calls, 1)
  finish()
  await new Promise<void>(resolve => setImmediate(resolve))
  t.mock.timers.tick(1)
  assert.equal(calls, 2)
  await Promise.resolve()
  t.mock.timers.tick(250)
  assert.equal(calls, 3)
})
