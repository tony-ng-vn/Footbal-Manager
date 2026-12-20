// Additional evaluation rows only. Use the same cache and simulator as practice.
import { batch, publish } from '../../../simulation-engine/batch.ts'
import { availableParallelism } from 'node:os'
const { rows, reused } = await batch(250000,8000,false,{
  workers:Math.min(4,availableParallelism()),refresh:false,
})
publish('artifacts/stopping/early-test.json',JSON.stringify(rows)+'\n')
console.log(rows.length,'new test starts,',reused,'loaded from cache')
