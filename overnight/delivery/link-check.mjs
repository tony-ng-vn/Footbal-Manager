// Failure diagnostic only. No endpoints or outcomes printed.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const modulePath = path => pathToFileURL(resolve(path)).href
const { play, moduleAt } = await import(modulePath('research/phase1/delivery/tape.mjs'))
const f = await import(moduleAt('artifacts/delivery/arms','both','eleven/match.ts'))
const tape = play(f, { arm: 'both', seed: 9865503, opponent: 'low', direction: -1, seconds: 60 })
const seen = new Map()
for(const e of tape.events.filter(e=>e.kind==='strike'&&e.action==='pass'&&e.time<=60)){
 if(e.chosenAt === undefined) console.log('undefined choice tick')
 const id=e.player+'/'+e.chosenAt
 if(seen.has(id)) console.log('multiple physical strikes for one selection',id,'tick pair',seen.get(id),e.decisionTick)
 seen.set(id,e.decisionTick)
}
