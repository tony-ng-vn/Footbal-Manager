// A fresh process for the cold measurement. Pair the same distances and
// swings after warming both functions. Include rejected queries in the cost.
import { rng } from '../../../src/random.ts'
import { passSwing, passTime } from '../../../src/small-match/perception/reach.ts'
import { original } from './deliveries.ts'

const random = rng(9863199)
const queries = Array.from({ length: 8192 }, (_, i) => {
  const length = 2 + 58 * random()
  if (i % 4 === 0) return [random() * 2.6, 2.7]
  if (i % 4 === 1) return [random() * length, passSwing(length)]
  return [length, passSwing(length)]
})
const start = performance.now()
for (let i = 1; i <= 120; i++) passTime(1, i / 10)
const coldMs = performance.now() - start

function run(estimate: typeof passTime) {
  let sum = 0, absent = 0
  const begin = performance.now()
  for (let j = 0; j < 16; j++) {
    for (const [distance, swing] of queries) {
      const seconds = estimate(distance, swing)
      if (seconds === undefined) absent++
      else sum += seconds
    }
  }
  const count = queries.length * 16
  return { ns: (performance.now() - begin) * 1e6 / count, count, absent, sum }
}
run(original)
run(passTime)
const pairs = Array.from({ length: 7 }, (_, i) =>
  i % 2 ? { before: run(original), after: run(passTime) } : { after: run(passTime), before: run(original) })
const median = (key: 'before' | 'after') => pairs.map(pair => pair[key].ns).sort((a, b) => a - b)[3]
console.log(JSON.stringify({ coldMs, beforeNs: median('before'), afterNs: median('after'), pairs }, null, 2))
