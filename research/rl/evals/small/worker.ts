// One simulation worker: a JSON line in ({ k, job }), a JSON line out ({ k, r }).
import { createInterface } from 'node:readline'
import { playGame } from './game.ts'

const queue: string[] = []
let busy = false
async function drain() {
  if (busy) return
  busy = true
  while (queue.length) {
    const { k, job } = JSON.parse(queue.shift()!)
    try { process.stdout.write(JSON.stringify({ k, r: await playGame(job) }) + '\n') }
    catch (error) { process.stdout.write(JSON.stringify({ k, error: String((error as Error).stack ?? error) }) + '\n') }
  }
  busy = false
}
createInterface({ input: process.stdin }).on('line', line => { if (line) { queue.push(line); drain() } })
