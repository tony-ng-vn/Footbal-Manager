import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {evaluate,save} = await import(new URL('study.mjs',root))
const {route}=await import(new URL('starts.mjs',root))
const {reserve,ready}=await import(new URL('policy.mjs',root))
const start=JSON.parse(readFileSync(process.env.A+'/draws.json')).parallel['9883101']
for (const speed of [2.2,1.7,2.7]){
 const inputs=Object.fromEntries(Array.from({length:32},(_,i)=>['phase'+i,route({...start,speed,phase:(start.phase+i/32)%1})]))
 save(process.env.A+'/phase'+speed,evaluate(inputs,{ready,reserve}),process.argv.includes('--verify'))
}
