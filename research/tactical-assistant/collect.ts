import assert from 'node:assert/strict'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { branch, fixture, menu, parity, type State } from './replay.ts'
import { windowSeeds } from './windows.ts'
import { seeds, splits, type Split } from './splits.ts'

function collect(seed: number, split: Split, later: boolean) {
  const game = fixture(seed, split === 'changed', seed % 4 >= 2)
  let state: State | undefined
  let prefix: string | undefined
  const outcomes = []
  for (const arm of menu) {
    const result = branch(game, arm, input => {
      state ??= input
      assert.deepEqual(input, state)
    }, later)
    if (!result) {
      assert(!state && !prefix && arm === 'hold')
      return { split, seed, missing: true as const }
    }
    prefix ??= result.prefix
    assert.equal(result.prefix, prefix)
    outcomes.push(result.windows)
  }
  assert(state && prefix)
  return { split, seed, prefix, state, outcomes }
}

export type RecordRow = ReturnType<typeof collect>
export type Opening = Exclude<RecordRow, { missing: true }>

if (isMainThread) {
  const split = process.argv[2] as Split
  assert(Object.hasOwn(splits, split))
  assert.equal(process.permission.has('net'), false)
  const n = Number(process.argv[3] ?? 6)
  assert(Number.isInteger(n) && n > 0 && n <= 6)
  if (split === 'train') {
    for (const i of [0, 1]) parity({ ...fixture(1100000000 + i, !!i), halfSeconds: 120 })
    console.error('Pass-through parity passed')
  }
  const part = process.argv[4] ?? 'initial'
  assert(part === 'initial' || part === 'extra' || part === 'later')
  const queue = part === 'later' ? windowSeeds(split) : seeds(split, part)
  let done = 0
  for (let i = 0; i < n; i++) {
    const worker = new Worker(new URL(import.meta.url), { workerData: { split, later: part === 'later' } })
    const next = () => worker.postMessage(queue.shift() ?? null)
    worker.on('message', (row: RecordRow) => {
      console.log(JSON.stringify(row))
      console.error(split, ++done, row.seed, Math.round(process.uptime()))
      next()
    })
    worker.on('exit', code => assert.equal(code, 0))
    next()
  }
} else {
  assert.equal(process.permission.has('net'), false)
  parentPort!.on('message', seed => {
    if (seed === null) parentPort!.close()
    else parentPort!.postMessage(collect(seed, workerData.split, workerData.later))
  })
}
