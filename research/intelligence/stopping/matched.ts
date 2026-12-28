// node research/intelligence/stopping/matched.ts after collect.ts collect
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { defenseFor, trainingRuns } from '../../../src/stopping.ts'
import { scanTimings } from '../../../src/timing-traces.ts'

type Row = { seed: number, runTicks: number, x: number[][], y: number[] }

function expand(originals: Row[]): Row[] {
  return originals.flatMap(original => trainingRuns.map(runTicks => {
    const { seed } = original
    const { x, y } = scanTimings(seed, runTicks)
    // The defender's hidden commitment cannot affect the first observation.
    assert.deepEqual(x[0], original.x[0])
    const row = { seed, runTicks, x, y }
    if (runTicks === original.runTicks) assert.deepEqual(row, original)
    return row
  }))
}

async function expandTraining(train: Row[]) {
  if (process.env.FM_COMPUTE_SLOT) return expand(train)

  // Keep seed order independent of which half finishes first.
  const half = train.length / 2
  const second = new Promise<Row[]>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: train.slice(half) })
    worker.once('message', resolve).once('error', reject)
  })
  return expand(train.slice(0, half)).concat(await second)
}

if (isMainThread) {
  const { train, validation }: { train: Row[], validation: Row[] } =
    JSON.parse(readFileSync('artifacts/stopping/data.json', 'utf8'))
  assert.equal(train.length, 4000)
  assert.equal(validation.length, 800)
  train.forEach(({ seed, runTicks }, i) => {
    assert.equal(seed, 101000 + i)
    assert.equal(runTicks, defenseFor(seed))
  })

  const rows = await expandTraining(train)
  writeFileSync('artifacts/stopping/matched.json', JSON.stringify({ train: rows, validation }) + '\n')
  console.log('Wrote', rows.length, 'matched training rows and', validation.length, 'unchanged validation rows.')
} else {
  parentPort!.postMessage(expand(workerData))
}
