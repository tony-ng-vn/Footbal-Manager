// Synthetic workload to isolate the cost of retrieving and updating memory.
import { decisionTicks } from '../../src/possession.ts'
import { rng } from '../../src/random.ts'
import { History } from './history.ts'

const bands = decisionTicks.length
const random = rng(260001)
function exercise(players: History[], rounds: number) {
  let second = 0
  const start = performance.now()
  for (let r = 0; r < rounds; r++) {
    for (const player of players) {
      const context = Math.floor(random() * bands)
      const action = player.pick(context)
      second += action
      player.record(context, action, random() < .5)
    }
  }
  return { ms: performance.now() - start, second }
}
function memory() {
  if (!global.gc) throw new Error('Run with node --expose-gc')
  global.gc()
  const { heapUsed, arrayBuffers } = process.memoryUsage()
  return heapUsed + arrayBuffers
}
exercise([new History(bands)], 10000)
const before = memory()
const players = Array.from({ length: 10000 }, () => new History(bands))
const bytes = memory() - before
const rounds = 100
console.log({ players: players.length, rounds, bytes, ...exercise(players, rounds),
  serializedBytes: Buffer.byteLength(JSON.stringify(players)) })
