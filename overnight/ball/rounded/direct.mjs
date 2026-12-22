// Directly import the actual checked-out match with no registerHooks,
// observation tap, module substitution or compiler transform.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const [,,label,model,...runs]=process.argv
const {reference,match}=await import(pathToFileURL('src/eleven/match.ts').href)
const digest=x=>hash('sha256',JSON.stringify(x,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v))
const here=s=>new URL(s,import.meta.url)
const result=[]
for(const s of runs){
 const row=JSON.parse(readFileSync(here(s+'-live.json'))).find(r=>r.name===model)
 const {seed,flip,seconds}=row
 const setup=reference(seed)
 if(flip){setup.homeDirection=-1;if(seed%2)setup.teams.reverse()}
 const all=[...match(setup,{seconds})],events=all.flatMap(v=>v.events)
 const sampleHash=digest(all),eventHash=digest(events)
 const same=sampleHash===row.sampleHash&&eventHash===row.eventHash
 const data={seed,flip,seconds,sampleHash,eventHash,events:events.length,same}
 console.log(seed,all.length,events.length,same)
 result.push(data)
}
writeFileSync(here(label+'-direct.json'),JSON.stringify(result,null,2)+'\n')
assert(result.every(r=>r.same))
