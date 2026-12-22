import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {evaluate,save} = await import(new URL('study.mjs',root))
const {panel}=await import(new URL('starts.mjs',root))
const {variants}=await import(new URL('policy.mjs',root))
const draws=JSON.parse(readFileSync(process.env.A+'/draws.json'))
const [variant,tag]=process.argv.slice(2)
for(const group of ['development','parallel','slant']){
 const inputs=panel(group)
 assert.deepEqual(inputs,draws[group])
 save(process.env.A+'/'+tag+'-'+group,evaluate(inputs,variants(variant)),process.argv.includes('--verify'))
}
